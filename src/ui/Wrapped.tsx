import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Copy, X } from "lucide-react";
import { defaultPieces } from "react-chessboard";
import type { GameInfo } from "../lib/game";
import { computeStats, dayStreaks, gameDate, monthKey, total, winRate } from "../lib/stats";
import { formatDate } from "./Games";

type Piece = keyof typeof defaultPieces;
const monthNames = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const speedName = (id: string) => id[0].toUpperCase() + id.slice(1);
const plural = (count: number, word: string) => `${count.toLocaleString("en-GB")} ${word}${count == 1 ? "" : "s"}`;

/** The year as a story of full-screen cards. */
export function Wrapped({ year, games, username, onClose, onOpen }: {
    /** 0 means all years together. */
    year: number;
    games: GameInfo[];
    username: string;
    onClose: () => void;
    onOpen: (game: GameInfo) => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const track = useRef<HTMLDivElement>(null);
    const [index, setIndex] = useState(0);
    const [copied, setCopied] = useState("");

    useEffect(() => {
        if (!dialog.current!.open) dialog.current!.showModal();
    }, []);

    const { stats, streak, months } = useMemo(() => {
        const inYear = games.filter(game => year ? gameDate(game)?.getFullYear() == year : gameDate(game));
        return {
            stats: computeStats(inYear, username),
            streak: dayStreaks(inYear).longest,
            months: new Set(inYear.map(game => monthKey(gameDate(game)!))).size
        };
    }, [games, username, year]);

    const hours = Math.round(stats.seconds / 3600);
    const main = stats.ratings[0];
    const opening = stats.openings[0];
    const strongest = stats.openings.filter(entry => entry.games >= 5)
        .sort((a, b) => winRate(b.tally) - winRate(a.tally))[0];
    const rival = stats.opponents[0];
    const busiest = Math.max(...stats.months.map(total));
    const better = winRate(stats.colours.white) >= winRate(stats.colours.black) ? "white" : "black";

    const cards: { piece: Piece; colour: string; body: ReactNode }[] = [
        {
            piece: "wK", colour: "#7a4b2a", body: <>
                <h2>{year ? `${username}'s ${year} in chess` : `${username}'s chess, all time`}</h2>
                <p className="huge">{stats.games.toLocaleString("en-GB")}</p>
                <p>{stats.games == 1 ? "game" : "games"} on {plural(stats.activeDays, "day")}
                    {hours > 0 && `, with ${plural(hours, "hour")} on the clock`}.</p>
                <div className="year-bars" role="img" aria-label="Games per month">
                    {stats.months.map((tally, month) => <span key={month}>
                        <small>{total(tally) || ""}</small>
                        <i style={{ height: `${busiest ? total(tally) / busiest * 100 : 0}%` }} />
                        <b>{monthNames[month]}</b></span>)}</div>
                <small>Based on the {plural(months, "month")} you have brought in.</small>
            </>
        },
        {
            piece: "wR", colour: "#2f5d3a", body: <>
                <h2>You won</h2>
                <p className="huge">{winRate(stats.tally)}%</p>
                <p>{plural(stats.tally.win, "win")}, {plural(stats.tally.draw, "draw")} and {stats.tally.loss} {stats.tally.loss == 1 ? "loss" : "losses"}.</p>
                <p>You did better with {better}: {winRate(stats.colours[better])}% won.</p>
            </>
        },
        ...(main ? [{
            piece: "wN" as Piece, colour: "#234f73", body: <>
                <h2>Your {speedName(main.timeClass)} rating peaked at</h2>
                <p className="huge">{main.peak}</p>
                <p>You started at {main.start} and {main.end == main.start ? "finished at the same rating" : `finished at ${main.end}`}.</p>
                {stats.ratings.slice(1, 4).map(entry => <p key={entry.timeClass}>{speedName(entry.timeClass)} peak: <b>{entry.peak}</b></p>)}
            </>
        }] : []),
        ...(opening ? [{
            piece: "wB" as Piece, colour: "#6b2f3f", body: <>
                <h2>{year ? "Your opening of the year" : "Your favourite opening"}</h2>
                <p className="large">{opening.name}</p>
                <p>{plural(opening.games, "game")}, {winRate(opening.tally)}% won.</p>
                {strongest && strongest != opening && <p>Your most successful one was <b>{strongest.name}</b>, with {winRate(strongest.tally)}% won.</p>}
            </>
        }] : []),
        ...(stats.bestWin ? [{
            piece: "wQ" as Piece, colour: "#8a5a12", body: <>
                <h2>Your best win</h2>
                <p className="huge">{stats.bestWin.rating}</p>
                <p>That was the rating of <b>{stats.bestWin.name}</b>, and you won.</p>
                {stats.quickestMate && <p>Your fastest checkmate took {plural(stats.quickestMate.moves, "move")}.</p>}
                <button type="button" onClick={() => onOpen(stats.bestWin!.game)}>Review this game</button>
            </>
        }] : []),
        {
            piece: "wP", colour: "#4b3a6b", body: <>
                <h2>Your longest win streak</h2>
                <p className="huge">{stats.bestStreak}</p>
                <p>{stats.bestStreak == 1 ? "win" : "wins"} in a row.</p>
                <p>You played {plural(streak, "day")} in a row at most.</p>
                {stats.busiestDay && stats.busiestDay.games > 1 && <p>Your busiest day was {formatDate(new Date(stats.busiestDay.name))}, with {plural(stats.busiestDay.games, "game")}.</p>}
                {rival && rival.games > 1 && <p>You met <b>{rival.name}</b> {rival.games} times: {rival.tally.win} won, {rival.tally.draw} drawn, {rival.tally.loss} lost.</p>}
            </>
        }
    ];

    const lines = [
        year ? `My ${year} in chess` : "My chess, all time",
        `${plural(stats.games, "game")}, ${winRate(stats.tally)}% won`,
        main && `${speedName(main.timeClass)} peak: ${main.peak}`,
        opening && `Favourite opening: ${opening.name}`,
        stats.bestWin && `Best win: against a ${stats.bestWin.rating}`,
        `Longest win streak: ${stats.bestStreak}`
    ].filter(Boolean) as string[];
    cards.push({
        piece: "bK", colour: "#a3702c", body: <>
            <h2>{lines[0]}</h2>
            <ul>{lines.slice(1).map(line => <li key={line}>{line}</li>)}</ul>
            <button type="button" onClick={async () => {
                try {
                    await navigator.clipboard.writeText(lines.join("\n"));
                    setCopied("Copied");
                } catch {
                    setCopied("Couldn't copy. Take a screenshot instead.");
                }
            }}><Copy size={18} /> {copied || "Copy as text"}</button>
        </>
    });

    const go = (next: number) => track.current?.children[next]?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });

    return <dialog ref={dialog} className="wrapped" onClose={onClose} aria-label={year ? `${year} wrapped` : "All time wrapped"}
        onKeyDown={event => {
            if (event.key == "ArrowRight") go(index + 1);
            if (event.key == "ArrowLeft") go(index - 1);
        }}>
        <div className="wrapped-dots" aria-hidden="true">{cards.map((_, dot) => <i key={dot} className={dot <= index ? "on" : ""} />)}</div>
        <button type="button" className="icon wrapped-close" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        <div className="wrapped-track" ref={track} onScroll={event =>
            setIndex(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}>
            {cards.map(({ piece, colour, body }, card) => {
                const Art = defaultPieces[piece];
                return <section key={card} style={{ background: colour }} inert={card != index}>
                    <div className="wrapped-art" aria-hidden="true"><Art /></div>
                    <div className="wrapped-body">{body}</div>
                </section>;
            })}
        </div>
        <div className="wrapped-nav">
            <button type="button" aria-label="Previous" disabled={index == 0} onClick={() => go(index - 1)}><ChevronLeft /></button>
            {index < cards.length - 1
                ? <button type="button" className="primary" onClick={() => go(index + 1)}>Next <ChevronRight size={20} /></button>
                : <button type="button" className="primary" onClick={() => dialog.current?.close()}>Done</button>}
        </div>
    </dialog>;
}
