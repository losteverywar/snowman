import { useCallback, useEffect, useRef, useState } from "react";
import type { Move } from "chess.js";
import { Lightbulb } from "lucide-react";
import { chanceLoss, describeMove, ratingOf } from "../lib/analysis";
import { problems, type Task } from "../lib/coach";
import { moveNumber, type Position } from "../lib/game";
import { playMoveSound } from "../lib/sound";
import { loadSolved, saveSolved, useSettings } from "../lib/store";
import { Board } from "./Board";
import { Coach } from "./Coach";
import { useEngine } from "./useEngine";

type State = "try" | "checking" | "right" | "wrong" | "shown";

/** Play a better move than the one in the game. */
export function Trainer({ tasks, showGame, onDone }: {
    tasks: Task[];
    showGame?: boolean;
    onDone: () => void;
}) {
    const settings = useSettings();
    const getEngine = useEngine();
    const [index, setIndex] = useState(0);
    const [state, setState] = useState<State>("try");
    const [tried, setTried] = useState<Position | null>(null);
    const [hinted, setHinted] = useState(false);
    const [solved, setSolved] = useState(loadSolved);
    const [error, setError] = useState("");
    const check = useRef<AbortController | null>(null);
    const task = tasks[index];

    useEffect(() => () => check.current?.abort(), []);

    function open(next: number) {
        check.current?.abort();
        setIndex(next);
        setState("try");
        setTried(null);
        setHinted(false);
        setError("");
    }

    const answer = task.before.lines[0].moves[0];

    async function judge(move: Move) {
        const played: Position = { fen: move.after, san: move.san, uci: move.lan, lines: [] };
        if (settings.sound) playMoveSound(move.san);
        setTried(played);
        let right = played.uci == answer.uci;

        if (!right) {
            setState("checking");
            const controller = check.current = new AbortController();
            try {
                const [reply] = await getEngine().search(played.fen, {
                    depth: 14, lines: 1, signal: controller.signal
                });
                if (controller.signal.aborted) return;
                right = !!reply && chanceLoss(
                    task.before.lines[0].evaluation, reply.evaluation, task.side
                ) < 0.045;
            } catch {
                setError("The chess engine could not check this move. Reload the page and try again.");
                setState("try");
                setTried(null);
                return;
            }
        }
        setState(right ? "right" : "wrong");
        if (right) {
            const next = [...new Set([...loadSolved(), task.key])];
            setSolved(next);
            saveSolved(next);
        }
    }

    // A stable handler lets the board skip needless redraws
    const latest = useRef(judge);
    latest.current = judge;
    const onMove = useCallback((move: Move) => { latest.current(move); }, []);

    const rating = ratingOf(task.played.classification)!;
    const player = task.side == "white" ? "White" : "Black";

    return <div className="trainer">
        <div className="trainer-text">
            <Coach rating={state == "right" ? undefined : task.played.classification}>
                <h2>{{
                    try: `Find a better move for ${player}`,
                    checking: "Checking your move…",
                    right: tried?.uci == answer.uci ? "Correct, that's the best move" : "Good, that works too",
                    wrong: "Not quite",
                    shown: `The best move is ${answer.san}`
                }[state]}</h2>
                {state == "try" && <p>In the game, {moveNumber(task.played, task.before)} {task.played.san} was
                    played here. It was {/^[aeiou]/i.test(rating.label) ? "an" : "a"} {rating.label.toLowerCase()}.
                    {hinted && " Hint: move the highlighted piece."}</p>}
                {state == "wrong" && <p>{tried?.san} gives away too much. Try again, or take a hint.</p>}
                {(state == "right" || state == "shown") && <p>
                    {answer.san} {describeMove(task.before.fen, answer.uci)}.
                    {task.problem && ` ${problems[task.problem].advice}`}</p>}
                {showGame && <small>{task.game.white.name} vs {task.game.black.name}</small>}
            </Coach>
            {error && <p className="error" role="alert">{error}</p>}
        </div>
        <div className="trainer-board">
            <Board fen={tried?.fen || task.before.fen} side={task.side}
                lastMove={tried ? tried.uci : task.before.uci}
                arrows={state == "shown" ? [{ uci: answer.uci, kind: "best" }] : undefined}
                hint={hinted && state == "try" ? answer.uci.slice(0, 2) : undefined}
                locked={state != "try"} onMove={onMove} />
        </div>
        <div className="trainer-side">
            <div className="pair">
                {(state == "try" || state == "checking") && <>
                    <button type="button" disabled={hinted || state == "checking"} onClick={() => setHinted(true)}>
                        <Lightbulb size={19} /> Hint</button>
                    <button type="button" disabled={state == "checking"} onClick={() => setState("shown")}>Show answer</button>
                </>}
                {state == "wrong" && <>
                    <button type="button" onClick={() => { setTried(null); setState("shown"); }}>Show answer</button>
                    <button type="button" className="primary" onClick={() => {
                        setTried(null);
                        setState("try");
                    }}>Try again</button>
                </>}
                {(state == "right" || state == "shown") && <>
                    <button type="button" onClick={() => open(index)}>Repeat</button>
                    {index < tasks.length - 1
                        ? <button type="button" className="primary" onClick={() => open(index + 1)}>Next</button>
                        : <button type="button" className="primary" onClick={onDone}>Finish</button>}
                </>}
            </div>
            <div className="tasks" aria-label="Positions">{tasks.map((entry, number) => {
                const done = solved.includes(entry.key);
                return <button type="button" key={entry.key} className={done ? "solved" : ""}
                    aria-label={`Position ${number + 1}${done ? ", solved" : ""}`}
                    aria-current={number == index || undefined} onClick={() => open(number)}>{number + 1}</button>;
            })}</div>
            <p className="muted">{tasks.filter(entry => solved.includes(entry.key)).length} of {tasks.length} solved</p>
        </div>
    </div>;
}
