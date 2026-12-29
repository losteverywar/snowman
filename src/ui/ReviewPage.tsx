import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Move } from "chess.js";
import {
    ArrowLeft, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Copy, ArrowUpDown, Lightbulb
} from "lucide-react";
import type { EngineLine } from "@/types/game/position/EngineLine";
import { Classification } from "@/constants/Classification";
import { Engine } from "../engine/engine";
import { reviewGame } from "../engine/review";
import {
    balance, chanceLoss, explain, formatEvaluation, isError, ratingOf, ratings,
    sideToMove, summarise, whiteChances
} from "../lib/analysis";
import { formatClock, moveNumber, type Position, type Review, type Side } from "../lib/game";
import { saveReview, useSettings } from "../lib/store";
import { playMoveSound } from "../lib/sound";
import { Badge } from "./Badge";
import { Board } from "./Board";
import { EvalGraph } from "./EvalGraph";
import { formatDate, sideOf } from "./Games";

type Tab = "report" | "moves" | "retry";
type Attempt = "try" | "checking" | "right" | "wrong" | "shown";

const percent = (value?: number) => value == undefined ? "–" : value.toFixed(1);

export function ReviewPage({ initial }: { initial: Review }) {
    const settings = useSettings();
    const [review, setReview] = useState(initial);
    const [progress, setProgress] = useState<number | null>(null);
    const [error, setError] = useState("");
    const [run, setRun] = useState(0);
    const [ply, setPly] = useState(0);
    /** Moves that the user tries on the board, away from the game. */
    const [line, setLine] = useState<Position[]>([]);
    const [tab, setTab] = useState<Tab>("report");
    const own = sideOf(review.game, settings.username);
    const [view, setView] = useState<Side>(own);
    const [copied, setCopied] = useState(false);

    const { game, positions } = review;
    const reviewed = !!review.reviewedAt;

    // ---- Analysis of the whole game
    useEffect(() => {
        if (reviewed && !run) return;
        const controller = new AbortController();
        setProgress(0);
        setError("");
        reviewGame(game, settings.depth,
            (done, total) => setProgress(done / total), controller.signal
        ).then(result => {
            if (controller.signal.aborted) return;
            setReview(result);
            setProgress(null);
            saveReview(result);
        }).catch(reason => {
            if (controller.signal.aborted) return;
            setProgress(null);
            setError(reason instanceof Error ? reason.message : "The analysis failed.");
        });
        return () => controller.abort();
        // Changing the depth setting must not restart a running review
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [game, run]);

    // ---- One engine for free exploration and for checking retries
    const engine = useRef<Engine | null>(null);
    const getEngine = useCallback(() => engine.current ??= new Engine(), []);
    useEffect(() => () => {
        engine.current?.terminate();
        engine.current = null;
    }, []);

    // ---- Retry mistakes
    const [retrySide, setRetrySide] = useState<Side>(own);
    const mistakes = positions.flatMap((position, index) =>
        position.side == retrySide && isError(position.classification) ? index : []);
    const [task, setTask] = useState(0);
    const [attempt, setAttempt] = useState<Attempt>("try");
    const [tried, setTried] = useState<Position | null>(null);
    const [hinted, setHinted] = useState(false);
    const [solved, setSolved] = useState<number[]>([]);
    const taskPly = tab == "retry" ? mistakes[task] : undefined;
    const retrying = taskPly != undefined;
    const answer = retrying ? positions[taskPly - 1].lines[0]?.moves[0] : undefined;
    const check = useRef<AbortController | null>(null);

    function openTask(index: number) {
        check.current?.abort();
        setTask(index);
        setAttempt("try");
        setTried(null);
        setHinted(false);
        setLine([]);
    }

    function openTab(next: Tab) {
        if (next == "retry") {
            openTask(0);
            setView(retrySide);
        }
        if (tab == "retry" && taskPly) setPly(taskPly);
        setTab(next);
    }

    async function checkAttempt(move: Position) {
        if (!retrying || !answer) return;
        setTried(move);
        const before = positions[taskPly - 1].lines[0].evaluation;
        let right = move.uci == answer.uci;

        if (!right) {
            setAttempt("checking");
            const controller = check.current = new AbortController();
            try {
                const [reply] = await getEngine().search(move.fen, {
                    depth: 14, lines: 1, signal: controller.signal
                });
                if (controller.signal.aborted) return;
                right = !!reply && chanceLoss(before, reply.evaluation, retrySide) < 0.045;
            } catch {
                setError("The chess engine could not check this move. Reload the page and try again.");
                setAttempt("try");
                setTried(null);
                return;
            }
        }
        setAttempt(right ? "right" : "wrong");
        if (right) setSolved(list => [...new Set([...list, taskPly])]);
    }

    // ---- What the board shows
    const exploring = !retrying && line.length > 0;
    const position: Position = retrying
        ? tried || positions[taskPly - 1]
        : exploring ? line[line.length - 1] : positions[ply];
    const previous = exploring ? line[line.length - 2] || positions[ply] : positions[ply - 1];

    const [live, setLive] = useState<{ fen: string; lines: EngineLine[] } | null>(null);
    useEffect(() => {
        if (!exploring) return;
        const controller = new AbortController();
        const { fen } = position;
        getEngine().search(fen, {
            depth: 18, lines: 3, signal: controller.signal,
            onUpdate: lines => setLive({ fen, lines })
        }).catch(() => setError("The chess engine could not start. Reload the page and try again."));
        return () => controller.abort();
    }, [exploring, position.fen, getEngine]);

    const lines = exploring
        ? live?.fen == position.fen ? live.lines : []
        : position.lines;
    // Hold the last known score while a new position is being searched
    const heldScore = useRef({ text: "0.0", chances: 0.5 });
    if (!retrying && lines[0]) {
        heldScore.current = {
            text: formatEvaluation(lines[0].evaluation),
            chances: whiteChances(lines[0].evaluation, position.fen)
        };
    }

    // ---- Moving through the game
    const go = useCallback((next: number) => {
        const target = Math.min(positions.length - 1, Math.max(0, next));
        setLine([]);
        setPly(target);
        if (settings.sound && target != ply && positions[target].san) {
            playMoveSound(positions[target].san!);
        }
    }, [positions, ply, settings.sound]);

    const back = () => exploring ? setLine(line.slice(0, -1)) : go(ply - 1);
    const forward = () => { if (!exploring) go(ply + 1); };

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if ((event.target as HTMLElement).closest("input, select, textarea, dialog")) return;
            const actions: Record<string, () => void> = {
                f: () => setView(side => side == "white" ? "black" : "white"),
                ...(!retrying && {
                    ArrowLeft: back, ArrowRight: forward,
                    Home: () => go(0), End: () => go(positions.length - 1)
                })
            };
            if (!actions[event.key]) return;
            event.preventDefault();
            actions[event.key]();
        };
        addEventListener("keydown", onKey);
        return () => removeEventListener("keydown", onKey);
    });

    // Keep the current move visible without scrolling the page
    const list = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const current = list.current?.querySelector<HTMLElement>("[aria-current]");
        if (list.current && current) {
            list.current.scrollTop = current.offsetTop - list.current.clientHeight / 2;
        }
    }, [ply, tab]);

    function onMove(move: Move) {
        const played: Position = {
            fen: move.after, san: move.san, uci: move.lan,
            side: move.color == "w" ? "white" : "black", lines: []
        };
        if (settings.sound) playMoveSound(move.san);
        if (retrying) {
            checkAttempt(played);
        } else if (!exploring && positions[ply + 1]?.uci == played.uci) {
            setPly(ply + 1);
        } else {
            setLine([...line, played]);
        }
    }

    // The better alternative to the move that was just played
    const better = !retrying && !exploring && previous?.lines[0]?.moves[0];
    let arrow: string | undefined;
    if (retrying) {
        if (attempt == "shown") arrow = answer?.uci;
    } else if (settings.arrows) {
        if (exploring) arrow = lines[0]?.moves[0]?.uci;
        else if (better && better.uci != position.uci
            && (isError(position.classification) || position.classification == Classification.OKAY)
        ) arrow = better.uci;
    }

    const white = summarise(positions, "white");
    const black = summarise(positions, "black");
    const other: Side = view == "white" ? "black" : "white";
    const shownPly = retrying ? taskPly - 1 : ply;
    const clockOf = (side: Side) => {
        for (let index = shownPly; index > 0; index--) {
            if (positions[index].side == side) return formatClock(positions[index].clock);
        }
        return null;
    };
    const playerBar = (side: Side) => {
        const lead = balance(position.fen, side);
        const clock = clockOf(side);
        return <div className="player">
            <span className={`stone ${side}`} />
            <b>{game[side].name}</b>
            {game[side].rating && <span className="muted">{game[side].rating}</span>}
            {lead > 0 && <span className="muted">+{lead}</span>}
            {clock && <time className={sideToMove(position.fen) == side ? "active" : ""}>{clock}</time>}
        </div>;
    };

    const result = game.result == "unknown" ? "Unfinished"
        : game.result == "draw" ? "Draw" : `${game[game.result].name} won`;
    const rating = ratingOf(position.classification);

    return <div className="review" style={{ "--chances": heldScore.current.chances } as CSSProperties}>
        <section className="stage" aria-label="Board">
            <div className="game-title">
                <a className="icon" href="#games" aria-label="Back to games"><ArrowLeft size={20} /></a>
                <div>
                    <h1>{game.white.name} vs {game.black.name}</h1>
                    <p>{[result + (game.ending && game.ending.length < 25 && !game.ending.includes(" won")
                        ? ` (${game.ending.toLowerCase()})` : ""),
                    game.opening || positions.at(-1)?.opening, formatDate(game.date)].filter(Boolean).join(", ")}</p>
                </div>
            </div>
            {playerBar(other)}
            <div className="board-row">
                <div className={`eval ${view}`} role="img"
                    aria-label={retrying ? "Evaluation hidden" : `Evaluation ${heldScore.current.text}`}>
                    {!retrying && <>
                        <i />
                        <span>{heldScore.current.text}</span>
                    </>}
                </div>
                <Board fen={position.fen} side={view} arrow={arrow}
                    lastMove={retrying && !tried ? positions[taskPly - 1].uci : position.uci}
                    classification={retrying ? undefined : position.classification}
                    hint={retrying && hinted && attempt == "try" ? answer?.uci.slice(0, 2) : undefined}
                    locked={retrying && attempt != "try"}
                    onMove={onMove} />
            </div>
            {playerBar(view)}
            <div className="controls">
                <button type="button" aria-label="First move" disabled={retrying} onClick={() => go(0)}><ChevronFirst /></button>
                <button type="button" aria-label="Previous move" disabled={retrying} onClick={back}><ChevronLeft /></button>
                <button type="button" aria-label="Next move" disabled={retrying || exploring} onClick={forward}><ChevronRight /></button>
                <button type="button" aria-label="Last move" disabled={retrying} onClick={() => go(positions.length - 1)}><ChevronLast /></button>
                <button type="button" aria-label="Flip board" onClick={() => setView(other)}><ArrowUpDown size={20} /></button>
            </div>
        </section>

        <section className="panel" aria-label="Review">
            {progress != null && <div className="progress" role="status">
                <p><b>Stockfish is checking every move</b><span>{Math.round(progress * 100)}%</span></p>
                <progress value={progress} aria-label="Analysis progress" />
            </div>}
            {error && <p className="error" role="alert">{error}{" "}
                {!reviewed && <button type="button" className="link" onClick={() => setRun(run + 1)}>Try again</button>}
            </p>}

            {reviewed && <EvalGraph positions={positions} current={shownPly}
                onSelect={index => { if (retrying) setTab("moves"); go(index); }} />}

            <div className="tabs" role="tablist">
                {([["report", "Report"], ["moves", "Moves"], ["retry", "Retry mistakes"]] as const)
                    .map(([id, label]) => <button type="button" role="tab" key={id} aria-selected={tab == id}
                        disabled={!reviewed && id != "moves"} onClick={() => openTab(id)}>{label}</button>)}
            </div>

            {!retrying && tab != "retry" && (exploring || position.san) && <div className="coach" aria-live="polite">
                {exploring
                    ? <>
                        <p><b>Trying your own moves:</b> {line.map(move => move.san).join(" ")}</p>
                        <button type="button" onClick={() => setLine([])}>Back to the game</button>
                    </>
                    : <>
                        <h2>{position.classification && <Badge id={position.classification} size={28} />}
                            {position.san}{rating && <span style={{ color: rating.colour }}>{rating.label}</span>}</h2>
                        {previous && explain(position, previous).map(text => <p key={text}>{text}</p>)}
                        {previous?.lines[0] && position.lines[0] && isError(position.classification) && <p className="muted">
                            {position.side == "white" ? "White" : "Black"}'s winning chances:{" "}
                            {chances(previous, position.side!)}% before, {chances(position, position.side!)}% after.
                        </p>}
                    </>}
            </div>}

            {tab == "report" && (reviewed
                ? <Report white={white} black={black} review={review}
                    onRetry={() => openTab("retry")} onSelect={(id, side) => {
                        const matches = positions.flatMap((entry, index) =>
                            entry.side == side && entry.classification == id ? index : []);
                        if (matches.length) go(matches.find(index => index > ply) ?? matches[0]);
                    }} />
                : <p className="empty">The report appears when the check is finished. You can already step through the game.</p>)}

            {tab == "moves" && <>
                {lines.length > 0 && <ol className="engine" aria-label="Engine lines">
                    {lines.filter(entry => entry.moves.length).map(entry => <li key={entry.index}>
                        <b>{formatEvaluation(entry.evaluation)}</b>
                        <span>{entry.moves.map(move => move.san).join(" ")}</span>
                        <small>depth {entry.depth}</small>
                    </li>)}
                </ol>}
                <div className="moves" ref={list}>
                    {positions.map((entry, index) => index > 0 && <MoveButton key={index} entry={entry}
                        number={entry.side == "white" || index == 1 ? moveNumber(entry, positions[index - 1]) : ""}
                        current={index == ply && !exploring} onClick={() => go(index)} />)}
                </div>
                <div className="row">
                    <button type="button" onClick={async () => {
                        try {
                            await navigator.clipboard.writeText(game.pgn);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                        } catch { setError("The browser didn't allow copying."); }
                    }}><Copy size={18} /> {copied ? "Copied" : "Copy PGN"}</button>
                    {reviewed && <button type="button" disabled={progress != null}
                        onClick={() => setRun(run + 1)}>Check again</button>}
                    {game.url && /^https:\/\/(www\.)?chess\.com\//.test(game.url)
                        && <a className="button" href={game.url} target="_blank" rel="noreferrer">Open on Chess.com</a>}
                </div>
            </>}

            {tab == "retry" && <div className="retry">
                <div className="choices two">
                    {(["white", "black"] as const).map(side => <button type="button" key={side}
                        aria-pressed={retrySide == side} onClick={() => {
                            setRetrySide(side);
                            setView(side);
                            openTask(0);
                        }}><b>{game[side].name}</b><small>{side == "white" ? "White" : "Black"}</small></button>)}
                </div>
                {!retrying
                    ? <p className="empty">No inaccuracies, mistakes or blunders for this side. Nothing to retry.</p>
                    : <>
                        <div className="tasks">{mistakes.map((index, number) => <button type="button" key={index}
                            aria-label={`Position ${number + 1}${solved.includes(index) ? ", solved" : ""}`}
                            aria-current={number == task || undefined}
                            className={solved.includes(index) ? "solved" : ""}
                            onClick={() => openTask(number)}>{number + 1}</button>)}</div>
                        <div className="coach" aria-live="polite">
                            <h2>{{
                                try: `Find a better move for ${retrySide == "white" ? "White" : "Black"}`,
                                checking: "Checking your move…",
                                right: tried?.uci == answer?.uci ? "Correct, that's the best move" : "Good, that works too",
                                wrong: "Not quite",
                                shown: `The best move is ${answer?.san}`
                            }[attempt]}</h2>
                            {attempt == "try" && <p>In the game, {moveNumber(positions[taskPly], positions[taskPly - 1])}{" "}
                                {positions[taskPly].san} was played here. It was
                                {positions[taskPly].classification == Classification.INACCURACY ? " an " : " a "}
                                {ratingOf(positions[taskPly].classification)!.label.toLowerCase()}.
                                {hinted && " Hint: move the highlighted piece."}</p>}
                            {attempt == "wrong" && <p>{tried?.san} gives away too much. Try again, or ask for a hint.</p>}
                            {attempt == "right" && tried?.uci != answer?.uci && <p>The engine's first choice was {answer?.san}.</p>}
                            <div className="row">
                                {attempt == "try" && !hinted && <button type="button" onClick={() => setHinted(true)}>
                                    <Lightbulb size={18} /> Hint</button>}
                                {attempt == "wrong" && <button type="button" className="primary" onClick={() => {
                                    setAttempt("try");
                                    setTried(null);
                                }}>Try again</button>}
                                {(attempt == "try" || attempt == "wrong") && <button type="button" onClick={() => {
                                    setTried(null);
                                    setAttempt("shown");
                                }}>Show answer</button>}
                                {(attempt == "right" || attempt == "shown") && (task < mistakes.length - 1
                                    ? <button type="button" className="primary" onClick={() => openTask(task + 1)}>Next position</button>
                                    : <button type="button" className="primary" onClick={() => openTab("report")}>Back to the report</button>)}
                            </div>
                        </div>
                        <p className="muted">{solved.filter(index => mistakes.includes(index)).length} of {mistakes.length} solved</p>
                    </>}
            </div>}
        </section>
    </div>;
}

