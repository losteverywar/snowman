import { useState, type FormEvent } from "react";
import { RefreshCw } from "lucide-react";
import type { GameInfo } from "../lib/game";
import { coachReport } from "../lib/coach";
import { OFFLINE, type Library } from "../lib/library";
import { updateSettings } from "../lib/store";
import { Coach } from "./Coach";
import { GameRow } from "./GameRow";
import { MonthFiles, PasteGame } from "./ImportPanel";

export function UserForm({ library }: { library: Library }) {
    const [entry, setEntry] = useState(library.username);
    function submit(event: FormEvent) {
        event.preventDefault();
        const name = entry.trim().replace(/^@/, "");
        if (name) updateSettings({ username: name });
    }
    return <form className="user" onSubmit={submit}>
        <label htmlFor="username">Your Chess.com username</label>
        <div className="field">
            <input id="username" value={entry} autoComplete="off" autoCapitalize="none"
                spellCheck={false} onChange={event => setEntry(event.target.value)} />
            <button className="primary">Save</button>
        </div>
    </form>;
}

export function SyncButton({ library }: { library: Library }) {
    if (OFFLINE || !library.username) return null;
    const { sync, syncGames } = library;
    return <div className="row">
        <button type="button" disabled={!!sync} onClick={() => syncGames(false)}>
            <RefreshCw size={18} /> Sync</button>
        <button type="button" disabled={!!sync} onClick={() => syncGames(true)}>
            {sync && sync.total > 1 ? `Month ${sync.done + 1} of ${sync.total}` : "Get all games"}</button>
    </div>;
}

export function Home({ library, onOpen }: { library: Library; onOpen: (game: GameInfo) => void }) {
    const { username, games, reviews, profile, error } = library;
    const [editing, setEditing] = useState(false);
    const byId = new Map(reviews.map(review => [review.game.id, review]));
    const latest = games[0];
    const report = coachReport(reviews, username);
    const top = report?.weaknesses[0];

    return <div className="page">
        <Coach>
            <h1>{username ? `Hi ${username}` : "Learn from every game"}</h1>
            <p>{top
                ? `Your biggest weakness so far: ${top.label.toLowerCase()}. ${top.advice}`
                : latest
                    ? "Review a few games, and I'll find what costs you the most points."
                    : "Bring in a game, and Stockfish checks every move."}</p>
            <div className="row">
                {top
                    ? <a className="button dark" href="#coach">Train on it</a>
                    : latest && <button type="button" className="dark" onClick={() => onOpen(latest)}>Review newest game</button>}
                {username && <button type="button" className="quiet" aria-expanded={editing}
                    onClick={() => setEditing(!editing)}>Change username</button>}
            </div>
        </Coach>
        {(!username || editing) && <UserForm key={username} library={library} />}
        {error && <p className="error" role="alert">{error}</p>}
        {profile && profile.ratings.length > 0 && <dl className="figures">
            {profile.ratings.map(rating => <div key={rating.label}>
                <dt>{rating.label}</dt><dd>{rating.rating}</dd>
                <small>{rating.best ? `Best ${rating.best}` : ""}</small>
            </div>)}
        </dl>}
        {(games.length > 0 || !OFFLINE) && <section>
            <div className="section-head"><h2>Recent games</h2><SyncButton library={library} /></div>
            {games.length
                ? <div className="games">{games.slice(0, 5).map(game => <GameRow key={game.id} game={game}
                    username={username} review={byId.get(game.id)} onOpen={onOpen} />)}</div>
                : <p className="muted">{library.sync ? "Loading games…" : "No games yet."}</p>}
            {games.length > 5 && <a className="button wide" href="#games">All {games.length} games</a>}
        </section>}
        <div className="split">
            <PasteGame library={library} onOpen={onOpen} />
            <MonthFiles library={library} />
        </div>
    </div>;
}
