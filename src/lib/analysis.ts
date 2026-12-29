import { Chess, type PieceSymbol } from "chess.js";
import { Classification as C } from "@/constants/Classification";
import type Evaluation from "@/types/game/position/Evaluation";
import { PieceColour } from "@/constants/PieceColour";
import { getExpectedPoints, getExpectedPointsLoss } from "@/lib/reporter/expectedPoints";
import type { Position, Side } from "./game";

export const ratings: { id: C; label: string; glyph: string; colour: string }[] = [
    { id: C.BRILLIANT, label: "Brilliant", glyph: "!!", colour: "#2bbfae" },
    { id: C.CRITICAL, label: "Great", glyph: "!", colour: "#6f9fd0" },
    { id: C.BEST, label: "Best", glyph: "★", colour: "#7fb14a" },
    { id: C.EXCELLENT, label: "Excellent", glyph: "✓", colour: "#93b95f" },
    { id: C.OKAY, label: "Good", glyph: "•", colour: "#a3b58c" },
    { id: C.THEORY, label: "Book", glyph: "B", colour: "#b8916c" },
    { id: C.FORCED, label: "Forced", glyph: "→", colour: "#9a958e" },
    { id: C.INACCURACY, label: "Inaccuracy", glyph: "?!", colour: "#ecc13e" },
    { id: C.MISTAKE, label: "Mistake", glyph: "?", colour: "#ee9145" },
    { id: C.BLUNDER, label: "Blunder", glyph: "??", colour: "#e2493b" }
];

export const ratingOf = (id?: C) => ratings.find(rating => rating.id == id);

export const isError = (id?: C) =>
    id == C.INACCURACY || id == C.MISTAKE || id == C.BLUNDER;

const colourOf = (side: Side) =>
    side == "white" ? PieceColour.WHITE : PieceColour.BLACK;
const otherSide = (side: Side): Side => side == "white" ? "black" : "white";
export const sideToMove = (fen: string): Side =>
    fen.split(" ")[1] == "w" ? "white" : "black";

/** White's winning chances from 0 to 1. `fen` settles finished games. */
export function whiteChances(evaluation: Evaluation, fen: string) {
    return getExpectedPoints(evaluation, {
        moveColour: colourOf(otherSide(sideToMove(fen)))
    });
}

export function formatEvaluation(evaluation: Evaluation) {
    if (evaluation.type == "mate") {
        if (evaluation.value == 0) return "#";
        return `${evaluation.value < 0 ? "−" : ""}M${Math.abs(evaluation.value)}`;
    }
    const pawns = Math.abs(evaluation.value / 100).toFixed(1);
    if (pawns == "0.0") return "0.0";
    return (evaluation.value < 0 ? "−" : "+") + pawns;
}

export const chanceLoss = (before: Evaluation, after: Evaluation, side: Side) =>
    getExpectedPointsLoss(before, after, colourOf(side));

const average = (values: number[]) => values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : undefined;

export type Phase = "Opening" | "Middlegame" | "Endgame";

/** Splits the game by how many pieces have left home or been traded. */
export function getPhases(positions: Position[]): Phase[] {
    let phase: Phase = "Opening";

    return positions.map(({ fen }) => {
        const rows = fen.split(" ")[0].split("/");
        const pieces = rows.join("").match(/[nbrq]/gi)?.length || 0;
        const home = (row: string, piece: RegExp) => row.match(piece)?.length || 0;

        if (pieces <= 6) {
            phase = "Endgame";
        } else if (
            phase == "Opening"
            && (pieces <= 10 || home(rows[0], /[a-z]/g) < 4 || home(rows[7], /[A-Z]/g) < 4)
        ) {
            phase = "Middlegame";
        }
        return phase;
    });
}

