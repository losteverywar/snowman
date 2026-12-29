import type { Classification } from "@/constants/Classification";
import { estimateRating, ratings, summarise, summariseGame } from "../lib/analysis";
import type { Review, Side } from "../lib/game";
import { Badge } from "./Badge";
import { Coach } from "./Coach";

const percent = (value?: number) => value == undefined ? "–" : value.toFixed(1);
const sides = ["white", "black"] as const;

export function GameSummary({ review, own, onRetry }: { review: Review; own: Side; onRetry: () => void }) {
    const { result } = review.game;
    const errors = summarise(review.positions, own).counts;
    const heading = result == "unknown" ? "Here is your review"
        : result == "draw" ? "You drew this game" : result == own ? "You won this game" : "You lost this game";
    return <Coach>
        <h2>{heading}</h2>
        <p>{summariseGame(review.positions, own, result)}</p>
        {errors.blunder + errors.mistake + errors.inaccuracy > 0 &&
            <button type="button" className="dark" onClick={onRetry}>Retry mistakes</button>}
    </Coach>;
}

export function Report({ review, onSelect }: {
    review: Review;
    onSelect: (id: Classification, side: Side) => void;
}) {
    const { game, positions } = review;
    const [white, black] = sides.map(side => summarise(positions, side));
    const estimates = sides.map(side => estimateRating(positions, side));
    const score = { white: "1–0", black: "0–1", draw: "½–½", unknown: "–" }[game.result];
    const ring = (side: Side, value?: number) => <div className="ring-player">
        <div className="ring" style={{ background: `conic-gradient(var(--accent) ${value ?? 0}%, var(--control) 0)` }}>
            <b>{percent(value)}</b></div>
        <p><i className={`stone ${side}`} /> <b>{game[side].name}</b></p>
        <small>{game[side].rating || ""}</small>
    </div>;
    const cell = (counts: Record<Classification, number>, side: Side, id: Classification, label: string) =>
        <button type="button" disabled={!counts[id]} onClick={() => onSelect(id, side)}
            aria-label={`${counts[id]} ${label} by ${side}`}>{counts[id]}</button>;

    return <>
        <section className="rings" aria-label="Accuracy">
            {ring("white", white.accuracy)}
            <div className="score"><b>{score}</b><small>Accuracy</small></div>
            {ring("black", black.accuracy)}
        </section>
        <table className="report">
            <thead className="hidden"><tr><th>White</th><th>Measure</th><th>Black</th></tr></thead>
            <tbody>
                {ratings.map(({ id, label }) => <tr key={id}>
                    <td>{cell(white.counts, "white", id, label)}</td>
                    <th><Badge id={id} size={26} /> {label}</th>
                    <td>{cell(black.counts, "black", id, label)}</td>
                </tr>)}
                <tr className="group"><td /><th>Accuracy by phase</th><td /></tr>
                {white.phases.map((phase, index) => <tr key={phase.name}>
                    <td>{percent(phase.accuracy)}</td><th>{phase.name}</th>
                    <td>{percent(black.phases[index].accuracy)}</td></tr>)}
                {estimates.some(Boolean) && <tr className="group">
                    <td>{estimates[0] ?? "–"}</td><th>Played like (rough)</th><td>{estimates[1] ?? "–"}</td></tr>}
            </tbody>
        </table>
        <p className="muted">Checked with Stockfish 17 at depth {review.depth}. Accuracy is calculated differently
            from Chess.com, so the numbers won't match exactly. "Played like" is only a rough guess from one game.</p>
    </>;
}
