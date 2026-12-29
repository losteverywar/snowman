import { describe, expect, it } from "vitest";
import { Classification } from "@/constants/Classification";
import { parseInfo, terminalLines } from "../src/engine/engine";
import { classifyPositions } from "../src/engine/review";
import { explain, formatEvaluation, whiteChances } from "../src/lib/analysis";
import { formatTimeControl, toGame } from "../src/lib/chesscom";
import { buildPositions, openingFromUrl, parseGame, parseGames, type GameInfo } from "../src/lib/game";
import { mergeGames } from "../src/lib/library";
import { computeStats, dayStreaks, milestones, moveCount, openingFamily } from "../src/lib/stats";
import { diagnose, estimateRating, explainMore } from "../src/lib/analysis";
import { samplePgn } from "../src/lib/sample";

const cp = (fen: string, score: number, pv: string) =>
    parseInfo(`info depth 14 seldepth 20 multipv 1 score cp ${score} nodes 1 pv ${pv}`, fen)!;

describe("games", () => {
    it("reads players, result and moves from a PGN", () => {
        const game = parseGame(samplePgn);
        expect(game.white.name).toBe("Paul Morphy");
        expect(game.result).toBe("white");
        expect(buildPositions(game.pgn)).toHaveLength(34);
    });

    it("rejects text that is not a game", () => {
        expect(() => parseGame("hello")).toThrow();
        expect(() => parseGame("")).toThrow();
    });

    it("reads a Chess.com file with several games, newest first", () => {
        const game = (white: string, day: string, extra = "") => `[Event "Live Chess"]
[White "${white}"]
[Black "Ben"]
[Result "1-0"]
${extra}[UTCDate "2026.12.${day}"]
[UTCTime "10:00:00"]
[TimeControl "180+2"]
[Termination "${white} won by resignation"]

1. e4 {[%clk 0:03:01]} 1... e5 {[%clk 0:03:00]} 2. Nf3 {[%clk 0:02:59]} 1-0
`;
        const games = parseGames([
            game("Anna", "01"), game("Cara", "05"), game("Dina", "07", '[Variant "Chess960"]\n')
        ].join("\n"));
        expect(games.map(entry => entry.white.name)).toEqual(["Cara", "Anna"]);
        expect(games[0]).toMatchObject({
            ending: "Resignation", timeClass: "blitz", date: "2026-12-05T10:00:00Z"
        });
        expect(buildPositions(games[0].pgn)).toHaveLength(4);
    });

    it("reads clocks", () => {
        const positions = buildPositions("1. e4 {[%clk 0:09:58.3]} 1... e5 {[%clk 1:00:01]} *");
        expect(positions[1].clock).toBeCloseTo(598.3);
        expect(positions[2].clock).toBe(3601);
    });

    it("converts a Chess.com game", () => {
        const game = toGame({
            uuid: "abc", url: "https://www.chess.com/game/live/1", pgn: "1. e4 *",
            time_class: "blitz", time_control: "180+2", end_time: 1700000000,
            white: { username: "A", rating: 1200, result: "timeout" },
            black: { username: "B", rating: 1210, result: "win" },
            eco: "https://www.chess.com/openings/Sicilian-Defense-2.Nf3-d6"
        });
        expect(game).toMatchObject({ result: "black", ending: "Time", opening: "Sicilian Defense" });
    });

    it("formats time controls and openings", () => {
        expect(formatTimeControl("600")).toBe("10 min");
        expect(formatTimeControl("180+2")).toBe("3+2");
        expect(formatTimeControl("1/86400")).toBe("1 day");
        expect(openingFromUrl("https://www.chess.com/openings/Italian-Game")).toBe("Italian Game");
    });
});

