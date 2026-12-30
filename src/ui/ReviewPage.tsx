import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Move } from "chess.js";
import {
    ArrowLeft, ArrowUpDown, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Copy,
    MessageCircleQuestion, Pause, Pencil, Play, Settings, Sparkles
} from "lucide-react";
import type { EngineLine } from "@/types/game/position/EngineLine";
import { reviewGame } from "../engine/review";
import {
    balance, explain, explainMore, formatEvaluation, ratingOf, sideToMove, whiteChances
} from "../lib/analysis";
import { claudeError, movePrompt, useClaude } from "../lib/claude";
import { tasksFrom } from "../lib/coach";
import { formatClock, moveNumber, type Position, type Review, type Side } from "../lib/game";
import { playMoveSound } from "../lib/sound";
import { gameDate, playerSide } from "../lib/stats";
import { saveReview, useSettings } from "../lib/store";
import { Badge } from "./Badge";
import { Board, type Arrow } from "./Board";
import { Coach } from "./Coach";
import { EvalGraph } from "./EvalGraph";
import { formatDate } from "./Games";
import { GameSummary, Report } from "./Report";
import { Trainer } from "./Trainer";
import { useEngine } from "./useEngine";

type Mode = "report" | "review" | "retry";

export function ReviewPage({ initial, back, onSaved, onSettings }: {
    initial: Review;
    back: string;
    onSaved: () => void;
    onSettings: () => void;
}) {
    const settings = useSettings();
    const getEngine = useEngine();
    const sample = useClaude();
    const [review, setReview] = useState(initial);
    const [progress, setProgress] = useState<number | null>(null);
    const [error, setError] = useState("");
    const [run, setRun] = useState(0);
    const [ply, setPly] = useState(0);
    /** Moves that the user tries on the board, away from the game. */
    const [line, setLine] = useState<Position[]>([]);
    const [mode, setMode] = useState<Mode>("report");
    const own = playerSide(review.game, settings.username) || "white";
    const [view, setView] = useState<Side>(own);
    const [retrySide, setRetrySide] = useState<Side>(own);
    const [playing, setPlaying] = useState(false);
    const [drawing, setDrawing] = useState(false);
    const [explained, setExplained] = useState(false);
    const [answer, setAnswer] = useState<{ ply: number; text: string; busy: boolean; error: string } | null>(null);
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
        ).then(async result => {
            if (controller.signal.aborted) return;
            setReview(result);
            setProgress(null);
            await saveReview(result);
            onSaved();
        }).catch(reason => {
            if (controller.signal.aborted) return;
            setProgress(null);
            setError(reason instanceof Error ? reason.message : "The analysis failed.");
        });
        return () => controller.abort();
        // Changing the depth setting must not restart a running review
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [game, run]);

    // ---- What the board shows
    const exploring = line.length > 0;
    const position = exploring ? line[line.length - 1] : positions[ply];
    const previous: Position | undefined = exploring
        ? line[line.length - 2] || positions[ply] : positions[ply - 1];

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
    if (lines[0]) {
        heldScore.current = {
            text: formatEvaluation(lines[0].evaluation),
            chances: whiteChances(lines[0].evaluation, position.fen)
        };
    }

    // ---- Moving through the game
    const last = positions.length - 1;
    const go = useCallback((next: number) => {
        const target = Math.min(positions.length - 1, Math.max(0, next));
        setLine([]);
        setExplained(false);
        setPly(target);
        if (settings.sound && target != ply && positions[target].san) {
            playMoveSound(positions[target].san!);
        }
    }, [positions, ply, settings.sound]);

    const stepBack = () => { setPlaying(false); if (exploring) setLine(line.slice(0, -1)); else go(ply - 1); };
    const stepOn = () => { setPlaying(false); if (exploring) setLine([]); else go(ply + 1); };

    useEffect(() => {
        if (!playing) return;
        if (ply >= last || exploring || mode != "review") return setPlaying(false);
        const timer = setTimeout(() => go(ply + 1), 1100 + settings.speed);
        return () => clearTimeout(timer);
    }, [playing, ply, last, exploring, mode, go, settings.speed]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey || mode == "retry") return;
            if ((event.target as HTMLElement).closest("input, select, textarea, dialog")) return;
            const actions: Record<string, () => void> = {
                f: () => setView(side => side == "white" ? "black" : "white"),
                ArrowLeft: stepBack, ArrowRight: stepOn,
                Home: () => go(0), End: () => go(last)
            };
            if (!actions[event.key]) return;
            event.preventDefault();
            actions[event.key]();
        };
        addEventListener("keydown", onKey);
        return () => removeEventListener("keydown", onKey);
    });

    // Keep the current move visible without scrolling the page
    const strip = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const list = strip.current;
        const current = list?.querySelector<HTMLElement>("[aria-current]");
        if (!list || !current) return;
        list.scrollTo({
            left: current.offsetLeft - list.clientWidth / 2 + current.offsetWidth / 2,
            top: current.offsetTop - list.clientHeight / 2,
            behavior: "smooth"
        });
    }, [ply, mode]);

    function play(move: Move) {
        const played: Position = {
            fen: move.after, san: move.san, uci: move.lan,
            side: move.color == "w" ? "white" : "black", lines: []
        };
        if (settings.sound) playMoveSound(move.san);
        setPlaying(false);
        setExplained(false);
        if (mode == "report") setMode("review");
        if (!exploring && positions[ply + 1]?.uci == played.uci) setPly(ply + 1);
        else setLine([...line, played]);
    }
    // A stable handler lets the board skip needless redraws
    const latest = useRef(play);
    latest.current = play;
    const onMove = useCallback((move: Move) => latest.current(move), []);

    const suggested = exploring || settings.arrowsFor == "next" ? lines : previous?.lines;
    const arrows = useMemo(() => {
        const found: Arrow[] = [];
        const best = suggested?.[0]?.moves[0]?.uci;
        const second = suggested?.[1]?.moves[0]?.uci;
        const showsLast = suggested == previous?.lines;
        if (settings.secondArrow && second && !(showsLast && second == position.uci)) found.push({ uci: second, kind: "second" });
        if (settings.bestArrow && best && !(showsLast && best == position.uci)) found.push({ uci: best, kind: "best" });
        return found;
        // The moves decide the arrows, not every engine update
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [suggested?.[0]?.moves[0]?.uci, suggested?.[1]?.moves[0]?.uci, position, settings]);

    async function askClaude() {
        if (!sample || !previous || exploring) return;
        const asked = ply;
        setAnswer({ ply: asked, text: "", busy: true, error: "" });
        try {
            const { text } = await sample(movePrompt(position, previous, game), {
                onText: update => setAnswer({ ply: asked, text: update.text, busy: true, error: "" })
            });
            setAnswer(null);
            const next = {
                ...review,
                positions: positions.map((entry, index) => index == asked ? { ...entry, note: text } : entry)
            };
            setReview(next);
            saveReview(next);
        } catch (reason) {
            setAnswer({ ply: asked, text: "", busy: false, error: claudeError(reason) });
        }
    }

    const other: Side = view == "white" ? "black" : "white";
    const clockOf = (side: Side) => {
        for (let index = ply; index > 0; index--) {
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

    const rating = ratingOf(position.classification);
    const pending = answer?.ply == ply ? answer : null;
    const claudeText = pending?.text || position.note;
    const talk = exploring
        ? <Coach>
            <div className="coach-head"><h2>Your own line</h2><b className="score-chip">{heldScore.current.text}</b></div>
            <p>{line.map(move => move.san).join(" ")}. {lines[0]?.moves[0]
                ? `Best now: ${lines[0].moves[0].san}.` : lines[0] ? "" : "Checking…"}</p>
            <button type="button" className="dark" onClick={() => setLine([])}>Back to the game</button>
        </Coach>
        : !position.san
            ? <Coach><h2>Ready when you are</h2><p>Tap Next to go through the game. You can also move the pieces to try your own ideas.</p></Coach>
            : <Coach rating={position.classification}>
                <div className="coach-head">
                    <h2>{position.classification && <Badge id={position.classification} size={26} />} {position.san}
                        {rating && <span> {rating.label}</span>}</h2>
                    <span className="coach-tools">
                        {lines[0] && <b className="score-chip">{heldScore.current.text}</b>}
                        {reviewed && previous && !explained && <button type="button" className="quiet" onClick={() => setExplained(true)}>
                            <MessageCircleQuestion size={18} /> Explain</button>}
                    </span>
                </div>
                {previous && explain(position, previous).map(text => <p key={text}>{text}</p>)}
                {explained && previous && <div className="explained">
                    {explainMore(position, previous).map(step => <p key={step.title}><b>{step.title}</b>{step.text}</p>)}
                    {claudeText && <p className="prose"><b>Claude's explanation</b>{claudeText}</p>}
                    {pending?.error && <p role="alert">{pending.error}</p>}
                    <div className="row">
                        {sample && !position.note && <button type="button" className="dark" disabled={!!answer?.busy} onClick={askClaude}>
                            <Sparkles size={18} /> {pending?.busy ? "Thinking…" : "Ask Claude"}</button>}
                        <button type="button" className="quiet" onClick={() => setExplained(false)}>Close</button>
                    </div>
                </div>}
            </Coach>;

    const tasks = useMemo(() => mode == "retry" ? tasksFrom(positions, game, retrySide) : [],
        [mode, positions, game, retrySide]);
    const open = (next: Mode) => {
        setMode(next);
        setPlaying(false);
        setLine([]);
        scrollTo(0, 0);
    };
    const start = () => { open("review"); go(ply || 1); };

    return <div className={`review ${mode}`} style={{ "--chances": heldScore.current.chances } as CSSProperties}>
        <div className="review-bar">
            <a className="icon" href={back} aria-label="Back"><ArrowLeft size={22} /></a>
            <div className="tabs">
                {([["report", "Report"], ["review", "Review"], ["retry", "Retry"]] as const).map(([id, label]) =>
                    <button type="button" key={id} aria-pressed={mode == id} disabled={!reviewed && id == "retry"}
                        onClick={() => id == "review" ? start() : open(id)}>{label}</button>)}
            </div>
            <button type="button" className="icon review-settings" aria-label="Settings" onClick={onSettings}><Settings size={21} /></button>
        </div>
        <div className="game-title">
            <h1>{game.white.name} vs {game.black.name}</h1>
            <p className="muted">{[game.opening || positions.at(-1)?.opening, formatDate(gameDate(game))].filter(Boolean).join(", ")}</p>
        </div>

        {mode == "retry"
            ? <div className="retry">
                <div className="segments">{(["white", "black"] as const).map(side => <button type="button" key={side}
                    aria-pressed={retrySide == side} onClick={() => setRetrySide(side)}>
                    <i className={`stone ${side}`} /> {game[side].name}</button>)}</div>
                {tasks.length
                    ? <Trainer key={retrySide} tasks={tasks} onDone={() => open("report")} />
                    : <p className="empty">No inaccuracies, mistakes or blunders for this side. Nothing to retry.</p>}
            </div>
            : <>
                <div className={explained && mode == "review" ? "talk open" : "talk"}>
                    {mode == "report"
                        ? reviewed && <GameSummary review={review} own={own} onRetry={() => open("retry")} />
                        : talk}
                </div>
                <section className="stage" aria-label="Board">
                    {playerBar(other)}
                    <div className={settings.evalBar ? "board-row" : "board-row plain"}>
                        {settings.evalBar && <div className={`eval ${view}`} role="img" aria-label={`Evaluation ${heldScore.current.text}`}>
                            <i /><span>{heldScore.current.text}</span></div>}
                        <Board fen={position.fen} side={view} arrows={arrows} drawing={drawing}
                            lastMove={position.uci} classification={position.classification} onMove={onMove} />
                    </div>
                    {playerBar(view)}
                </section>
                <section className="panel" aria-label="Details">
                    {progress != null && <div className="card progress" role="status">
                        <p><b>Stockfish is checking every move</b><span>{Math.round(progress * 100)}%</span></p>
                        <progress value={progress} aria-label="Analysis progress" />
                    </div>}
                    {error && <p className="error" role="alert">{error}{" "}
                        {!reviewed && <button type="button" className="link" onClick={() => setRun(run + 1)}>Try again</button>}</p>}

                    {mode == "review" && <>
                        <div className="moves" ref={strip}>
                            {positions.map((entry, index) => index > 0 && <MoveButton key={index} entry={entry}
                                number={entry.side == "white" || index == 1 ? moveNumber(entry, positions[index - 1]) : ""}
                                current={index == ply && !exploring} onClick={() => { setPlaying(false); go(index); }} />)}
                        </div>
                        <div className="tools">
                            <button type="button" aria-label="Flip board" onClick={() => setView(other)}><ArrowUpDown size={20} /><small>Flip</small></button>
                            <button type="button" aria-label="Draw arrows" aria-pressed={drawing} onClick={() => setDrawing(!drawing)}><Pencil size={20} /><small>Draw</small></button>
                            <button type="button" aria-label={playing ? "Pause" : "Play moves"} disabled={ply >= last && !playing} onClick={() => setPlaying(!playing)}>
                                {playing ? <Pause size={20} /> : <Play size={20} />}<small>{playing ? "Pause" : "Play"}</small></button>
                            <button type="button" aria-label="First move" onClick={() => go(0)}><ChevronFirst size={20} /><small>Start</small></button>
                            <button type="button" aria-label="Last move" onClick={() => go(last)}><ChevronLast size={20} /><small>End</small></button>
                        </div>
                        {drawing && <p className="muted">Tap two squares to draw an arrow. Repeat the same two to remove it. Tap Draw to stop.</p>}
                        <div className="controls">
                            <button type="button" aria-label="Previous move" disabled={!ply && !exploring} onClick={stepBack}><ChevronLeft /></button>
                            <button type="button" className="primary" disabled={!exploring && ply >= last} onClick={stepOn}>
                                {exploring ? "Back to the game" : <>Next <ChevronRight /></>}</button>
                        </div>
                    </>}

                    {reviewed && <EvalGraph positions={positions} current={ply}
                        onSelect={index => { setMode("review"); go(index); }} />}

                    {mode == "review" && lines.length > 0 && <section className="card">
                        <h2>Engine lines</h2>
                        <ol className="engine">{lines.filter(entry => entry.moves.length).map(entry => <li key={entry.index}>
                            <b>{formatEvaluation(entry.evaluation)}</b>
                            <span>{entry.moves.map(move => move.san).join(" ")}</span></li>)}</ol>
                    </section>}

                    {mode == "report" && (reviewed
                        ? <>
                            <Report review={review} onSelect={(id, side) => {
                                const matches = positions.flatMap((entry, index) =>
                                    entry.side == side && entry.classification == id ? index : []);
                                open("review");
                                go(matches.find(index => index > ply) ?? matches[0]);
                            }} />
                            <div className="controls single"><button type="button" className="primary" onClick={start}>Start review</button></div>
                        </>
                        : <p className="muted">Your report appears here when the check is finished. You can already open Review and go through the moves.</p>)}

                    <div className="row">
                        <button type="button" onClick={async () => {
                            try {
                                await navigator.clipboard.writeText(game.pgn);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 2000);
                            } catch { setError("The browser didn't allow copying."); }
                        }}><Copy size={18} /> {copied ? "Copied" : "Copy PGN"}</button>
                        {reviewed && <button type="button" disabled={progress != null} onClick={() => setRun(run + 1)}>Check again</button>}
                        {game.url && /^https:\/\/(www\.)?chess\.com\//.test(game.url)
                            && <a className="button" href={game.url} target="_blank" rel="noreferrer">Open on Chess.com</a>}
                    </div>
                </section>
            </>}
    </div>;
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
