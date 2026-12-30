import { useCallback, useEffect, useState } from "react";
import { loadMonth, loadProfile, loadSavedProfile, type Profile } from "./chesscom";
import type { GameInfo, Review } from "./game";
import { gameDate, monthKey } from "./stats";
import { clearGames, loadGames, loadReviews, saveGames, updateSettings, useSettings } from "./store";

/** Claude artifacts don't let a page contact Chess.com. */
export const OFFLINE = import.meta.env.VITE_OFFLINE == "1";

export const message = (error: unknown) =>
    error instanceof Error ? error.message : String(error);

const byDate = (a: GameInfo, b: GameInfo) => (b.date || "").localeCompare(a.date || "");

/** Adds games, keeping the stored copy (and its id) of a game already there. */
export function mergeGames(stored: GameInfo[], added: GameInfo[]) {
    const key = (game: GameInfo) => game.url || game.id;
    const known = new Set(stored.map(key));
    const fresh = added.filter(game => !known.has(key(game)) && known.add(key(game)));
    return { fresh, all: [...stored, ...fresh].sort(byDate) };
}

/** Everything the pages share: the player, their games and their reviews. */
export function useLibrary() {
    const { username } = useSettings();
    const [games, setGames] = useState<GameInfo[]>([]);
    const [reviews, setReviews] = useState<Review[]>([]);
    const [ready, setReady] = useState(false);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [error, setError] = useState("");
    const [sync, setSync] = useState<{ done: number; total: number } | null>(null);

    const refreshReviews = useCallback(async () => {
        const stored = await loadReviews();
        setReviews(stored.filter(review => review.reviewedAt)
            .sort((a, b) => b.reviewedAt!.localeCompare(a.reviewedAt!)));
    }, []);

    useEffect(() => {
        Promise.all([loadGames().then(setGames), refreshReviews()])
            .finally(() => setReady(true));
    }, [refreshReviews]);

    const addGames = useCallback(async (added: GameInfo[]) => {
        const { fresh, all } = mergeGames(await loadGames(), added);
        if (fresh.length) await saveGames(fresh);
        setGames(current => mergeGames(current, all).all);
        return fresh.length;
    }, []);

    const removeAll = useCallback(async () => {
        await clearGames();
        setGames([]);
    }, []);

    /** Loads the newest month, or every month that is not complete yet. */
    const syncGames = useCallback(async (everything: boolean) => {
        setError("");
        setSync({ done: 0, total: 1 });
        try {
            const loaded = await loadProfile(username);
            setProfile(loaded);
            const stored = new Set((await loadGames()).flatMap(game => {
                const date = gameDate(game);
                return date ? monthKey(date) : [];
            }));
            // The newest stored month may have gained games since
            const newest = [...stored].sort().pop() || "";
            const months = everything
                ? loaded.months.filter(month => !stored.has(month) || month >= newest)
                : loaded.months.slice(0, 1);

            for (const [index, month] of months.entries()) {
                setSync({ done: index, total: months.length });
                await addGames(await loadMonth(loaded.username, month));
            }
        } catch (reason) {
            setError(message(reason));
        } finally {
            setSync(null);
        }
    }, [username, addGames]);

    useEffect(() => {
        setProfile(null);
        setError("");
        if (!OFFLINE) {
            if (username) syncGames(false);
            return;
        }
        let current = true;
        loadSavedProfile().then(saved => {
            if (!current || !saved) return;
            if (!username) updateSettings({ username: saved.username });
            else if (saved.username.toLowerCase() == username.toLowerCase()) setProfile(saved);
        });
        return () => { current = false; };
    }, [username, syncGames]);

    return {
        username, games, reviews, ready, profile, error, sync,
        addGames, removeAll, syncGames, refreshReviews
    };
}

export type Library = ReturnType<typeof useLibrary>;
