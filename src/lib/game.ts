import { Chess, DEFAULT_POSITION } from "chess.js";
import type { EngineLine } from "@/types/game/position/EngineLine";
import type { Classification } from "@/constants/Classification";

export type Side = "white" | "black";
export type Result = Side | "draw" | "unknown";

export interface Player {
    name: string;
    rating?: number;
}

export interface GameInfo {
    id: string;
    pgn: string;
    white: Player;
    black: Player;
    result: Result;
    ending?: string;
    timeClass?: string;
    timeControl?: string;
    date?: string;
    url?: string;
    opening?: string;
}

export interface Position {
    fen: string;
    san?: string;
    uci?: string;
    side?: Side;
    clock?: number;
    lines: EngineLine[];
    classification?: Classification;
    accuracy?: number;
    opening?: string;
    /** Claude's explanation of the move, if the user asked for one. */
    note?: string;
}

/** positions[0] is the starting position; positions[n] is after ply n. */
export interface Review {
    game: GameInfo;
    positions: Position[];
    depth?: number;
    reviewedAt?: string;
}

function hash(text: string) {
    let value = 5381;
    for (let i = 0; i < text.length; i++) {
        value = (value * 33) ^ text.charCodeAt(i);
    }
    return (value >>> 0).toString(36);
}

export function openingFromUrl(url?: string) {
    const slug = url?.split("/openings/")[1];
    if (!slug) return undefined;
    return decodeURIComponent(slug)
        .replace(/-?\d+\.+.*$/, "")
        .replace(/-/g, " ")
        .trim() || undefined;
}

export function parseGame(pgn: string): GameInfo {
    const board = new Chess();
    try {
        board.loadPgn(pgn.trim());
    } catch {
        throw new Error("This doesn't look like a valid PGN. Copy the whole game text and try again.");
    }
    if (board.history().length == 0) {
        throw new Error("There are no moves in this PGN.");
    }
    return fromHeaders(board.getHeaders(), pgn);
}

/** Reads a file of one or more games. Moves are checked when a game is opened. */
export function parseGames(text: string): GameInfo[] {
    const parts = text.replace(/\r/g, "").trim().split(/\n\s*\n(?=\[)/);
    if (parts.length == 1) return [parseGame(text)];

    return parts.flatMap(pgn => {
        const headers = Object.fromEntries(
            [...pgn.matchAll(/^\[(\w+) "(.*)"\]$/gm)].map(match => [match[1], match[2]])
        );
        const variant = headers.Variant && !/^(standard|from position)$/i.test(headers.Variant);
        return variant || !/^1\./m.test(pgn) ? [] : fromHeaders(headers, pgn);
    }).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

function timeClass(control?: string) {
    if (!control) return undefined;
    if (control.startsWith("1/")) return "daily";
    const [base, increment = 0] = control.split("+").map(Number);
    const total = base + increment * 40;
    if (!(total > 0)) return undefined;
    return total < 180 ? "bullet" : total < 600 ? "blitz" : "rapid";
}

/** "Anna won by resignation" becomes "Resignation". */
function shortEnding(text?: string) {
    const ending = text?.match(/(?:won|drawn) (?:by|on) (.+?)\.?$/)?.[1];
    return ending ? ending[0].toUpperCase() + ending.slice(1) : undefined;
}

function fromHeaders(headers: Record<string, string>, pgn: string): GameInfo {
    const value = (name: string) => {
        const text = headers[name];
        return text && !/^[?.]+$/.test(text) ? text : undefined;
    };
    const results: Record<string, Result> = {
        "1-0": "white", "0-1": "black", "1/2-1/2": "draw"
    };

    return {
        id: hash(pgn.trim()),
        pgn: pgn.trim(),
        white: {
            name: value("White") || "White",
            rating: Number(value("WhiteElo")) || undefined
        },
        black: {
            name: value("Black") || "Black",
            rating: Number(value("BlackElo")) || undefined
        },
        result: results[headers.Result || ""] || "unknown",
        ending: shortEnding(value("Termination")),
        timeClass: timeClass(value("TimeControl")),
        timeControl: value("TimeControl"),
        date: value("UTCDate") && value("UTCTime")
            ? `${value("UTCDate")!.replace(/\./g, "-")}T${value("UTCTime")}Z`
            : (value("UTCDate") || value("Date"))?.replace(/\./g, "-"),
        url: value("Link"),
        opening: value("Opening") || openingFromUrl(value("ECOUrl"))
    };
}

function parseClock(comment?: string) {
    const parts = comment?.match(/\[%clk ([\d:.]+)\]/)?.[1].split(":").map(Number);
    return parts?.reduce((total, part) => total * 60 + part, 0);
}

export function buildPositions(pgn: string): Position[] {
    const board = new Chess();
    board.loadPgn(pgn);

    const comments = new Map(
        board.getComments().map(entry => [entry.fen, entry.comment])
    );
    const moves = board.history({ verbose: true });

    return [
        { fen: moves[0]?.before || DEFAULT_POSITION, lines: [] },
        ...moves.map((move): Position => ({
            fen: move.after,
            san: move.san,
            uci: move.lan,
            side: move.color == "w" ? "white" : "black",
            clock: parseClock(comments.get(move.after)),
            lines: []
        }))
    ];
}

export function moveNumber(position: Position, previous: Position) {
    const number = previous.fen.split(" ")[5];
    return `${number}${position.side == "white" ? "." : "…"}`;
}

export function formatClock(seconds?: number) {
    if (seconds == undefined) return null;
    const whole = Math.floor(seconds);
    const hours = Math.floor(whole / 3600);
    const minutes = Math.floor(whole / 60) % 60;
    const rest = String(whole % 60).padStart(2, "0");
    return hours
        ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}`
        : `${minutes}:${rest}`;
}
