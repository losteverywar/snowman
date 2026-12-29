import { useSyncExternalStore } from "react";
import { chapters, lessons } from "./lessons";
import type { Problem } from "./analysis";
import { dayKey } from "./stats";

export interface Puzzle {
    id: string;
    fen: string;
    /** The opponent's move comes first, then the learner's. */
    moves: string;
    rating: number;
    themes: string[];
}

/** Puzzle topics that can be practised, in teaching order. */
export const topics: Record<string, string> = {
    hangingPiece: "Free pieces", defensiveMove: "Defence", fork: "Forks", pin: "Pins", skewer: "Skewers",
    discoveredAttack: "Discovered attacks", deflection: "Luring a defender", capturingDefender: "Remove the defender",
    backRankMate: "Back rank mate", smotheredMate: "Smothered mate", mateIn1: "Mate in 1", mateIn2: "Mate in 2",
    kingsideAttack: "King attacks", trappedPiece: "Trapped pieces", advancedPawn: "Strong pawns", promotion: "Promotion",
    middlegame: "Middlegame", pawnEndgame: "Pawn endings", rookEndgame: "Rook endings", queenEndgame: "Queen endings",
    Italian_Game: "Italian Game", "Caro-Kann_Defense": "Caro-Kann", Queens_Gambit_Declined: "Queen's Gambit"
};

/** What to train for each weakness that the reviewed games show. */
const cures: Record<Problem, string[]> = {
    losesMaterial: ["hangingPiece", "defensiveMove", "fork"],
    missesMaterial: ["fork", "pin", "discoveredAttack", "hangingPiece"],
    allowsMate: ["defensiveMove", "backRankMate"],
    missesMate: ["mateIn1", "mateIn2", "backRankMate"],
    position: ["middlegame", "trappedPiece", "advancedPawn"]
};

export interface Learning {
    /** Finished lessons, with the best test result out of 3. */
    lessons: Record<string, number>;
    rating: number;
    tries: number;
    solved: number;
    /** Level at the end of each training day. */
    history: { date: string; rating: number }[];
    /** Puzzles solved per day. */
    days: Record<string, number>;
    /** Missed puzzles: how often repeated since, and the day of the next try. */
    missed: Record<string, { step: number; due: number }>;
    topics: Record<string, { right: number; wrong: number }>;
    seen: string[];
}

export const TEST = 3;
export const PASS = 2;
export const DAILY = 10;
const GAPS = [1, 3, 7, 16];
const SEEN = 800;

export const emptyLearning = (): Learning => ({
    lessons: {}, rating: 1200, tries: 0, solved: 0, history: [], days: {}, missed: {}, topics: {}, seen: []
});

const dayNumber = (date: Date) =>
    Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);

/** The state after one puzzle. `clean` means no wrong move, hint or answer. */
export function afterPuzzle(state: Learning, puzzle: Puzzle, topic: string, clean: boolean, now = new Date()): Learning {
    const expected = 1 / (1 + 10 ** ((puzzle.rating - state.rating) / 400));
    // Bigger steps at first, to find the right level quickly
    const size = state.tries < 20 ? 40 : 16;
    const rating = Math.max(400, Math.round(state.rating + size * ((clean ? 1 : 0) - expected)));

    const missed = { ...state.missed };
    const before = missed[puzzle.id];
    if (!clean) {
        missed[puzzle.id] = { step: 0, due: dayNumber(now) + GAPS[0] };
    } else if (before) {
        const step = before.step + 1;
        if (step >= GAPS.length) delete missed[puzzle.id];
        else missed[puzzle.id] = { step, due: dayNumber(now) + GAPS[step] };
    }

    const today = dayKey(now);
    const score = state.topics[topic] || { right: 0, wrong: 0 };
    return {
        ...state, rating, missed,
        tries: state.tries + 1,
        solved: state.solved + (clean ? 1 : 0),
        days: { ...state.days, [today]: (state.days[today] || 0) + 1 },
        history: [...state.history.filter(entry => entry.date != today), { date: today, rating }],
        topics: { ...state.topics, [topic]: clean ? { ...score, right: score.right + 1 } : { ...score, wrong: score.wrong + 1 } },
        seen: [...state.seen.filter(id => id != puzzle.id), puzzle.id].slice(-SEEN)
    };
}

/** One puzzle near each target rating, new ones first. */
export function pickPuzzles(all: Puzzle[], themes: string[], targets: number[], seen: string[], taken = new Set<string>()) {
    const old = new Map(seen.map((id, index) => [id, index]));
    const pool = all.filter(puzzle => puzzle.themes.some(theme => themes.includes(theme)));
    return targets.flatMap(target => {
        const cost = (puzzle: Puzzle) => Math.abs(puzzle.rating - target)
            // A puzzle seen long ago is a better repeat than a recent one
            + (old.has(puzzle.id) ? 5000 + old.get(puzzle.id)! : 0);
        const near = pool.filter(puzzle => !taken.has(puzzle.id)).sort((a, b) => cost(a) - cost(b)).slice(0, 6);
        const fresh = near.filter(puzzle => !old.has(puzzle.id));
        const choice = fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : near[0];
        if (!choice) return [];
        taken.add(choice.id);
        return [choice];
    });
}

