import { useSyncExternalStore } from "react";
import type { GameInfo, Review } from "./game";

export interface Settings {
    username: string;
    depth: number;
    sound: boolean;
    board: keyof typeof boards;
    /** Piece animation in milliseconds; 0 turns it off. */
    speed: number;
    bestArrow: boolean;
    secondArrow: boolean;
    /** Suggest an alternative to the last move, or what to play next. */
    arrowsFor: "last" | "next";
    evalBar: boolean;
    coordinates: boolean;
}

export const boards = {
    walnut: { label: "Walnut", light: "#e8d5b7", dark: "#a87850" },
    slate: { label: "Slate", light: "#d9dde0", dark: "#74818d" },
    forest: { label: "Forest", light: "#e6e6cf", dark: "#6d8a57" },
    ocean: { label: "Ocean", light: "#dbe6ea", dark: "#4f7f95" }
};

const KEY = "snowman.settings";
const defaults: Settings = {
    username: "", depth: 14, sound: true, board: "walnut", speed: 280,
    bestArrow: true, secondArrow: true, arrowsFor: "last", evalBar: true, coordinates: true
};

function read(): Settings {
    try {
        const { arrows, ...stored } = JSON.parse(localStorage.getItem(KEY) || "{}");
        // `arrows` was the only arrow setting in the first version
        const old = arrows === false ? { bestArrow: false, secondArrow: false } : {};
        const saved = { ...defaults, ...old, ...stored };
        return saved.board in boards ? saved : { ...saved, board: defaults.board };
    } catch {
        return defaults;
    }
}

let settings = read();
const listeners = new Set<() => void>();

export function updateSettings(change: Partial<Settings>) {
    settings = { ...settings, ...change };
    try {
        localStorage.setItem(KEY, JSON.stringify(settings));
    } catch { /* private browsing: keep for this visit only */ }
    listeners.forEach(listener => listener());
}

export const useSettings = () => useSyncExternalStore(
    listener => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
    () => settings
);

// Games and finished reviews are kept in the browser's IndexedDB
let database: Promise<IDBDatabase> | undefined;

function open() {
    return database ??= new Promise((resolve, reject) => {
        const request = indexedDB.open("snowman", 2);
        request.onupgradeneeded = () => {
            const stores = request.result.objectStoreNames;
            if (!stores.contains("reviews")) {
                request.result.createObjectStore("reviews", { keyPath: "game.id" });
            }
            if (!stores.contains("games")) {
                request.result.createObjectStore("games", { keyPath: "id" });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function run<T>(
    name: "reviews" | "games",
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | undefined> {
    try {
        const db = await open();
        return await new Promise((resolve, reject) => {
            const request = action(db.transaction(name, mode).objectStore(name));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    } catch {
        return undefined;
    }
}

export const saveReview = (review: Review) => run("reviews", "readwrite", store => store.put(review));
export const loadReview = (id: string) =>
    run<Review>("reviews", "readonly", store => store.get(id));
export const loadReviews = async () =>
    await run<Review[]>("reviews", "readonly", store => store.getAll()) || [];
export const removeReview = (id: string) => run("reviews", "readwrite", store => store.delete(id));

const SOLVED = "snowman.solved";

export function loadSolved(): string[] {
    try {
        return JSON.parse(localStorage.getItem(SOLVED) || "[]");
    } catch {
        return [];
    }
}

export function saveSolved(keys: string[]) {
    try {
        localStorage.setItem(SOLVED, JSON.stringify(keys));
    } catch { /* kept for this visit only */ }
}

export const saveGames = (games: GameInfo[]) => run("games", "readwrite", store => {
    games.slice(1).forEach(game => store.put(game));
    return store.put(games[0]);
});
export const loadGames = async () =>
    (await run<GameInfo[]>("games", "readonly", store => store.getAll()) || [])
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
export const clearGames = () => run("games", "readwrite", store => store.clear());
