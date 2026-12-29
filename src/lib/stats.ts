import type { GameInfo, Result, Side } from "./game";

export interface Tally { win: number; draw: number; loss: number }
export type Outcome = keyof Tally;

const emptyTally = (): Tally => ({ win: 0, draw: 0, loss: 0 });
export const total = (tally: Tally) => tally.win + tally.draw + tally.loss;
export const winRate = (tally: Tally) =>
    total(tally) ? Math.round(tally.win / total(tally) * 100) : 0;

/** The side that `username` played, or null if they are not in the game. */
export function playerSide(game: GameInfo, username: string): Side | null {
    const name = username.toLowerCase();
    if (!name) return null;
    if (game.white.name.toLowerCase() == name) return "white";
    if (game.black.name.toLowerCase() == name) return "black";
    return null;
}

export const outcomeFor = (result: Result, side: Side): Outcome | null =>
    result == "unknown" ? null : result == "draw" ? "draw" : result == side ? "win" : "loss";

export function gameDate(game: GameInfo) {
    if (!game.date) return null;
    const date = new Date(game.date.length == 10 ? `${game.date}T12:00` : game.date);
    return isNaN(+date) ? null : date;
}

export function monthKey(date: Date) {
    return `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export const dayKey = (date: Date) =>
    `${monthKey(date)}/${String(date.getDate()).padStart(2, "0")}`;

/** Remembers a value per game, since thousands of games are read again and again. */
function perGame(read: (game: GameInfo) => number) {
    const known = new WeakMap<GameInfo, number>();
    return (game: GameInfo) => {
        let value = known.get(game);
        if (value == undefined) known.set(game, value = read(game));
        return value;
    };
}

/** Number of full moves, read from the last move number in the text. */
export const moveCount = perGame(game => {
    const moves = game.pgn.replace(/\[[^\]]*\]|\{[^}]*\}/g, " ").match(/\b\d+(?=\.)/g);
    return moves ? Number(moves[moves.length - 1]) : 0;
});

/** Thinking time of both players, from the clock after each move. */
export const secondsPlayed = perGame(game => {
    const [base, increment = 0] = (game.timeControl || "").split("+").map(Number);
    if (!base || game.timeControl!.includes("/")) return 0;

    const clocks = [...game.pgn.matchAll(/\[%clk ([\d:.]+)\]/g)].map(match =>
        match[1].split(":").reduce((sum, part) => sum * 60 + Number(part), 0));
    return [0, 1].reduce((sum, player) => {
        const own = clocks.filter((_, index) => index % 2 == player);
        return own.length
            ? sum + Math.max(0, base + increment * own.length - own[own.length - 1])
            : sum;
    }, 0);
});

/** "Sicilian Defense Open Najdorf" and its relatives count as one opening. */
export function openingFamily(name?: string) {
    if (!name) return undefined;
    return name.match(/^.*?\b(?:Defen[sc]e|Game|Opening|Gambit|Attack|System)\b/)?.[0]
        || name.split(/[:,]/)[0];
}

export function computeStats(games: GameInfo[], username: string) {
    const played = games.flatMap(game => {
        const side = playerSide(game, username);
        const outcome = side && outcomeFor(game.result, side);
        const date = gameDate(game);
        return side && outcome && date ? [{ game, side, outcome, date }] : [];
    }).sort((a, b) => +a.date - +b.date);

    const all = emptyTally();
    const colours = { white: emptyTally(), black: emptyTally() };
    const months = Array.from({ length: 12 }, emptyTally);
    const weekdays = Array.from({ length: 7 }, emptyTally);
    const dayParts = Array.from({ length: 4 }, emptyTally);
    const openings = new Map<string, Tally>();
    const opponents = new Map<string, Tally>();
    const days = new Map<string, Tally>();
    const endings = { win: new Map<string, number>(), loss: new Map<string, number>() };
    const ratings = new Map<string, { date: Date; rating: number }[]>();

    let seconds = 0;
    let moves = 0;
    let streak = 0;
    let bestStreak = 0;
    let bestWin: { name: string; rating: number; game: GameInfo } | undefined;
    let quickestMate: { moves: number; game: GameInfo } | undefined;
    let longest: { moves: number; game: GameInfo } | undefined;

    const add = (map: Map<string, Tally>, key: string, outcome: Outcome) => {
        const tally = map.get(key) || emptyTally();
        tally[outcome]++;
        map.set(key, tally);
    };

    for (const { game, side, outcome, date } of played) {
        const opponent = side == "white" ? game.black : game.white;
        const length = moveCount(game);

        all[outcome]++;
        colours[side][outcome]++;
        months[date.getMonth()][outcome]++;
        weekdays[(date.getDay() + 6) % 7][outcome]++;
        dayParts[Math.floor(date.getHours() / 6)][outcome]++;
        add(days, dayKey(date), outcome);
        add(opponents, opponent.name, outcome);
        const family = openingFamily(game.opening);
        if (family) add(openings, family, outcome);

        if (outcome != "draw" && game.ending) {
            endings[outcome].set(game.ending, (endings[outcome].get(game.ending) || 0) + 1);
        }

        const rating = game[side].rating;
        if (rating && game.timeClass) {
            const series = ratings.get(game.timeClass) || [];
            series.push({ date, rating });
            ratings.set(game.timeClass, series);
        }

        seconds += secondsPlayed(game);
        moves += length;
        streak = outcome == "win" ? streak + 1 : 0;
        bestStreak = Math.max(bestStreak, streak);

        if (outcome == "win" && opponent.rating && opponent.rating > (bestWin?.rating || 0)) {
            bestWin = { name: opponent.name, rating: opponent.rating, game };
        }
        if (outcome == "win" && length && game.ending == "Checkmate"
            && length < (quickestMate?.moves || Infinity)
        ) quickestMate = { moves: length, game };
        if (length > (longest?.moves || 0)) longest = { moves: length, game };
    }

    const ranked = (map: Map<string, Tally>) =>
        [...map].map(([name, tally]) => ({ name, tally, games: total(tally) }))
            .sort((a, b) => b.games - a.games);
    const counted = (map: Map<string, number>) =>
        [...map].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);

    return {
        games: played.length,
        tally: all, colours, months, weekdays, dayParts,
        openings: ranked(openings),
        opponents: ranked(opponents),
        busiestDay: ranked(days)[0],
        activeDays: days.size,
        endings: { win: counted(endings.win), loss: counted(endings.loss) },
        ratings: [...ratings].map(([timeClass, series]) => ({
            timeClass, series,
            start: series[0].rating,
            end: series[series.length - 1].rating,
            peak: Math.max(...series.map(point => point.rating))
        })).sort((a, b) => b.series.length - a.series.length),
        seconds, moves, bestStreak, bestWin, quickestMate, longest
    };
}

export type Stats = ReturnType<typeof computeStats>;

export function yearsOf(games: GameInfo[]) {
    return [...new Set(games.flatMap(game => gameDate(game)?.getFullYear() ?? []))]
        .sort((a, b) => b - a);
}

const DAY = 86400000;

/** Days in a row with at least one game: the longest run and the one now. */
export function dayStreaks(games: GameInfo[], today = new Date()) {
    // Count days in UTC so that clock changes can't add or drop one
    const number = (date: Date) =>
        Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY);
    const days = [...new Set(games.flatMap(game => {
        const date = gameDate(game);
        return date ? number(date) : [];
    }))].sort((a, b) => a - b);

    let run = 0;
    let longest = 0;
    days.forEach((day, index) => {
        run = days[index - 1] == day - 1 ? run + 1 : 1;
        longest = Math.max(longest, run);
    });
    // Today's game may still come, so yesterday keeps the run alive
    return { longest, current: days.length && number(today) - days[days.length - 1] <= 1 ? run : 0 };
}

export interface Milestone { title: string; group: string; date: Date }

/** The first time each hundred was reached, and round numbers of games. */
export function milestones(games: GameInfo[], username: string): Milestone[] {
    const reached = new Map<string, number>();
    const found: Milestone[] = [];
    let count = 0;

    for (const game of [...games].sort((a, b) => (a.date || "").localeCompare(b.date || ""))) {
        const side = playerSide(game, username);
        const date = gameDate(game);
        if (!side || !date) continue;

        count++;
        if ([100, 250, 500].includes(count) || count % 1000 == 0) {
            found.push({ title: `${count} games`, group: "games", date });
        }
        const rating = game[side].rating;
        if (!rating || !game.timeClass) continue;
        const hundred = Math.floor(rating / 100) * 100;
        const before = reached.get(game.timeClass);
        // The first game only shows where the list starts
        if (before != undefined && hundred > before) {
            const name = game.timeClass[0].toUpperCase() + game.timeClass.slice(1);
            found.push({ title: `${name} ${hundred}`, group: game.timeClass, date });
        }
        reached.set(game.timeClass, Math.max(hundred, before ?? 0));
    }
    return found.reverse();
}