describe("evaluation", () => {
    it("reports scores from White's view", () => {
        const [start, afterE4] = buildPositions("1. e4 *");
        expect(cp(start.fen, 30, "e2e4").evaluation.value).toBe(30);
        expect(cp(afterE4.fen, 30, "e7e5").evaluation.value).toBe(-30);
    });

    it("scores checkmate for the player who gave it", () => {
        const mate = buildPositions("1. f3 e5 2. g4 Qh4# *").at(-1)!;
        const [line] = terminalLines(mate.fen)!;
        expect(whiteChances(line.evaluation, mate.fen)).toBe(0);
        expect(formatEvaluation(line.evaluation)).toBe("#");
    });

    it("rates and explains a hung queen as a blunder", () => {
        const positions = buildPositions("1. e4 e5 2. Qh5 Nc6 3. Qxh7 Rxh7 *");
        const lines = [
            [30, "e2e4"], [-30, "e7e5"], [30, "g1f3"], [0, "b8c6"],
            [20, "f1c4"], [900, "h8h7"], [-900, "b1c3"]
        ] as const;
        positions.forEach((position, index) => {
            position.lines = [cp(position.fen, lines[index][0], lines[index][1])];
        });
        const rated = classifyPositions(positions);
        expect(rated[5].classification).toBe(Classification.BLUNDER);
        expect(explain(rated[5], rated[4])[0]).toContain("Rxh7, taking a queen");
        expect(rated[5].accuracy).toBeLessThan(20);
    });
});

describe("statistics", () => {
    const game = (id: string, date: string, rating: number, won: boolean): GameInfo => ({
        id, date: `${date}T12:00:00`, url: `https://www.chess.com/game/live/${id}`,
        pgn: "1. e4 {[%clk 0:02:50]} 1... e5 {[%clk 0:02:40]} 2. Nf3 {[%clk 0:02:30]} 1-0",
        white: { name: "Anna", rating }, black: { name: "Ben", rating: 1200 },
        result: won ? "white" : "black", timeClass: "blitz", timeControl: "180",
        opening: "Sicilian Defense Open Najdorf"
    });
    const games = [
        game("4", "2026-03-05", 1105, true), game("3", "2026-03-02", 1090, true),
        game("2", "2026-03-01", 980, false), game("1", "2026-02-28", 990, true)
    ];

    it("counts results, openings, ratings and time", () => {
        const stats = computeStats(games, "anna");
        expect(stats.tally).toEqual({ win: 3, draw: 0, loss: 1 });
        expect(stats.openings[0]).toMatchObject({ name: "Sicilian Defense", games: 4 });
        expect(stats.ratings[0]).toMatchObject({ start: 990, end: 1105, peak: 1105 });
        expect(stats.bestStreak).toBe(2);
        expect(stats.seconds).toBe(4 * 50);
        expect(computeStats(games, "someone").games).toBe(0);
    });

    it("finds streaks across months and rating milestones", () => {
        expect(dayStreaks(games, new Date("2026-03-06T10:00"))).toEqual({ longest: 3, current: 1 });
        expect(dayStreaks(games, new Date("2026-03-09T10:00")).current).toBe(0);
        expect(milestones(games, "Anna").map(entry => entry.title)).toEqual(["Blitz 1100", "Blitz 1000"]);
    });

    it("reads move counts and opening families", () => {
        expect(moveCount(games[0])).toBe(2);
        expect(openingFamily("Queens Pawn Opening Zukertort")).toBe("Queens Pawn Opening");
        expect(openingFamily("Caro-Kann Defense: Advance")).toBe("Caro-Kann Defense");
    });

    it("adds only games that are new", () => {
        const { fresh, all } = mergeGames(games.slice(1), [{ ...games[1], id: "other" }, games[0]]);
        expect(fresh.map(entry => entry.id)).toEqual(["4"]);
        expect(all[0].id).toBe("4");
        expect(all).toHaveLength(4);
    });
});

describe("coaching", () => {
    it("names the reason for a weak move", () => {
        const positions = buildPositions("1. f3 e5 2. g4 *");
        positions[2].lines = [cp(positions[2].fen, 0, "e2e4")];
        positions[3].lines = [parseInfo("info depth 14 seldepth 2 multipv 1 score mate 1 nodes 1 pv d8h4", positions[3].fen)!];
        expect(diagnose(positions[3], positions[2])).toBe("allowsMate");
        expect(explainMore(positions[3], positions[2])[0].text).toBe("g4 moves the pawn to g4.");
    });

    it("gives no rating estimate for a very short game", () => {
        expect(estimateRating(buildPositions("1. e4 e5 *"), "white")).toBeUndefined();
    });
});