export function summarise(positions: Position[], side: Side) {
    const phases = getPhases(positions);
    const own = positions
        .map((position, index) => ({ ...position, phase: phases[index] }))
        .filter(position => position.side == side);
    const accuracy = (moves: Position[]) =>
        average(moves.flatMap(move => move.accuracy ?? []));

    return {
        accuracy: accuracy(own),
        counts: Object.fromEntries(ratings.map(({ id }) => [
            id, own.filter(move => move.classification == id).length
        ])) as Record<C, number>,
        phases: (["Opening", "Middlegame", "Endgame"] as Phase[]).map(name => ({
            name, accuracy: accuracy(own.filter(move => move.phase == name))
        }))
    };
}

const values: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const names: Record<PieceSymbol, string> = {
    p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king"
};

export function balance(fen: string, side: Side) {
    let total = 0;
    for (const char of fen.split(" ")[0]) {
        const value = values[char.toLowerCase() as PieceSymbol];
        if (value) total += (char == char.toUpperCase()) == (side == "white") ? value : -value;
    }
    return total;
}

/** Material that `side` gains or loses if the engine's line is played out. */
function lineSwing(fen: string, moves: { uci: string }[], side: Side) {
    const board = new Chess(fen);
    const start = balance(fen, side);
    let swing = 0;

    for (const { uci } of moves.slice(0, 7)) {
        const move = board.move(uci);
        // Only count when the exchange has settled
        if (!move.captured && !move.promotion) break;
        swing = balance(board.fen(), side) - start;
    }
    return swing;
}

function describeCapture(fen: string, uci: string) {
    const captured = new Chess(fen).move(uci).captured;
    return captured && names[captured];
}

/** Explains a move in words, using only what the engine lines show. */
export function explain(position: Position, previous: Position): string[] {
    const { side, classification, san } = position;
    if (!side || !san) return [];

    const best = previous.lines[0];
    const reply = position.lines[0];
    const bestSan = best?.moves[0]?.san;
    const sign = side == "white" ? 1 : -1;
    const text: string[] = [];

    if (san.includes("#")) return ["Checkmate. The game is over."];
    if (classification == C.THEORY) {
        return [`A known opening move${position.opening ? `: ${position.opening}` : ""}.`];
    }
    if (classification == C.FORCED) return ["This was the only legal move."];
    if (!best || !reply) return [];

    const before = best.evaluation;
    const after = reply.evaluation;
    const matesFor = (evaluation: Evaluation) =>
        evaluation.type == "mate" ? evaluation.value * sign : 0;

    if (isError(classification) || classification == C.OKAY) {
        const lost = lineSwing(position.fen, reply.moves, side);
        const missed = lineSwing(previous.fen, best.moves, side);
        const target = reply.moves[0] && describeCapture(position.fen, reply.moves[0].uci);

        if (matesFor(after) < 0 && matesFor(before) >= 0) {
            text.push(`This allows a forced mate in ${Math.abs(after.value)}, starting with ${reply.moves[0]?.san}.`);
        } else if (matesFor(before) > 0 && matesFor(after) <= 0) {
            const player = side == "white" ? "White" : "Black";
            text.push(`${player} had a forced mate in ${before.value * sign}, starting with ${bestSan}.`);
        } else if (lost <= -1 && target) {
            text.push(`This lets the opponent play ${reply.moves[0].san}, taking a ${target} and winning material.`);
        } else if (missed >= 1 && bestSan != san) {
            text.push(`This misses ${bestSan}, which wins material.`);
        } else if (isError(classification) && reply.moves[0]) {
            text.push(`The strongest reply is ${reply.moves[0].san}, which makes the position harder.`);
        } else {
            text.push("A playable move, but there was a more accurate one.");
        }
    } else if (classification == C.BRILLIANT) {
        text.push("A strong move that offers material and still keeps the best result.");
    } else if (classification == C.CRITICAL) {
        text.push("The key move here. Every alternative was clearly worse.");
    } else if (classification == C.BEST) {
        text.push(san == bestSan
            ? "This is the engine's first choice."
            : "As strong as the engine's first choice.");
    } else {
        text.push("Very close to the engine's first choice.");
    }

    if (bestSan && bestSan != san && classification != C.BEST) {
        text.push(`Best was ${bestSan}.`);
    }
    return text;
}
