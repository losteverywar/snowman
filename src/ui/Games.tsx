import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import type { GameInfo } from "../lib/game";
import type { Library } from "../lib/library";
import { dayKey, gameDate, outcomeFor, playerSide } from "../lib/stats";
import { GameRow } from "./GameRow";
import { SyncButton } from "./Home";

const PAGE = 40;
const speeds = [["", "All"], ["bullet", "Bullet"], ["blitz", "Blitz"], ["rapid", "Rapid"], ["daily", "Daily"]];

export function formatDate(date?: Date | null) {
    return date
        ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
        : "";
}

function dayName(date: Date | null) {
    if (!date) return "Unknown date";
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    if (dayKey(date) == dayKey(today)) return "Today";
    if (dayKey(date) == dayKey(yesterday)) return "Yesterday";
    return formatDate(date);
}

export function Games({ library, onOpen }: { library: Library; onOpen: (game: GameInfo) => void }) {
    const { username, reviews } = library;
    const [filters, setFilters] = useState({ speed: "", result: "", side: "", review: "", search: "" });
    const [open, setOpen] = useState(false);
    const [shown, setShown] = useState(PAGE);
    const [confirming, setConfirming] = useState(false);
    const byId = useMemo(() => new Map(reviews.map(review => [review.game.id, review])), [reviews]);

    // Reviews can outlive the imported list, so show those games as well
    const games = useMemo(() => {
        const known = new Set(library.games.map(game => game.id));
        return [...library.games, ...reviews.map(review => review.game).filter(game => !known.has(game.id))]
            .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    }, [library.games, reviews]);

    const visible = games.filter(game => {
        const side = playerSide(game, username);
        const names = `${game.white.name} ${game.black.name} ${game.opening || ""}`.toLowerCase();
        return (!filters.speed || game.timeClass == filters.speed)
            && (!filters.result || (side && outcomeFor(game.result, side) == filters.result))
            && (!filters.side || side == filters.side)
            && (!filters.review || byId.has(game.id) == (filters.review == "done"))
            && names.includes(filters.search.trim().toLowerCase());
    });
    const set = (change: Partial<typeof filters>) => {
        setFilters({ ...filters, ...change });
        setShown(PAGE);
    };

    const days: { name: string; games: GameInfo[] }[] = [];
    const tallies = new Map<string, { win: number; draw: number; loss: number }>();
    for (const [index, game] of visible.entries()) {
        const name = dayName(gameDate(game));
        const side = playerSide(game, username);
        const outcome = side && outcomeFor(game.result, side);
        const tally = tallies.get(name) || { win: 0, draw: 0, loss: 0 };
        if (outcome) tally[outcome]++;
        tallies.set(name, tally);
        if (index >= shown) continue;
        if (days.at(-1)?.name != name) days.push({ name, games: [] });
        days.at(-1)!.games.push(game);
    }

    const select = (id: "result" | "side" | "review", label: string, options: string[][]) =>
        <select id={`filter-${id}`} aria-label={label} value={filters[id]}
            onChange={event => set({ [id]: event.target.value })}>
            {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>;

    return <div className="page">
        <div className="section-head"><div><h1>Games</h1>
            <p className="muted">{games.length} games{username && ` for ${username}`}</p></div>
            <SyncButton library={library} /></div>
        {library.error && <p className="error" role="alert">{library.error}</p>}
        <div className="filter-bar">
            <div className="chips">{speeds.map(([value, label]) => <button type="button" key={value}
                aria-pressed={filters.speed == value} onClick={() => set({ speed: value })}>{label}</button>)}</div>
            <button type="button" className="icon" aria-label="More filters" aria-expanded={open}
                onClick={() => setOpen(!open)}><SlidersHorizontal size={20} /></button>
        </div>
        {open && <div className="filters">
            <label className="search"><Search size={18} />
                <input id="filter-search" aria-label="Search opponent or opening" placeholder="Opponent or opening"
                    value={filters.search} onChange={event => set({ search: event.target.value })} /></label>
            {select("result", "Result", [["", "All results"], ["win", "Won"], ["draw", "Drawn"], ["loss", "Lost"]])}
            {select("side", "Colour", [["", "Both colours"], ["white", "White"], ["black", "Black"]])}
            {select("review", "Reviewed", [["", "All games"], ["done", "Reviewed"], ["todo", "Not reviewed"]])}
        </div>}
        {days.length
            ? days.map(day => {
                const tally = tallies.get(day.name)!;
                return <section key={day.name}>
                    <p className="day"><b>{day.name}</b>
                        {tally.win > 0 && <span className="win">{tally.win}W</span>}
                        {tally.loss > 0 && <span className="loss">{tally.loss}L</span>}
                        {tally.draw > 0 && <span className="draw">{tally.draw}D</span>}</p>
                    <div className="games">{day.games.map(game => <GameRow key={game.id} game={game}
                        username={username} review={byId.get(game.id)} onOpen={onOpen} />)}</div>
                </section>;
            })
            : <p className="empty">{games.length
                ? "No games match these filters."
                : <>No games yet. <a href="#home">Bring in your games from the home page.</a></>}</p>}
        {visible.length > shown && <button type="button" className="wide"
            onClick={() => setShown(shown + PAGE)}>Show more ({visible.length - shown} left)</button>}
        {library.games.length > 0 && (confirming
            ? <div className="row"><span>Remove all games from this list? Finished reviews stay.</span>
                <button type="button" onClick={() => { library.removeAll(); setConfirming(false); }}>Remove</button>
                <button type="button" onClick={() => setConfirming(false)}>Cancel</button></div>
            : <button type="button" className="link muted" onClick={() => setConfirming(true)}>Clear game list</button>)}
    </div>;
}
