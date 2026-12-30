import { useState } from "react";
import { Check, Download, FileUp } from "lucide-react";
import { parseGames, type GameInfo } from "../lib/game";
import { message, type Library } from "../lib/library";
import { gameDate, monthKey } from "../lib/stats";
import { samplePgn } from "../lib/sample";

interface Props {
    library: Library;
    onOpen: (game: GameInfo) => void;
}

const now = new Date();
const FIRST_YEAR = 2007;
const FETCHED = "snowman.fetched";
const monthName = (key: string) => new Date(Number(key.slice(0, 4)), Number(key.slice(5)) - 1)
    .toLocaleDateString("en-GB", { month: "long", year: "numeric" });

/** Two ways to add games, one at a time on screen. */
export function AddGames({ library, onOpen }: Props) {
    const [way, setWay] = useState<"months" | "one">("months");
    return <section className="add" id="add">
        <h2>Add games</h2>
        <div className="segments">
            <button type="button" aria-pressed={way == "months"} onClick={() => setWay("months")}>All my games</button>
            <button type="button" aria-pressed={way == "one"} onClick={() => setWay("one")}>One game</button>
        </div>
        {way == "months" ? <MonthFiles library={library} /> : <PasteGame library={library} onOpen={onOpen} />}
    </section>;
}

/** Paste one game to review it straight away. */
function PasteGame({ library, onOpen }: Props) {
    const { username, addGames } = library;
    const [text, setText] = useState("");
    const [note, setNote] = useState<{ text: string; failed?: boolean } | null>(null);

    async function receive(value: string) {
        try {
            const games = parseGames(value);
            if (!games.length) throw new Error("No standard chess games were found in this text.");
            setText("");
            const added = await addGames(games);
            if (games.length == 1) onOpen(games[0]);
            else setNote({ text: `${added} new games added.` });
        } catch (reason) {
            setNote({ text: message(reason), failed: true });
        }
    }

    return <div className="card">
        <ol className="how">
            <li>{username
                ? <a href={`https://www.chess.com/games/archive/${encodeURIComponent(username)}`}
                    target="_blank" rel="noreferrer">Open your Chess.com games</a>
                : "Open the game on Chess.com"} and tap the newest one.</li>
            <li>Tap Share, choose PGN and copy it.</li>
            <li>Paste it here. The review starts by itself.</li>
        </ol>
        <form onSubmit={event => { event.preventDefault(); receive(text); }}>
            <label className="hidden" htmlFor="pgn">Game as PGN</label>
            <textarea id="pgn" rows={3} spellCheck={false} value={text} placeholder="Paste the game here"
                onChange={event => { setText(event.target.value); setNote(null); }}
                onPaste={event => {
                    const pasted = event.clipboardData.getData("text");
                    if (text || !pasted.trim()) return;
                    event.preventDefault();
                    setText(pasted);
                    receive(pasted);
                }} />
            {note && <p className={note.failed ? "error" : "muted"} role="status">{note.text}</p>}
            <div className="row">
                <button className="primary" disabled={!text.trim()}>Review game</button>
                <button type="button" onClick={() => receive(samplePgn)}>Try a famous game</button>
            </div>
        </form>
    </div>;
}

