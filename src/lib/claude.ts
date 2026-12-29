import { useEffect, useState } from "react";
import { formatEvaluation, ratingOf } from "./analysis";
import { coachReport } from "./coach";
import type { GameInfo, Position } from "./game";

type Sample = (
    input: string,
    options?: { onText?: (update: { text: string }) => void; signal?: AbortSignal }
) => Promise<{ text: string; truncated: boolean }>;

declare global {
    interface Window { claude?: { use(name: "sample"): Promise<Sample | null> } }
}

/** Claude is only available when the app runs as a Claude artifact. */
export function useClaude() {
    const [sample, setSample] = useState<Sample | null>(null);
    useEffect(() => {
        let current = true;
        window.claude?.use("sample")
            .then(found => { if (current && found) setSample(() => found); })
            .catch(() => {});
        return () => { current = false; };
    }, []);
    return sample;
}

export function claudeError(error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code == "not_granted") return "Claude wasn't allowed to answer. You can allow it and tap again.";
    if (code == "rate_limited") return "You've reached Claude's limit for now. Try again later.";
    return "Claude couldn't answer this time. Try again.";
}

const style = "Write plain, simple English for a club player. No markdown, no lists, no headings.";

export function movePrompt(position: Position, previous: Position, game: GameInfo) {
    const san = (moves: { san: string }[] = []) => moves.map(move => move.san).join(" ");
    const lines = previous.lines.map((line, index) =>
        `${index + 1}. ${san(line.moves)} (${formatEvaluation(line.evaluation)})`).join("\n");
    const reply = position.lines[0];

    return `You are a friendly, precise chess coach. Explain one move from a finished game.
${style} Use at most 80 words. First say why the move was good or bad, then what to look for next time.
Rely only on the engine lines below. Do not invent other variations.

Position before the move (FEN): ${previous.fen}
Move played by ${position.side}: ${position.san}
Engine rating of the move: ${ratingOf(position.classification)?.label ?? "unknown"}
Best lines before the move (scores from White's view):
${lines}
Best play after the move: ${san(reply?.moves)} (${reply ? formatEvaluation(reply.evaluation) : "unknown"})
Opening: ${position.opening || game.opening || "unknown"}`;
}

export function planPrompt(report: NonNullable<ReturnType<typeof coachReport>>) {
    return `You are a friendly, precise chess coach. Write a one-week training plan of about 15 minutes a day.
${style} Use at most 130 words, in short sentences. Base it only on this data from the player's reviewed games,
and mention if the number of games is too small to be sure.

${JSON.stringify({
    games: report.games,
    wins: report.wins,
    averageAccuracy: report.accuracy?.toFixed(1),
    errorsPerGame: report.errorsPerGame.toFixed(1),
    errorsInTimeTrouble: `${report.timeTrouble} of ${report.errors}`,
    accuracyByPhase: report.phases.map(phase => [phase.name, phase.accuracy?.toFixed(1) ?? "no data"]),
    weaknesses: report.weaknesses.map(entry =>
        `${entry.label}: ${entry.count} times, ${Math.round(entry.share * 100)}% of lost winning chances`)
})}`;
}
