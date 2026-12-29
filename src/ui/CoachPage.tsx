import { useEffect, useMemo, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { claudeError, planPrompt, useClaude } from "../lib/claude";
import { coachReport, type CoachReport } from "../lib/coach";
import { lessons } from "../lib/lessons";
import type { Library } from "../lib/library";
import { message } from "../lib/library";
import { playerSide } from "../lib/stats";
import { loadSolved, saveReview, useSettings } from "../lib/store";
import { reviewGame } from "../engine/review";
import { LessonList, Puzzles } from "./Learn";
import { LessonPage } from "./LessonPage";
import { Trainer } from "./Trainer";

const SESSION = 10;

const parts = [["learn", "Lessons"], ["puzzles", "Puzzles"], ["games", "My games"]] as const;

/** The address picks the part: #coach-puzzles, or #coach-lesson-fork. */
export function CoachPage({ library, part }: { library: Library; part: string }) {
    const report = useMemo(() => coachReport(library.reviews, library.username), [library.reviews, library.username]);
    const lesson = lessons.find(entry => part == `lesson-${entry.id}`);
    if (lesson) {
        return <LessonPage key={lesson.id} lesson={lesson} onClose={() => { location.hash = "coach-learn"; }}
            onOpen={id => { location.hash = `coach-lesson-${id}`; }} />;
    }
    const current = part == "daily" ? "puzzles" : parts.find(([id]) => id == part)?.[0] || "learn";
    return <div className="page">
        <nav className="segments" aria-label="Coach">{parts.map(([id, label]) =>
            <a key={id} href={`#coach-${id}`} aria-current={current == id ? "page" : undefined}>{label}</a>)}</nav>
        {current == "learn" && <LessonList onOpen={id => { location.hash = `coach-lesson-${id}`; }} />}
        {current == "puzzles" && <Puzzles startNow={part == "daily"} weaknesses={report?.weaknesses.map(entry => entry.id) || []} />}
        {current == "games" && <MyGames library={library} report={report} />}
    </div>;
}

function MyGames({ library, report }: { library: Library; report: CoachReport | null }) {
    const { username, games, reviews, refreshReviews } = library;
    const { depth } = useSettings();
    const sample = useClaude();
    const [training, setTraining] = useState<string | null>(null);
    const [plan, setPlan] = useState({ text: "", busy: false, error: "" });
    const [batch, setBatch] = useState<{ game: number; total: number; share: number } | null>(null);
    const [error, setError] = useState("");
    const controller = useRef<AbortController | null>(null);
    useEffect(() => () => controller.current?.abort(), []);

    const done = new Set(reviews.map(review => review.game.id));
    const waiting = games.filter(game => !done.has(game.id) && playerSide(game, username)).slice(0, 5);

    async function reviewMore() {
        const abort = controller.current = new AbortController();
        setError("");
        try {
            for (const [index, game] of waiting.entries()) {
                setBatch({ game: index + 1, total: waiting.length, share: 0 });
                await saveReview(await reviewGame(game, depth, (finished, total) =>
                    setBatch({ game: index + 1, total: waiting.length, share: finished / total }), abort.signal));
                await refreshReviews();
            }
        } catch (reason) {
            if (!abort.signal.aborted) setError(message(reason));
        }
        if (!abort.signal.aborted) setBatch(null);
    }

    // Fixed when a session starts, so that solving one doesn't move the rest
    const session = useMemo(() => {
        if (!training || !report) return [];
        const solved = new Set(loadSolved());
        const pool = report.training.filter(task => training == "all" || task.problem == training);
        const open = pool.filter(task => !solved.has(task.key));
        return (open.length ? open : pool).slice(0, SESSION);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [training]);

    if (session.length) {
        return <div className="training">
            <div className="section-head"><h1>Training</h1>
                <button type="button" onClick={() => setTraining(null)}>Stop</button></div>
            <Trainer tasks={session} showGame onDone={() => setTraining(null)} />
        </div>;
    }

    async function askPlan() {
        if (!sample || !report) return;
        setPlan({ text: "", busy: true, error: "" });
        try {
            const answer = await sample(planPrompt(report), {
                onText: ({ text }) => setPlan({ text, busy: true, error: "" })
            });
            setPlan({ text: answer.text, busy: false, error: "" });
        } catch (reason) {
            setPlan({ text: "", busy: false, error: claudeError(reason) });
        }
    }

    const top = report?.weaknesses[0];
    return <>
        <section className="lead">
            <h1>{top ? `Your biggest weakness: ${top.label.toLowerCase()}` : report ? "No clear weakness yet" : "I find what costs you points"}</h1>
            <p>{top
                ? `It caused ${Math.round(top.share * 100)}% of the winning chances you lost. ${top.advice}`
                : report ? "You made no mistakes in the games you have reviewed. Review more games to get a better picture."
                    : "Review some of your own games first. Then I group your mistakes and build training from them."}</p>
            {top && <button type="button" className="primary" onClick={() => setTraining("all")}>
                Train on {Math.min(SESSION, report!.training.length)} {report!.training.length == 1 ? "position" : "positions"}</button>}
        </section>

        {(waiting.length > 0 || batch) && <section className="card">
            <h2>{report ? "Review more games" : "Start with your newest games"}</h2>
            {batch
                ? <div className="progress" role="status"><p><b>Checking game {batch.game} of {batch.total}</b><span>{Math.round(batch.share * 100)}%</span></p>
                    <progress value={batch.share} aria-label="Analysis progress" /><small>Keep this page open.</small></div>
                : <><p>Stockfish checks them one after another on your device. The more games, the better the advice.</p>
                    <button type="button" className={top ? "" : "primary"} onClick={reviewMore}>
                        Review {waiting.length == 1 ? "1 game" : `${waiting.length} games`}</button></>}
            {error && <p className="error" role="alert">{error}</p>}
        </section>}
        {!report && !waiting.length && <p className="empty">
            <a href="#home">Bring in your games from the home page</a>{!username && " and save your username"}.</p>}

        {report && <>
            <dl className="figures">
                <div><dt>Reviewed games</dt><dd>{report.games}</dd></div>
                <div><dt>Average accuracy</dt><dd>{report.accuracy?.toFixed(1) ?? "–"}</dd></div>
                <div><dt>Errors per game</dt><dd>{report.errorsPerGame.toFixed(1)}</dd></div>
                <div><dt>In time trouble</dt><dd>{report.timeTrouble}</dd><small>of {report.errors} errors</small></div>
            </dl>
            {report.games < 5 && <p className="muted">This is based on only {report.games == 1 ? "1 game" : `${report.games} games`}, so it can change a lot.</p>}
            <div className="split">
                {report.weaknesses.length > 0 && <section className="card"><h2>What costs you the most</h2>
                    {report.weaknesses.map(entry => <button type="button" className="weakness" key={entry.id}
                        onClick={() => setTraining(entry.id)}>
                        <span><b>{entry.label}</b><small>{entry.count == 1 ? "1 time" : `${entry.count} times`}. Tap to train</small></span>
                        <b>{Math.round(entry.share * 100)}%</b>
                        <i><i style={{ width: `${entry.share * 100}%` }} /></i>
                    </button>)}
                    <p className="muted">Share of the winning chances you lost to errors.</p></section>}
                <section className="card"><h2>Accuracy by phase</h2>
                    {report.phases.map(phase => <div className="hbar" key={phase.name}>
                        <span>{phase.name}</span><i style={{ width: `${phase.accuracy ?? 0}%` }} /><b>{phase.accuracy?.toFixed(1) ?? "–"}</b></div>)}</section>
            </div>
            {sample && <section className="card"><h2>Your training plan</h2>
                {plan.text ? <p className="prose">{plan.text}</p> : <p>Claude can write a short plan for this week from these numbers.</p>}
                {plan.error && <p className="error" role="alert">{plan.error}</p>}
                <button type="button" disabled={plan.busy} onClick={askPlan}><Sparkles size={18} />{" "}
                    {plan.busy ? "Writing…" : plan.text ? "Write a new plan" : "Ask Claude for a plan"}</button>
            </section>}
        </>}
    </>;
}