/** Chess.com's own monthly files, a year at a time. */
function MonthFiles({ library }: { library: Library }) {
    const { username, games, addGames, profile } = library;
    const [year, setYear] = useState(now.getFullYear());
    const [note, setNote] = useState<{ text: string; failed?: boolean } | null>(null);
    const [busy, setBusy] = useState(false);

    const counts = new Map<string, number>();
    for (const game of games) {
        const date = gameDate(game);
        if (date) counts.set(monthKey(date), (counts.get(monthKey(date)) || 0) + 1);
    }
    // Chess.com says which months have games. A saved copy doesn't know newer ones
    const known = profile && new Set(profile.months);
    const copied = profile?.savedAt ? monthKey(new Date(profile.savedAt)) : "";
    const months = Array.from({ length: 12 }, (_, month) => `${year}/${String(month + 1).padStart(2, "0")}`)
        .filter(key => key <= monthKey(now) && (!known || known.has(key) || (copied && key > copied)));
    const firstYear = Number(profile?.months.at(-1)?.slice(0, 4)) || FIRST_YEAR;

    // One button that always shows the next missing month, newest first
    const all: string[] = [];
    for (let at = now.getFullYear() * 12 + now.getMonth(); at >= firstYear * 12; at--) {
        const key = `${Math.floor(at / 12)}/${String(at % 12 + 1).padStart(2, "0")}`;
        if (!known || known.has(key) || (copied && key > copied)) all.push(key);
    }
    const [fetched, setFetched] = useState<string[]>(() => {
        try { return JSON.parse(localStorage.getItem(FETCHED) || "[]"); } catch { return []; }
    });
    const remember = (list: string[]) => {
        setFetched(list);
        try { localStorage.setItem(FETCHED, JSON.stringify(list)); } catch { /* storage is off */ }
    };
    const link = (key: string) => `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/${key}/pgn`;
    const got = (key: string) => counts.has(key) || fetched.includes(`${username.toLowerCase()} ${key}`);
    const next = all.find(key => !got(key));
    const gotCount = all.filter(got).length;
    // After the tap has opened the link, so the browser follows the right month
    const tapped = (key: string) => setTimeout(() => remember([...new Set([...fetched, `${username.toLowerCase()} ${key}`])]), 300);

    async function open(files: File[]) {
        setBusy(true);
        let added = 0;
        const failed: string[] = [];
        for (const file of files) {
            try {
                added += await addGames(parseGames(await file.text()));
            } catch {
                failed.push(file.name);
            }
        }
        setBusy(false);
        setNote(failed.length
            ? { text: `Couldn't read ${failed.join(", ")}. ${added} new games added.`, failed: true }
            : { text: `${added} new games added.` });
    }

    // No file type filter: iPhones grey out .pgn files when one is set
    const picker = <label className="button wide"><FileUp size={19} /> {busy ? "Adding games…" : "Open downloaded files"}
            <input id="history-files" className="hidden" type="file" multiple disabled={busy} onChange={event => {
                const files = [...event.target.files || []];
                event.target.value = "";
                if (files.length) open(files);
            }} /></label>;

    return <div className="card">
        {username
            ? <>
                <div className="step"><b>1</b><div>
                    <p><b>Download from Chess.com</b></p>
                    <p className="muted">Tap, come back, tap again. The button moves to the next month by itself.</p>
                    {next
                        ? <a className="button primary wide" target="_blank" rel="noreferrer" href={link(next)} onClick={() => tapped(next)}>
                            <Download size={19} /> {monthName(next)}</a>
                        : <p>You have every month.</p>}
                    <progress value={gotCount} max={all.length} aria-label="Months downloaded" />
                    <p className="muted">{gotCount} of {all.length} months</p>
                    <details><summary>Choose a month yourself</summary>
                        <select id="history-year" aria-label="Year" value={year} onChange={event => setYear(Number(event.target.value))}>
                            {Array.from({ length: now.getFullYear() - firstYear + 1 }, (_, back) =>
                                <option key={back}>{now.getFullYear() - back}</option>)}
                        </select>
                        <div className="months">{months.map(key => <a key={key} className={got(key) ? "button have" : "button"}
                            target="_blank" rel="noreferrer" href={link(key)} onClick={() => tapped(key)}>
                            {got(key) && <Check size={17} />} {monthName(key).slice(0, 3)}
                            <small>{counts.has(key) ? `${counts.get(key)} games` : got(key) ? "Tapped" : "Download"}</small></a>)}</div>
                        {!months.length && <p className="muted">You played no games in {year}.</p>}
                        {fetched.length > 0 && <button type="button" className="link muted" onClick={() => remember([])}>Start again from the newest month</button>}
                    </details>
                </div></div>
                <div className="step"><b>2</b><div>
                    <p><b>Open the files here</b></p>
                    <p className="muted">Select them all at once in your Downloads.</p>{picker}</div></div>
            </>
            : <><p>Save your Chess.com username above to download your months, or open any PGN file.</p>{picker}</>}
        {note && <p className={note.failed ? "error" : "muted"} role="status">{note.text}</p>}
    </div>;
}
