import { useMemo, useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { GameInfo, Side } from "../lib/game";
import type { Library } from "../lib/library";
import { computeStats, gameDate, playerSide, total, winRate, yearsOf } from "../lib/stats";
import { formatDate } from "./Games";
import { RatingChart } from "./RatingChart";
import { TallyBar } from "./TallyBar";
import { Wrapped } from "./Wrapped";

const speeds = [["rapid", "Rapid"], ["blitz", "Blitz"], ["bullet", "Bullet"], ["daily", "Daily"]] as const;
const ranges = [["7", "7D"], ["30", "30D"], ["90", "90D"], ["365", "1Y"], ["", "All"]] as const;
const tabs = ["Overview", "Openings", "Habits", "Opponents"] as const;
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const parts = ["Night (0–6)", "Morning (6–12)", "Afternoon (12–18)", "Evening (18–24)"];

export function Stats({ library, onOpen }: { library: Library; onOpen: (game: GameInfo) => void }) {
    const { username, games } = library;
    const own = useMemo(() => games.filter(game => playerSide(game, username)), [games, username]);
    const played = speeds.filter(([id]) => own.some(game => game.timeClass == id));
    const most = [...played].sort((a, b) =>
        own.filter(game => game.timeClass == b[0]).length - own.filter(game => game.timeClass == a[0]).length)[0]?.[0];
    const [chosen, setChosen] = useState("");
    const speed = chosen || most || "rapid";
    const [range, setRange] = useState("");
    const [side, setSide] = useState<Side | "">("");
    const [tab, setTab] = useState<typeof tabs[number]>("Overview");
    const [wrapped, setWrapped] = useState<number | null>(null);

    const ranged = useMemo(() => {
        const since = range ? Date.now() - Number(range) * 86400000 : 0;
        return own.filter(game => game.timeClass == speed && +(gameDate(game) || 0) >= since);
    }, [own, speed, range]);
    const all = useMemo(() => computeStats(ranged, username), [ranged, username]);
    const stats = useMemo(() => side
        ? computeStats(ranged.filter(game => playerSide(game, username) == side), username)
        : all, [ranged, side, username, all]);

    const years = yearsOf(own);
    const rating = all.ratings[0];
    const change = rating ? rating.end - rating.start : 0;
    const live = library.profile?.ratings.find(entry => entry.id == speed);

    if (!own.length) {
        return <div className="page">
            <h1>Stats</h1>
            {live || library.profile
                ? <section className="card"><h2>All your games</h2>{library.profile!.ratings.map(entry =>
                    <TallyBar key={entry.id} name={`${entry.label} ${entry.rating}`} tally={entry} />)}</section>
                : null}
            <p className="empty">Graphs, openings, habits and your year wrapped appear when you have games here.{" "}
                <a href="#home">Bring in your games from the home page.</a>{!username && " Save your username there first."}</p>
        </div>;
    }

    const endings = (title: string, list: { name: string; count: number }[]) => <section className="card">
        <h3>{title}</h3>
        {list.length ? list.slice(0, 5).map(entry => <div className="hbar" key={entry.name}>
            <span>{entry.name}</span><i style={{ width: `${entry.count / list[0].count * 100}%` }} /><b>{entry.count}</b>
        </div>) : <p className="muted">No games.</p>}
    </section>;

    return <div className="page">
        <div className="section-head"><h1>Stats</h1><p className="muted">{own.length} games</p></div>

        <section className="wrapped-entry">
            <div><h2>Your year wrapped</h2><p>Your games, best win, openings and records in one story.</p></div>
            <div className="row">{years.slice(0, 6).map(year =>
                <button type="button" className="dark" key={year} onClick={() => setWrapped(year)}>{year}</button>)}
                <button type="button" className="dark" onClick={() => setWrapped(0)}>All time</button></div>
        </section>

        <div className="chips">{speeds.map(([id, label]) => <button type="button" key={id} aria-pressed={speed == id}
            disabled={!played.some(entry => entry[0] == id)} onClick={() => setChosen(id)}>{label}</button>)}</div>
        <div className="tabs">{tabs.map(name => <button type="button" key={name}
            aria-pressed={tab == name} onClick={() => setTab(name)}>{name}</button>)}</div>

        {tab == "Overview" && <section>
            <p className="big-rating"><b>{rating?.end ?? live?.rating ?? "–"}</b>
                {rating && change != 0 && <span className={change > 0 ? "win" : "loss"}>
                    {change > 0 ? <TrendingUp size={22} /> : <TrendingDown size={22} />} {Math.abs(change)}</span>}</p>
        </section>}
        <div className="ranges">{ranges.map(([id, label]) => <button type="button" key={label}
            aria-pressed={range == id} onClick={() => setRange(id)}>{label}</button>)}</div>
        {tab == "Overview" && (rating
            ? <RatingChart key={speed + range} series={rating.series} label={speed} />
            : <p className="empty">No games in this period.</p>)}

        <div className="segments">{([["", "All"], ["white", "White"], ["black", "Black"]] as const).map(([id, label]) =>
            <button type="button" key={label} aria-pressed={side == id} onClick={() => setSide(id)}>{label}</button>)}</div>

        {tab == "Overview" && <>
            <dl className="figures">
                <div><dt>Games</dt><dd>{stats.games}</dd></div>
                <div><dt>Won</dt><dd className="win">{stats.tally.win}</dd><small>{winRate(stats.tally)}%</small></div>
                <div><dt>Drawn</dt><dd>{stats.tally.draw}</dd></div>
                <div><dt>Lost</dt><dd className="loss">{stats.tally.loss}</dd></div>
                <div><dt>Highest rating</dt><dd>{rating?.peak ?? "–"}</dd><small>In this period</small></div>
                <div><dt>Longest win streak</dt><dd>{stats.bestStreak}</dd></div>
                <div><dt>Time played</dt><dd>{stats.seconds < 3600 ? `${Math.round(stats.seconds / 60)} min` : `${Math.round(stats.seconds / 3600).toLocaleString("en-GB")} h`}</dd></div>
                <div><dt>Average length</dt><dd>{stats.games ? Math.round(stats.moves / stats.games) : 0}</dd><small>moves</small></div>
            </dl>
            <div className="split">{endings("How you win", stats.endings.win)}{endings("How you lose", stats.endings.loss)}</div>
        </>}
        {tab == "Openings" && <section className="card">
            <h3>Most played openings</h3>
            {stats.openings.length
                ? stats.openings.slice(0, 12).map(entry => <TallyBar key={entry.name} name={entry.name} tally={entry.tally} />)
                : <p className="muted">No openings in this period.</p>}
        </section>}
        {tab == "Habits" && <div className="split">
            <section className="card"><h3>Days of the week</h3>
                {stats.weekdays.map((tally, index) => <TallyBar key={index} name={weekdays[index]} tally={tally} />)}</section>
            <section className="card"><h3>Time of day</h3>
                {stats.dayParts.map((tally, index) => <TallyBar key={index} name={parts[index]} tally={tally} />)}
                {stats.busiestDay && <p>Your busiest day was {formatDate(new Date(stats.busiestDay.name))}, with {stats.busiestDay.games} games.</p>}</section>
        </div>}
        {tab == "Opponents" && <>
            {stats.bestWin && <section className="card">
                <h3>Best win</h3>
                <p>You beat <b>{stats.bestWin.name}</b>, rated {stats.bestWin.rating}.</p>
                <button type="button" onClick={() => onOpen(stats.bestWin!.game)}>Review this game</button>
            </section>}
            <section className="card"><h3>Most played opponents</h3>
                {stats.opponents.slice(0, 10).map(entry => <TallyBar key={entry.name} name={entry.name} tally={entry.tally} />)}
                {!total(stats.tally) && <p className="muted">No games in this period.</p>}</section>
        </>}
        <p className="legend"><i className="win" /> Won <i className="draw" /> Drawn <i className="loss" /> Lost</p>
        {wrapped != null && <Wrapped year={wrapped} games={own} username={username}
            onClose={() => setWrapped(null)} onOpen={onOpen} />}
    </div>;
}
