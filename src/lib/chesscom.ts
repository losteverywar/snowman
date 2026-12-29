import { openingFromUrl, type GameInfo, type Result } from "./game";

const API = "https://api.chess.com/pub/player/";

export interface Profile {
    username: string;
    name?: string;
    title?: string;
    avatar?: string;
    url?: string;
    joined?: string;
    followers?: number;
    /** Two-letter country code. */
    country?: string;
    league?: string;
    puzzles?: number;
    /** Set when this is a saved copy and not live data. */
    savedAt?: string;
    ratings: {
        id: string;
        label: string;
        rating: number;
        best?: number;
        win: number;
        loss: number;
        draw: number;
    }[];
    /** Months with games, newest first, as "YYYY/MM". */
    months: string[];
}

async function get(path: string): Promise<any> {
    let response: Response;
    try {
        response = await fetch(API + path);
    } catch {
        throw new Error("Couldn't reach Chess.com. Check your connection and try again.");
    }
    if (response.status == 404) {
        throw new Error("Chess.com has no player with that username.");
    }
    if (response.status == 429) {
        throw new Error("Chess.com is limiting requests. Wait a minute and try again.");
    }
    if (!response.ok) {
        throw new Error(`Chess.com returned an error (${response.status}). Try again later.`);
    }
    return response.json();
}

const player = (username: string) =>
    encodeURIComponent(username.trim().toLowerCase());

export async function loadProfile(username: string): Promise<Profile> {
    const id = player(username);
    const [profile, stats, archives] = await Promise.all([
        get(id), get(`${id}/stats`), get(`${id}/games/archives`)
    ]);

    return toProfile(profile, stats, archives.archives);
}

export function toProfile(profile: any, stats: any, archives: string[]): Profile {
    const ratings = [
        ["Rapid", "chess_rapid"],
        ["Blitz", "chess_blitz"],
        ["Bullet", "chess_bullet"],
        ["Daily", "chess_daily"]
    ].flatMap(([label, key]) => {
        const entry = stats[key];
        if (!entry?.last) return [];
        return [{
            id: label.toLowerCase(),
            label,
            rating: entry.last.rating,
            best: entry.best?.rating,
            win: entry.record?.win || 0,
            loss: entry.record?.loss || 0,
            draw: entry.record?.draw || 0
        }];
    });

    return {
        // The profile URL keeps the capitals that the player chose
        username: profile.url?.split("/").pop() || profile.username,
        name: profile.name,
        title: profile.title,
        avatar: profile.avatar,
        url: profile.url,
        joined: profile.joined && new Date(profile.joined * 1000).toISOString(),
        followers: profile.followers,
        country: profile.country?.split("/").pop(),
        league: profile.league,
        puzzles: stats.tactics?.highest?.rating,
        ratings,
        months: archives
            .map(url => url.split("/").slice(-2).join("/"))
            .reverse()
    };
}

const endings: Record<string, string> = {
    checkmated: "Checkmate",
    resigned: "Resignation",
    timeout: "Time",
    abandoned: "Abandoned",
    agreed: "Agreement",
    repetition: "Repetition",
    stalemate: "Stalemate",
    insufficient: "Insufficient material",
    "50move": "50-move rule",
    timevsinsufficient: "Time, no mating material"
};

export function toGame(raw: any): GameInfo {
    const result: Result = raw.white.result == "win"
        ? "white"
        : raw.black.result == "win" ? "black" : "draw";
    const deciding = result == "white" ? raw.black.result : raw.white.result;

    return {
        id: raw.uuid || raw.url.split("/").pop(),
        pgn: raw.pgn,
        white: { name: raw.white.username, rating: raw.white.rating },
        black: { name: raw.black.username, rating: raw.black.rating },
        result,
        ending: endings[deciding],
        timeClass: raw.time_class,
        timeControl: raw.time_control,
        date: new Date(raw.end_time * 1000).toISOString(),
        url: raw.url,
        opening: openingFromUrl(raw.eco)
            || openingFromUrl(raw.pgn.match(/\[ECOUrl "([^"]+)"\]/)?.[1])
    };
}

export async function loadMonth(username: string, month: string) {
    const data = await get(`${player(username)}/games/${month}`);
    return (data.games as any[])
        .filter(game => game.rules == "chess" && game.pgn)
        .map(toGame)
        .reverse();
}

export function formatTimeControl(control?: string) {
    if (!control || control == "-") return "";
    const daily = control.match(/^1\/(\d+)$/);
    if (daily) {
        const days = Number(daily[1]) / 86400;
        return `${days} ${days == 1 ? "day" : "days"}`;
    }
    const [base, increment] = control.split("+").map(Number);
    if (!base) return control;
    const main = base < 60 ? `${base} sec` : `${base / 60} min`;
    return increment ? `${base < 60 ? base + "s" : base / 60}+${increment}` : main;
}

/** A saved copy of a profile, for hosts where Chess.com can't be reached. */
export async function loadSavedProfile(): Promise<Profile | null> {
    try {
        const response = await fetch("./profile.json");
        if (!response.ok) return null;
        const saved = await response.json();
        return {
            ...toProfile(saved.profile, saved.stats, saved.archives),
            avatar: saved.avatar, savedAt: saved.savedAt
        };
    } catch {
        return null;
    }
}