function chances(position: Position, side: Side) {
    const white = whiteChances(position.lines[0].evaluation, position.fen);
    return Math.round((side == "white" ? white : 1 - white) * 100);
}

function MoveButton({ entry, number, current, onClick }: {
    entry: Position; number: string; current: boolean; onClick: () => void;
}) {
    return <>
        {number && <span className="number">{number}</span>}
        <button type="button" aria-current={current || undefined} onClick={onClick}>
            {entry.classification && <Badge id={entry.classification} size={18} />}
            {entry.san}
            {entry.clock != undefined && <time>{formatClock(entry.clock)}</time>}
        </button>
    </>;
}

type Summary = ReturnType<typeof summarise>;

function Report({ white, black, review, onRetry, onSelect }: {
    white: Summary; black: Summary; review: Review;
    onRetry: () => void;
    onSelect: (id: Classification, side: Side) => void;
}) {
    const { game } = review;
    const cell = (summary: Summary, side: Side, id: Classification, label: string) =>
        <button type="button" disabled={!summary.counts[id]} onClick={() => onSelect(id, side)}
            aria-label={`${summary.counts[id]} ${label} by ${side}`}>{summary.counts[id]}</button>;

    return <>
        <table className="report">
            <thead><tr><th><span className="hidden">Measure</span></th>
                <th><span className="stone white" /> {game.white.name}</th>
                <th><span className="stone black" /> {game.black.name}</th></tr></thead>
            <tbody>
                <tr className="accuracy"><th>Accuracy</th>
                    <td>{percent(white.accuracy)}</td><td>{percent(black.accuracy)}</td></tr>
                {ratings.map(({ id, label }) => <tr key={id}>
                    <th><Badge id={id} /> {label}</th>
                    <td>{cell(white, "white", id, label)}</td>
                    <td>{cell(black, "black", id, label)}</td>
                </tr>)}
                <tr className="group"><th colSpan={3}>Accuracy by phase</th></tr>
                {white.phases.map((phase, index) => <tr key={phase.name}>
                    <th>{phase.name}</th>
                    <td>{percent(phase.accuracy)}</td><td>{percent(black.phases[index].accuracy)}</td>
                </tr>)}
            </tbody>
        </table>
        <button type="button" className="primary wide" onClick={onRetry}>Retry mistakes</button>
        <p className="muted">Checked with Stockfish 17 at depth {review.depth}. Accuracy is calculated
            differently from Chess.com, so the numbers won't match exactly.</p>
    </>;
}
