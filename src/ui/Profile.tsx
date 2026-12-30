import { useMemo } from "react";
import { Award, Flame, Mail, Puzzle, Rabbit, Shield, Timer, Trophy, Zap } from "lucide-react";
import { defaultPieces } from "react-chessboard";
import { summarise } from "../lib/analysis";
import type { GameInfo } from "../lib/game";
import type { Library } from "../lib/library";
import { computeStats, dayStreaks, milestones, playerSide } from "../lib/stats";
import { formatDate } from "./Games";
import { GameRow } from "./GameRow";
import { SyncButton, UserForm } from "./Home";
import { TallyBar } from "./TallyBar";

const icons = { rapid: Timer, blitz: Zap, bullet: Rabbit, daily: Mail };
type Speed = keyof typeof icons;

const flag = (code?: string) => /^[A-Z]{2}$/.test(code || "")
    ? String.fromCodePoint(...[...code!].map(letter => 0x1f1a5 + letter.charCodeAt(0)))
    : "";

export function Profile({ library, onOpen }: { library: Library; onOpen: (game: GameInfo) => void }) {
    const { username, games, reviews, profile } = library;
    const own = useMemo(() => games.filter(game => playerSide(game, username)), [games, username]);
    const stats = useMemo(() => computeStats(own, username), [own, username]);
    const streaks = useMemo(() => dayStreaks(own), [own]);
    const awards = useMemo(() => milestones(own, username), [own, username]);

    const ratings = profile?.ratings.length
        ? profile.ratings
        : stats.ratings.map(entry => ({
            id: entry.timeClass, label: entry.timeClass[0].toUpperCase() + entry.timeClass.slice(1),
            rating: entry.end, best: entry.peak, win: 0, draw: 0, loss: 0
        }));
    const overall = profile?.ratings.reduce((sum, entry) => ({
        win: sum.win + entry.win, draw: sum.draw + entry.draw, loss: sum.loss + entry.loss
    }), { win: 0, draw: 0, loss: 0 }) || stats.tally;

    const best = reviews.flatMap(review => {
        const side = playerSide(review.game, username);
        const accuracy = side && summarise(review.positions, side).accuracy;
        return accuracy ? [{ review, accuracy }] : [];
    }).sort((a, b) => b.accuracy - a.accuracy).slice(0, 3);

    if (!username) {
        return <div className="page"><h1>Profile</h1><UserForm library={library} /></div>;
    }

    return <div className="profile-page">
        <div className="cover" aria-hidden="true">
            {[..."PPPPPPPPRNBQKBNR"].map((piece, index) => {
                const Art = defaultPieces[`w${piece}`];
                return <span key={index}><Art /></span>;
            })}</div>
        <div className="page">
            <section className="who">
                {profile?.avatar
                    ? <img src={profile.avatar} alt="" width="116" height="116" />
                    : <div className="avatar" aria-hidden="true">{username[0].toUpperCase()}</div>}
                <div>
                    <h1>{profile?.title && <span className="title">{profile.title}</span>} {username} {flag(profile?.country)}</h1>
                    {profile?.name && <p>{profile.name}</p>}
                </div>
            </section>
            <dl className="facts">
                {profile?.joined && <div><dd>{formatDate(new Date(profile.joined))}</dd><dt>Joined</dt></div>}
                {profile?.followers != undefined && <div><dd>{profile.followers}</dd><dt>Followers</dt></div>}
                <div><dd>{reviews.length}</dd><dt>Reviewed games</dt></div>
            </dl>
            <SyncButton library={library} />

            <section className="shields">
                <div className="fire"><Flame size={34} /><b>{own.length ? `${streaks.current} ${streaks.current == 1 ? "day" : "days"}` : "–"}</b>
                    <small>{own.length ? `Streak, best ${streaks.longest}` : "Streak"}</small></div>
                <div><Puzzle size={34} /><b>{profile?.puzzles ?? "–"}</b><small>Best puzzle rating</small></div>
                <div><Trophy size={34} /><b>{profile?.league || "–"}</b><small>League</small></div>
            </section>

            {ratings.length > 0 && <section>
                <div className="section-head"><h2>Ratings</h2><a href="#stats">See graphs</a></div>
                <div className="shelf">{ratings.map(entry => {
                    const Icon = icons[entry.id as Speed] || Timer;
                    return <div className="tile" key={entry.id}><Icon size={32} className={entry.id} />
                        <b>{entry.rating}</b><span>{entry.label}</span>{entry.best && <small>Best {entry.best}</small>}</div>;
                })}</div>
            </section>}

            <section className="card">
                <h2>All games</h2>
                <TallyBar name="Total" tally={overall} />
                {profile?.ratings.map(entry => <TallyBar key={entry.id} name={entry.label} tally={entry} />)}
                <p className="legend"><i className="win" /> Won <i className="draw" /> Drawn <i className="loss" /> Lost</p>
            </section>

            <section>
                <h2>Milestones</h2>
                {awards.length
                    ? <div className="shelf">{awards.slice(0, 20).map(award => {
                        const Icon = icons[award.group as Speed] || Award;
                        return <div className="tile award" key={award.title}>
                            <span className={`medal ${award.group}`}><Icon size={24} /><b>{award.title.match(/\d+/)}</b></span>
                            <span>{award.title}</span><small>{formatDate(award.date)}</small></div>;
                    })}</div>
                    : <p className="muted">Bring in your game history to see when you reached each rating.</p>}
                {awards.length > 0 && <p className="muted">Based on the games you have brought in.</p>}
            </section>

            {best.length > 0 && <section>
                <h2>Most accurate games</h2>
                <div className="games">{best.map(({ review }) => <GameRow key={review.game.id} game={review.game}
                    username={username} review={review} onOpen={onOpen} />)}</div>
            </section>}
            {profile?.savedAt && <p className="muted"><Shield size={15} /> Ratings and profile were copied from
                Chess.com on {formatDate(new Date(profile.savedAt))}.</p>}
        </div>
    </div>;
}
