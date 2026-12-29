import { Chess, type PieceSymbol } from "chess.js";
import { Classification as C } from "@/constants/Classification";
import type Evaluation from "@/types/game/position/Evaluation";
import { PieceColour } from "@/constants/PieceColour";
import { getExpectedPoints, getExpectedPointsLoss } from "@/lib/reporter/expectedPoints";
import type { Position, Side } from "./game";

export const ratings: { id: C; label: string; glyph: string; colour: string }[] = [
    { id: C.BRILLIANT, label: "Brilliant", glyph: "!!", colour: "#1fa594" },
    { id: C.CRITICAL, label: "Great", glyph: "!", colour: "#5486bd" },
    { id: C.BEST, label: "Best", glyph: "★", colour: "#5f9e33" },
    { id: C.EXCELLENT, label: "Excellent", glyph: "✓✓", colour: "#6f9f3f" },
    { id: C.OKAY, label: "Good", glyph: "✓", colour: "#7d9a68" },
    { id: C.THEORY, label: "Book", glyph: "B", colour: "#b08430" },
    { id: C.FORCED, label: "Forced", glyph: "→", colour: "#87817a" },
    { id: C.INACCURACY, label: "Inaccuracy", glyph: "?!", colour: "#d6a419" },
    { id: C.MISTAKE, label: "Mistake", glyph: "?", colour: "#df7d2c" },
    { id: C.BLUNDER, label: "Blunder", glyph: "??", colour: "#d3402f" }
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

export type Problem = "allowsMate" | "missesMate" | "losesMaterial" | "missesMaterial" | "position";

/** The main reason that a move was weak, as far as the engine lines show it. */
export function diagnose(position: Position, previous: Position): Problem | null {
    const side = position.side;
    const best = previous.lines[0];
    const reply = position.lines[0];
    if (!side || !best || !reply) return null;

    const sign = side == "white" ? 1 : -1;
    const mate = (evaluation: Evaluation) =>
        evaluation.type == "mate" ? evaluation.value * sign : 0;

    if (mate(reply.evaluation) < 0 && mate(best.evaluation) >= 0) return "allowsMate";
    if (mate(best.evaluation) > 0 && mate(reply.evaluation) <= 0) return "missesMate";
    if (reply.moves[0] && describeCapture(position.fen, reply.moves[0].uci)
        && lineSwing(position.fen, reply.moves, side) <= -1) return "losesMaterial";
    if (best.moves[0]?.uci != position.uci
        && lineSwing(previous.fen, best.moves, side) >= 1) return "missesMaterial";
    return "position";
}

/** What a move does on the board, without judging it. */
export function describeMove(fen: string, uci: string): string {
    const board = new Chess(fen);
    const move = board.move(uci);
    const piece = names[move.piece];
    const parts: string[] = [];

    if (move.isKingsideCastle() || move.isQueensideCastle()) {
        parts.push("castles, which makes the king safer and brings a rook into play");
    } else if (move.captured) {
        parts.push(`takes the ${names[move.captured]} on ${move.to}`);
    } else if ((move.piece == "n" || move.piece == "b") && /[18]/.test(move.from[1])) {
        parts.push(`brings the ${piece} into play on ${move.to}`);
    } else if (move.piece == "p" && /^[de][45]$/.test(move.to)) {
        parts.push("takes space in the centre");
    } else {
        parts.push(`moves the ${piece} to ${move.to}`);
    }
    if (move.promotion) parts.push(`promotes to a ${names[move.promotion]}`);
    if (board.isCheckmate()) {
        parts.push("gives checkmate");
    } else if (board.isCheck()) {
        parts.push("gives check");
    } else {
        // Undefended or more valuable pieces that the moved piece now attacks
        const target = board.board().flat().filter(square =>
            square && square.color != move.color && square.type != "p" && square.type != "k"
            && board.attackers(square.square, move.color).includes(move.to)
            && (values[square.type] > values[move.piece]
                || !board.attackers(square.square, square.color).length)
        ).sort((a, b) => values[b!.type] - values[a!.type])[0];
        if (target) parts.push(`attacks the ${names[target.type]} on ${target.square}`);
    }
    return parts.join(" and ");
}

const sentence = (text: string) => text[0].toUpperCase() + text.slice(1) + ".";

/** One or two short sentences for the coach card. */
export function explain(position: Position, previous: Position): string[] {
    const { side, classification, san, uci } = position;
    if (!side || !san || !uci) return [];

    const best = previous.lines[0];
    const reply = position.lines[0];
    const bestSan = best?.moves[0]?.san;
    const player = side == "white" ? "White" : "Black";

    if (san.includes("#")) return ["Checkmate. The game is over."];
    if (classification == C.THEORY) {
        return [position.opening ? `${position.opening}.` : "A known opening move."];
    }
    if (classification == C.FORCED) return ["This was the only legal move."];
    if (!best || !reply) return [sentence(describeMove(previous.fen, uci))];

    const answer = reply.moves[0]?.san;
    const target = reply.moves[0] && describeCapture(position.fen, reply.moves[0].uci);

    if (isError(classification)) {
        switch (diagnose(position, previous)) {
            case "allowsMate":
                return [`This allows a forced mate in ${Math.abs(reply.evaluation.value)}, starting with ${answer}.`];
            case "missesMate":
                return [`${player} had a forced mate in ${Math.abs(best.evaluation.value)}, starting with ${bestSan}.`];
            case "losesMaterial":
                return [`This lets the opponent play ${answer}, taking a ${target} and winning material.`];
            case "missesMaterial":
                return [`This misses ${bestSan}, which wins material.`];
            default:
                return [answer
                    ? `The strongest reply is ${answer}, and the position gets harder to play.`
                    : "The position gets harder to play."];
        }
    }
    const idea = sentence(`${player} ${describeMove(previous.fen, uci)}`);
    if (classification == C.BRILLIANT) return [idea, "It offers material and still keeps the best result."];
    if (classification == C.CRITICAL) return [idea, "Every other move was clearly worse."];
    return [idea];
}

/** The longer explanation, step by step, built from the engine lines. */
export function explainMore(position: Position, previous: Position): { title: string; text: string }[] {
    const { side, uci, san } = position;
    const best = previous.lines[0];
    const second = previous.lines[1];
    const reply = position.lines[0];
    if (!side || !uci || !san) return [];

    const player = side == "white" ? "White" : "Black";
    const line = (moves: { san: string }[]) => moves.slice(0, 6).map(move => move.san).join(" ");
    const steps = [{ title: "The idea", text: `${san} ${describeMove(previous.fen, uci)}.` }];

    if (best?.moves[0] && best.moves[0].uci != uci) {
        steps.push({
            title: `Best move: ${best.moves[0].san}`,
            text: `${sentence(`It ${describeMove(previous.fen, best.moves[0].uci)}`)} Play could go ${line(best.moves)}.`
        });
    }
    if (second?.moves[0] && second.moves[0].uci != uci) {
        steps.push({
            title: `Second best: ${second.moves[0].san}`,
            text: `${sentence(`It ${describeMove(previous.fen, second.moves[0].uci)}`)} The engine scores it ${formatEvaluation(second.evaluation)}.`
        });
    }
    if (reply?.moves[0]) {
        steps.push({
            title: `Expected reply: ${reply.moves[0].san}`,
            text: `Play could go ${line(reply.moves)}.`
        });
    }
    if (best && reply) {
        const chance = (evaluation: Evaluation, fen: string) => {
            const white = whiteChances(evaluation, fen);
            return Math.round((side == "white" ? white : 1 - white) * 100);
        };
        steps.push({
            title: "Winning chances",
            text: `${player} had ${chance(best.evaluation, previous.fen)}% before this move and ${chance(reply.evaluation, position.fen)}% after it.`
        });
    }
    return steps;
}

const pawns = (evaluation: Evaluation, fen: string) => evaluation.type == "mate"
    ? whiteChances(evaluation, fen) ? 1000 : -1000
    : Math.max(-1000, Math.min(1000, evaluation.value));

/**
 * A rough rating for one game, from the average centipawn loss per move.
 * One game says little about a player, so show it as an estimate only.
 */
export function estimateRating(positions: Position[], side: Side) {
    const losses = positions.flatMap((position, index) => {
        const before = positions[index - 1]?.lines[0]?.evaluation;
        const after = position.lines[0]?.evaluation;
        if (position.side != side || !before || !after) return [];
        const drop = pawns(before, positions[index - 1].fen) - pawns(after, position.fen);
        return Math.max(0, side == "white" ? drop : -drop);
    });
    if (losses.length < 10) return undefined;
    return Math.round(3100 * Math.exp(-0.01 * average(losses)!) / 50) * 50;
}

/** A few sentences about how the game went, for `side`. */
export function summariseGame(positions: Position[], side: Side, result: string): string {
    const text: string[] = [];
    const won = result == side;
    const number = (index: number) =>
        `${positions[index - 1].fen.split(" ")[5]}${positions[index].side == "white" ? "." : "..."} ${positions[index].san}`;
    const own = positions.map((position, index) => ({ position, index }))
        .filter(entry => entry.position.side == side);

    const brilliant = own.filter(entry => entry.position.classification == C.BRILLIANT);
    if (brilliant.length) {
        text.push(brilliant.length == 1
            ? `You found a brilliant move: ${number(brilliant[0].index)}.`
            : `You found ${brilliant.length} brilliant moves, the first was ${number(brilliant[0].index)}.`);
    }

    const chance = positions.map(position => {
        const evaluation = position.lines[0]?.evaluation;
        const white = evaluation ? whiteChances(evaluation, position.fen) : 0.5;
        return side == "white" ? white : 1 - white;
    });
    if (won || (result != "unknown" && result != "draw")) {
        // The last time the winner did not have a clear advantage
        const clear = (value: number) => won ? value >= 0.65 : value <= 0.35;
        const last = chance.findLastIndex(value => !clear(value));
        if (last == chance.length - 1) {
            text.push(won
                ? "The position wasn't winning at the end, but you got the point."
                : "The position wasn't lost at the end, so this one was closer than the result.");
        } else if (last >= 1) {
            text.push(won
                ? `You took control with ${number(last + 1)} and stayed ahead to the end.`
                : `The game turned with ${number(last + 1)}, and it was hard to come back.`);
        }
    } else if (result == "draw") {
        const best = Math.max(...chance);
        text.push(best > 0.8 ? "A draw, but you had a winning position at one point." : "A balanced game that ended in a draw.");
    }

    const blunders = own.filter(entry => entry.position.classification == C.BLUNDER).length;
    if (!blunders) text.push("You played without a single blunder.");
    else if (!won) text.push(`${blunders == 1 ? "One blunder" : `${blunders} blunders`} made the difference. Retry ${blunders == 1 ? "it" : "them"} below.`);
    return text.join(" ");
}
