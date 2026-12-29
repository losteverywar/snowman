import { useState, type FormEvent } from "react";
import { ChevronRight, Download, Mail, Puzzle, Rabbit, RefreshCw, Target, Timer, Zap } from "lucide-react";
import type { GameInfo } from "../lib/game";
import { coachReport } from "../lib/coach";
import { OFFLINE, type Library } from "../lib/library";
import { updateSettings } from "../lib/store";
import { DAILY, nextLesson, useLearning } from "../lib/learn";
import { lessons } from "../lib/lessons";
import { dayKey } from "../lib/stats";
import { Feature } from "./Feature";
import { GameRow } from "./GameRow";
import { AddGames } from "./ImportPanel";

export function UserForm({ library }: { library: Pick<Library, "username"> }) {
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
        {library.games.length > 0 && <button type="button" disabled={!!sync} onClick={() => {
            const link = document.createElement("a");
            link.href = URL.createObjectURL(new Blob([library.games.map(game => game.pgn).join("\n\n")], { type: "text/plain" }));
            link.download = `${library.username}-games.pgn`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        }}><Download size={18} /> Save as one file</button>}
    </div>;
}

const speedIcons = { rapid: Timer, blitz: Zap, bullet: Rabbit, daily: Mail };

export function Home({ library, onOpen }: { library: Library; onOpen: (game: GameInfo) => void }) {
    const { username, games, reviews, profile, error } = library;
    const learning = useLearning();
    const byId = new Map(reviews.map(review => [review.game.id, review]));
    const top = coachReport(reviews, username)?.weaknesses[0];
    const lesson = nextLesson(learning);
    const finished = lessons.filter(entry => entry.id in learning.lessons).length;
    const solved = learning.days[dayKey(new Date())] || 0;
    const fen = lesson?.parts[0].fen;

    return <div className="page home">
        {username
            ? <a className="identity" href="#profile">
                {profile?.avatar
                    ? <img src={profile.avatar} alt="" width="52" height="52" />
                    : <span className="initial" aria-hidden="true">{username[0].toUpperCase()}</span>}
                <span><b>{username}</b><small>{games.length
                    ? `${games.length} games, ${reviews.length} reviewed` : profile?.name || "No games added yet"}</small></span>
                <ChevronRight size={20} />
            </a>
            : <UserForm library={library} />}
        {error && <p className="error" role="alert">{error}</p>}
        {profile && profile.ratings.length > 0 && <a className="ratings" href="#stats" aria-label="Ratings, open stats">
            {profile.ratings.map(rating => {
                const Icon = speedIcons[rating.id as keyof typeof speedIcons] || Timer;
                return <span key={rating.id}><Icon size={22} className={rating.id} /><b>{rating.rating}</b><small>{rating.label}</small></span>;
            })}
        </a>}
        <Feature fen={fen} flipped={!!fen && (fen.split(" ")[1] == "b") != !!lesson?.parts[0].opponentFirst}>
            <small>{lesson ? `Lesson ${finished + 1} of ${lessons.length}` : "All lessons finished"}</small>
            <h2>{lesson ? lesson.title : "Keep your level"}</h2>
            <p>{lesson ? lesson.goal : "A few puzzles a day are enough."}</p>
            <a className="button primary" href={lesson ? `#coach-lesson-${lesson.id}` : "#coach-daily"}>
                {lesson ? finished ? "Continue" : "Start" : "Train"}</a>
        </Feature>
        <div className="rows">
            <a href="#coach-daily"><Puzzle size={22} /><span><b>Daily puzzles</b>
                <small>{solved >= DAILY ? `Done, ${solved} solved today` : `${solved} of ${DAILY} today`}</small></span><ChevronRight size={18} /></a>
            <a href="#coach-games"><Target size={22} /><span><b>My mistakes</b>
                <small>{top ? `Most costly: ${top.label.toLowerCase()}` : "Review games to find your weak spots"}</small></span><ChevronRight size={18} /></a>
        </div>
        {(games.length > 0 || !OFFLINE) && <section>
            <div className="section-head"><h2>Recent games</h2>{games.length > 5 && <a href="#games">All {games.length}</a>}</div>
            <SyncButton library={library} />
            {games.length
                ? <div className="games">{games.slice(0, 5).map(game => <GameRow key={game.id} game={game}
                    username={username} review={byId.get(game.id)} onOpen={onOpen} />)}</div>
                : <p className="muted">{library.sync ? "Loading games…" : "No games yet."}</p>}
        </section>}
        <AddGames library={library} onOpen={onOpen} />
    </div>;
}