export interface Item { puzzle: Puzzle; topic: string }

const topicOf = (puzzle: Puzzle, wanted: string[]) =>
    wanted.find(theme => puzzle.themes.includes(theme)) || puzzle.themes.find(theme => topics[theme]) || "middlegame";

export function topicItems(all: Puzzle[], state: Learning, themes: string[], offsets: number[]): Item[] {
    return pickPuzzles(all, themes, offsets.map(offset => state.rating + offset), state.seen)
        .map(puzzle => ({ puzzle, topic: topicOf(puzzle, themes) }));
}

/** Repeats of missed puzzles, then the player's weaknesses, then a mix. */
export function dailyItems(all: Puzzle[], state: Learning, weaknesses: Problem[], now = new Date()): Item[] {
    const today = dayNumber(now);
    const taken = new Set<string>();
    const due = all.filter(puzzle => state.missed[puzzle.id]?.due <= today)
        .sort((a, b) => state.missed[a.id].due - state.missed[b.id].due).slice(0, 3);
    due.forEach(puzzle => taken.add(puzzle.id));

    const wanted = [...new Set(weaknesses.slice(0, 2).flatMap(problem => cures[problem]))];
    const weakest = weakestTopic(state);
    if (weakest && !wanted.includes(weakest)) wanted.push(weakest);
    const personal = wanted.length
        ? pickPuzzles(all, wanted, [-150, -50, 0, 50].map(offset => state.rating + offset), state.seen, taken) : [];
    const rest = DAILY - due.length - personal.length;
    const mixed = pickPuzzles(all, Object.keys(topics),
        Array.from({ length: rest }, (_, index) => state.rating - 200 + index * 300 / Math.max(1, rest - 1)), state.seen, taken);

    return [
        ...due.map(puzzle => ({ puzzle, topic: topicOf(puzzle, []) })),
        ...[...personal.map(puzzle => ({ puzzle, topic: topicOf(puzzle, wanted) })),
        ...mixed.map(puzzle => ({ puzzle, topic: topicOf(puzzle, []) }))]
            .sort((a, b) => a.puzzle.rating - b.puzzle.rating)
    ];
}

export function weakestTopic(state: Learning) {
    return Object.entries(state.topics)
        .filter(([, score]) => score.right + score.wrong >= 4 && score.wrong > 0)
        .sort(([, a], [, b]) => a.right / (a.right + a.wrong) - b.right / (b.right + b.wrong))[0]?.[0];
}

/** Lessons open one after another, but every chapter can be started. */
export function isOpen(state: Learning, id: string) {
    const chapter = chapters.find(entry => entry.lessons.some(lesson => lesson.id == id))!;
    const index = chapter.lessons.findIndex(lesson => lesson.id == id);
    return index == 0 || chapter.lessons[index - 1].id in state.lessons || id in state.lessons;
}

export const nextLesson = (state: Learning) => lessons.find(lesson => !(lesson.id in state.lessons));

export function trainingStreak(state: Learning, now = new Date()) {
    const days = new Set(Object.keys(state.days).map(key => dayNumber(new Date(key))));
    let day = dayNumber(now);
    if (!days.has(day)) day--;
    let streak = 0;
    while (days.has(day--)) streak++;
    return streak;
}

// ---- Kept in the browser

const KEY = "snowman.learning";
let state = (() => {
    try {
        return { ...emptyLearning(), ...JSON.parse(localStorage.getItem(KEY) || "{}") } as Learning;
    } catch {
        return emptyLearning();
    }
})();
const listeners = new Set<() => void>();

export function updateLearning(change: (state: Learning) => Learning) {
    state = change(state);
    try {
        localStorage.setItem(KEY, JSON.stringify(state));
    } catch { /* kept for this visit only */ }
    listeners.forEach(listener => listener());
}
export const currentLearning = () => state;
export const useLearning = () => useSyncExternalStore(
    listener => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
    () => state
);

let collection: Promise<Puzzle[]> | undefined;

export function loadPuzzles() {
    collection ??= fetch("./puzzles.json").then(async response => {
        if (!response.ok) throw new Error();
        const { themes, puzzles } = await response.json() as {
            themes: string[]; puzzles: [string, string, string, number, number[]][];
        };
        return puzzles.map(([id, fen, moves, rating, list]) =>
            ({ id, fen, moves, rating, themes: list.map(index => themes[index]) }));
    }).catch(() => {
        collection = undefined;
        throw new Error("The puzzles couldn't be loaded. Check your connection and try again.");
    });
    return collection;
}
