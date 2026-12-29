import { whiteChances, isError, ratingOf, formatEvaluation } from "../lib/analysis";
import { Classification } from "@/constants/Classification";
import type { Position } from "../lib/game";

/** White's winning chances through the game. Click to jump to a move. */
export function EvalGraph({ positions, current, onSelect }: {
    positions: Position[];
    current: number;
    onSelect: (index: number) => void;
}) {
    const last = Math.max(1, positions.length - 1);
    const points = positions.map((position, index) => {
        const evaluation = position.lines[0]?.evaluation;
        return {
            x: index / last * 100,
            y: evaluation ? 100 - whiteChances(evaluation, position.fen) * 100 : 50,
            position, index
        };
    });
    const marked = points.filter(({ position }) =>
        isError(position.classification)
        || position.classification == Classification.BRILLIANT
        || position.classification == Classification.CRITICAL);
    const evaluation = positions[current]?.lines[0]?.evaluation;

    return <div className="graph" role="slider" tabIndex={0} aria-label="Evaluation graph"
        aria-valuemin={0} aria-valuemax={last} aria-valuenow={current}
        aria-valuetext={evaluation && `Move ${current}, evaluation ${formatEvaluation(evaluation)}`}
        onClick={event => {
            const box = event.currentTarget.getBoundingClientRect();
            const share = (event.clientX - box.left) / box.width;
            onSelect(Math.round(Math.min(1, Math.max(0, share)) * last));
        }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polygon points={`0,100 ${points.map(({ x, y }) => `${x},${y}`).join(" ")} 100,100`} />
            <line x1="0" x2="100" y1="50" y2="50" />
        </svg>
        <i className="graph-now" style={{ left: `${current / last * 100}%` }} />
        {marked.map(({ x, y, position, index }) => <i key={index} className="graph-dot" style={{
            left: `${x}%`, top: `${y}%`, background: ratingOf(position.classification)!.colour
        }} />)}
    </div>;
}
