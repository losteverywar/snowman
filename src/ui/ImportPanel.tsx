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

/** Paste one game to review it straight away. */
export function PasteGame({ library, onOpen }: Props) {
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

    return <section className="card">
        <h2>Newest game</h2>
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
    </section>;
}

/** Chess.com's own monthly files, a year at a time. */
export function MonthFiles({ library }: { library: Library }) {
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

    return <section className="card">
        <div className="section-head">
            <h2>Your game history</h2>
            {username && <select id="history-year" aria-label="Year" value={year}
                onChange={event => setYear(Number(event.target.value))}>
                {Array.from({ length: now.getFullYear() - firstYear + 1 }, (_, back) =>
                    <option key={back}>{now.getFullYear() - back}</option>)}
            </select>}
        </div>
        {username
            ? <>
                <p>Tap a month to download it from Chess.com. Then open the files here. You can choose several at once.</p>
                <div className="months">{months.map(key => {
                    const count = counts.get(key);
                    const name = new Date(year, Number(key.slice(5)) - 1).toLocaleDateString("en-GB", { month: "short" });
                    return <a key={key} className={count ? "button have" : "button"} target="_blank" rel="noreferrer"
                        href={`https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/${key}/pgn`}>
                        {count ? <Check size={17} /> : <Download size={17} />} {name}
                        <small>{count ? `${count} games` : "Download"}</small></a>;
                })}</div>
                {!months.length && <p className="muted">You played no games in {year}.</p>}
            </>
            : <p>Save your Chess.com username above to get download links for every month. You can also open any PGN file.</p>}
        {/* No file type filter: iPhones grey out .pgn files when one is set */}
        <label className="button primary wide"><FileUp size={19} /> {busy ? "Adding games…" : "Open downloaded files"}
            <input id="history-files" className="hidden" type="file" multiple disabled={busy} onChange={event => {
                const files = [...event.target.files || []];
                event.target.value = "";
                if (files.length) open(files);
            }} /></label>
        {note && <p className={note.failed ? "error" : "muted"} role="status">{note.text}</p>}
    </section>;
}
