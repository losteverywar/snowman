import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Download, FileUp, Search, Trash2 } from "lucide-react";
import { formatTimeControl, loadMonth, loadProfile, type Profile } from "../lib/chesscom";
import { parseGames, type GameInfo, type Review, type Side } from "../lib/game";
import { summarise } from "../lib/analysis";
import {
    clearGames, loadGames, loadReviews, removeReview, saveGames, updateSettings, useSettings
} from "../lib/store";
import { samplePgn } from "../lib/sample";

const message = (error: unknown) => error instanceof Error ? error.message : String(error);
const monthName = (month: string) => {
    const [year, number] = month.split("/").map(Number);
    return new Date(year, number - 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
};
export const formatDate = (date?: string) => {
    const parsed = date ? new Date(date.length == 10 ? date + "T12:00" : date) : null;
    return parsed && !isNaN(+parsed)
        ? parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
        : "";
};
export const sideOf = (game: GameInfo, username: string): Side =>
    game.black.name.toLowerCase() == username.toLowerCase() ? "black" : "white";

const PAGE = 25;

/** Hosts such as Claude artifacts don't let a page contact Chess.com. */
const OFFLINE = import.meta.env.VITE_OFFLINE == "1";

/** The last three months, as links to Chess.com's own download. */
function downloadLinks(username: string) {
    const now = new Date();
    return [0, 1, 2].map(back => {
        const date = new Date(now.getFullYear(), now.getMonth() - back);
        const month = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}`;
        return {
            label: monthName(month),
            url: `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/${month}/pgn`
        };
    });
}

export function Games({ onOpen }: { onOpen: (game: GameInfo) => void }) {
    const { username } = useSettings();
    const [entry, setEntry] = useState(username);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [month, setMonth] = useState("");
    const [games, setGames] = useState<GameInfo[] | null>(null);
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);
    const [reviews, setReviews] = useState<Review[]>([]);
    const [imported, setImported] = useState<GameInfo[]>([]);

    useEffect(() => { 
        loadReviews().then(setReviews);
        loadGames().then(setImported);
    }, []);

    useEffect(() => {
        if (!username || OFFLINE) return;
        let current = true;
        setProfile(null);
        setGames(null);
        setMonth("");
        setError("");
        loadProfile(username).then(loaded => {
            if (!current) return;
            setProfile(loaded);
            setMonth(loaded.months[0] || "");
            if (!loaded.months.length) setGames([]);
        }).catch(reason => current && setError(message(reason)));
        return () => { current = false; };
    }, [username, attempt]);

    useEffect(() => {
        if (!profile || !month) return;
        let current = true;
        setGames(null);
        setError("");
        loadMonth(profile.username, month)
            .then(loaded => current && setGames(loaded))
            .catch(reason => current && setError(message(reason)));
        return () => { current = false; };
    }, [profile, month]);

    const accuracies = useMemo(() => new Map(reviews
        .filter(review => review.reviewedAt)
        .map(review => [review.game.id, {
            white: summarise(review.positions, "white").accuracy,
            black: summarise(review.positions, "black").accuracy
        }])), [reviews]);

    function submit(event: FormEvent) {
        event.preventDefault();
        const name = entry.trim().replace(/^@/, "");
        if (!name) return;
        setEntry(name);
        updateSettings({ username: name });
        setAttempt(attempt + 1);
    }

    async function addGames(games: GameInfo[]) {
        const merged = new Map([...imported, ...games].map(game => [game.id, game]));
        setImported([...merged.values()].sort((a, b) => (b.date || "").localeCompare(a.date || "")));
        await saveGames(games);
    }

    const position = profile ? profile.months.indexOf(month) : -1;

    return <div className="page">
        <section className="profile">
            <div className="who">
                {profile?.avatar
                    ? <img src={profile.avatar} alt="" width="76" height="76" />
                    : <div className="avatar" aria-hidden="true">{username[0]?.toUpperCase() || "♞"}</div>}
                <div>
                    <h1>{profile
                        ? <>{profile.title && <span className="title">{profile.title}</span>} {profile.username}</>
                        : username || "Review your chess games"}</h1>
                    <p>{profile
                        ? profile.name || "Chess.com player"
                        : OFFLINE
                            ? "Bring in your Chess.com games, and Stockfish checks every move."
                        : username
                            ? error ? "Profile not loaded" : "Loading your Chess.com profile…"
                            : "Enter your Chess.com username to see your games."}</p>
                </div>
            </div>
            <form onSubmit={submit}>
                <label htmlFor="username">Chess.com username</label>
                <div className="field">
                    <input id="username" value={entry} autoComplete="off" autoCapitalize="none"
                        spellCheck={false} onChange={event => setEntry(event.target.value)} />
                    <button className="primary">{username ? "Update" : OFFLINE ? "Save" : "Load games"}</button>
                </div>
            </form>
            {profile && profile.ratings.length > 0 && <dl className="ratings">
                {profile.ratings.map(rating => <div key={rating.label}>
                    <dt>{rating.label}</dt>
                    <dd>{rating.rating}</dd>
                    <small>{rating.best ? `Best ${rating.best}` : "\u00a0"}</small>
                    <small>{rating.win} won, {rating.draw} drawn, {rating.loss} lost</small>
                </div>)}
            </dl>}
        </section>

        {error && <p className="error" role="alert">{error}{" "}
            <button type="button" className="link" onClick={() => setAttempt(attempt + 1)}>Try again</button>
        </p>}

        {username && !OFFLINE && !error && <section>
            <div className="section-head">
                <h2>Chess.com games</h2>
                {profile && month && <div className="months">
                    <button type="button" className="icon" aria-label="Older month"
                        disabled={position >= profile.months.length - 1}
                        onClick={() => setMonth(profile.months[position + 1])}><ChevronLeft /></button>
                    <select aria-label="Month" value={month} onChange={event => setMonth(event.target.value)}>
                        {profile.months.map(value =>
                            <option key={value} value={value}>{monthName(value)}</option>)}
                    </select>
                    <button type="button" className="icon" aria-label="Newer month" disabled={position <= 0}
                        onClick={() => setMonth(profile.months[position - 1])}><ChevronRight /></button>
                </div>}
            </div>
            {games
                ? <GameList key={month} games={games} username={username}
                    accuracies={accuracies} onOpen={onOpen} />
                : <p className="empty" role="status">Loading games…</p>}
        </section>}

        {OFFLINE && username && <section>
            <div className="section-head"><h2>Get your Chess.com games</h2></div>
            <ol className="steps">
                <li><p><b>Download a month.</b> The link opens Chess.com. Save the file, then come back here.</p>
                    <div className="row">{downloadLinks(username).map(({ label, url }) =>
                        <a className="button" key={url} href={url} target="_blank" rel="noreferrer">
                            <Download size={18} /> {label}</a>)}</div></li>
                <li><p><b>Open the file.</b> On a phone, look in Downloads.</p>
                    <OpenFile primary onOpen={onOpen} onImport={addGames} /></li>
            </ol>
        </section>}

        {imported.length > 0 && <section>
            <div className="section-head"><h2>Imported games</h2>
                <button type="button" onClick={async () => {
                    await clearGames();
                    setImported([]);
                }}>Clear list</button></div>
            <GameList games={imported} username={username} accuracies={accuracies} onOpen={onOpen} />
        </section>}

        <div className="split">
            <PgnForm onOpen={onOpen} onImport={addGames} />
            <section>
                <div className="section-head"><h2>Saved reviews</h2></div>
                {accuracies.size
                    ? <ul className="saved">{reviews
                        .filter(review => review.reviewedAt)
                        .sort((a, b) => b.reviewedAt!.localeCompare(a.reviewedAt!))
                        .slice(0, 8)
                        .map(({ game }) => <li key={game.id}>
                            <button type="button" className="saved-open" onClick={() => onOpen(game)}>
                                <b>{game.white.name} vs {game.black.name}</b>
                                <small>{[game.opening, formatDate(game.date)].filter(Boolean).join(", ")}</small>
                            </button>
                            <button type="button" className="icon"
                                aria-label={`Delete review of ${game.white.name} vs ${game.black.name}`}
                                onClick={async () => {
                                    await removeReview(game.id);
                                    setReviews(await loadReviews());
                                }}><Trash2 size={18} /></button>
                        </li>)}</ul>
                    : <p className="empty">Games you review are saved here, on this device.</p>}
            </section>
        </div>
    </div>;
}

interface ListProps {
    games: GameInfo[];
    username: string;
    accuracies: Map<string, Record<Side, number | undefined>>;
    onOpen: (game: GameInfo) => void;
}

function GameList({ games, username, accuracies, onOpen }: ListProps) {
    const [filters, setFilters] = useState({ time: "", result: "", side: "", search: "" });
    const [shown, setShown] = useState(PAGE);
    const visible = games.filter(game => {
        const side = sideOf(game, username);
        const outcome = game.result == "draw" ? "draw" : game.result == side ? "win" : "loss";
        const opponent = side == "white" ? game.black : game.white;
        return (!filters.time || game.timeClass == filters.time)
            && (!filters.result || outcome == filters.result)
            && (!filters.side || side == filters.side)
            && `${opponent.name} ${game.opening || ""}`.toLowerCase()
                .includes(filters.search.trim().toLowerCase());
    });
    const filter = (change: Partial<typeof filters>) => {
        setFilters({ ...filters, ...change });
        setShown(PAGE);
    };

    return <>
            <div className="filters">
                <label className="search"><Search size={18} />
                    <input aria-label="Search opponent or opening" placeholder="Opponent or opening"
                        value={filters.search} onChange={event => filter({ search: event.target.value })} />
                </label>
                <select aria-label="Time control" value={filters.time}
                    onChange={event => filter({ time: event.target.value })}>
                    <option value="">All time controls</option><option value="rapid">Rapid</option>
                    <option value="blitz">Blitz</option><option value="bullet">Bullet</option>
                    <option value="daily">Daily</option>
                </select>
                <select aria-label="Result" value={filters.result}
                    onChange={event => filter({ result: event.target.value })}>
                    <option value="">All results</option><option value="win">Won</option>
                    <option value="draw">Drawn</option><option value="loss">Lost</option>
                </select>
                <select aria-label="Colour" value={filters.side}
                    onChange={event => filter({ side: event.target.value })}>
                    <option value="">Both colours</option><option value="white">White</option>
                    <option value="black">Black</option>
                </select>
            </div>
            {visible.length
                    ? <GameTable games={visible.slice(0, shown)} username={username}
                        accuracies={accuracies} onOpen={onOpen} />
                    : <p className="empty">{games.length
                        ? "No games match these filters."
                        : "No standard chess games in this month."}</p>}
            {visible.length > shown && <button type="button" className="more"
                onClick={() => setShown(shown + PAGE)}>
                Show more ({visible.length - shown} left)
            </button>}
    </>;
}

function GameTable({ games, username, accuracies, onOpen }: ListProps) {
    return <table className="games">
        <thead><tr>
            <th>Result</th><th>Opponent</th><th>Opening</th><th>Time</th><th>Date</th>
            <th>Accuracy</th><th><span className="hidden">Open</span></th>
        </tr></thead>
        <tbody>{games.map(game => {
            const side = sideOf(game, username);
            const opponent = side == "white" ? game.black : game.white;
            const outcome = game.result == "draw" ? "Drawn" : game.result == side ? "Won" : "Lost";
            const accuracy = accuracies.get(game.id)?.[side];
            return <tr key={game.id} onClick={() => onOpen(game)}>
                <td className="g-result"><b className={outcome.toLowerCase()}>{outcome}</b><small>{game.ending}</small></td>
                <td className="g-opponent"><span className={`stone ${side == "white" ? "black" : "white"}`} title={`You played ${side}`} />
                    <span><b>{opponent.name}</b><small>{opponent.rating}, you were {side}</small></span></td>
                <td className="g-opening">{game.opening || "Unknown opening"}</td>
                <td className="g-time">{formatTimeControl(game.timeControl)}<small>{game.timeClass}</small></td>
                <td className="g-date">{formatDate(game.date)}</td>
                <td className="g-accuracy">{accuracy == undefined ? "–" : accuracy.toFixed(1)}</td>
                <td className="g-open"><button type="button" onClick={event => {
                    event.stopPropagation();
                    onOpen(game);
                }}>{accuracy == undefined ? "Review" : "Open"}</button></td>
            </tr>;
        })}</tbody>
    </table>;
}

interface ImportProps {
    onOpen: (game: GameInfo) => void;
    onImport: (games: GameInfo[]) => void;
}

/** One game opens straight away; several go into the list. */
function receive(text: string, { onOpen, onImport }: ImportProps) {
    const games = parseGames(text);
    if (!games.length) throw new Error("No standard chess games were found in this file.");
    if (games.length == 1) onOpen(games[0]);
    else onImport(games);
}

function OpenFile({ primary, ...props }: ImportProps & { primary?: boolean }) {
    const [note, setNote] = useState<{ text: string; failed?: boolean } | null>(null);

    // No file type filter: iPhones grey out .pgn files when one is set
    return <>
        <label className={primary ? "button primary" : "button"}><FileUp size={18} /> Open file
            <input className="hidden" type="file" onChange={async event => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                try {
                    receive(await file.text(), {
                        ...props,
                        onImport: games => {
                            props.onImport(games);
                            setNote({ text: `${games.length} games added below.` });
                        }
                    });
                } catch (reason) {
                    setNote({ text: message(reason), failed: true });
                }
            }} />
        </label>
        {note && <p className={note.failed ? "error" : "muted"} role="status">{note.text}</p>}
    </>;
}

function PgnForm({ onOpen, onImport }: ImportProps) {
    const [pgn, setPgn] = useState("");
    const [error, setError] = useState("");

    function open(text: string) {
        try {
            receive(text, { onOpen, onImport });
            setPgn("");
        } catch (reason) {
            setError(message(reason));
        }
    }

    return <section>
        <div className="section-head"><h2>Paste a game</h2></div>
        <form className="pgn" onSubmit={event => { event.preventDefault(); open(pgn); }}>
            <label htmlFor="pgn">PGN from Chess.com, Lichess or anywhere else</label>
            <textarea id="pgn" rows={6} spellCheck={false} value={pgn} placeholder="1. e4 e5 2. Nf3 Nc6 …"
                onChange={event => { setPgn(event.target.value); setError(""); }} />
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row">
                <button className="primary" disabled={!pgn.trim()}>Review game</button>
                <OpenFile onOpen={onOpen} onImport={onImport} />
                <button type="button" onClick={() => open(samplePgn)}>Try a famous game</button>
            </div>
        </form>
    </section>;
}
