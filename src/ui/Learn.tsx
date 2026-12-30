import { useEffect, useState } from "react";
import { Check, Lock } from "lucide-react";
import { DAILY, dailyItems, isOpen, loadPuzzles, nextLesson, topicItems, topics, trainingStreak, useLearning, weakestTopic, type Item } from "../lib/learn";
import type { Problem } from "../lib/analysis";
import { chapters, lessons } from "../lib/lessons";
import { message } from "../lib/library";
import { dayKey } from "../lib/stats";
import { Feature } from "./Feature";
import { PuzzleSession } from "./PuzzleSession";
import { RatingChart } from "./RatingChart";

/** The learning path: chapters with lessons that open one by one. */
export function LessonList({ onOpen }: { onOpen: (id: string) => void }) {
    const state = useLearning();
    const next = nextLesson(state);
    const done = lessons.filter(lesson => lesson.id in state.lessons).length;

    return <>
        <Feature fen={next?.parts[0].fen} flipped={!!next?.parts[0].fen && (next.parts[0].fen.split(" ")[1] == "b") != !!next.parts[0].opponentFirst}>
            <small>{done} of {lessons.length} lessons finished</small>
            <h2>{next ? next.title : "You finished every lesson"}</h2>
            <p>{next ? next.goal : "Keep your level with the daily training."}</p>
            {next
                ? <button type="button" className="primary" onClick={() => onOpen(next.id)}>{done ? "Continue" : "Start the first lesson"}</button>
                : <a className="button primary" href="#coach-daily">Go to the puzzles</a>}
        </Feature>
        <progress value={done} max={lessons.length} aria-label="Finished lessons" />
        <div className="chapters">{chapters.map((chapter, number) => <section className="card" key={chapter.id}>
            <div><h2>{number + 1}. {chapter.title}</h2><p className="muted">{chapter.about}</p></div>
            <div className="lesson-list">{chapter.lessons.map((lesson, index) => {
                const finished = lesson.id in state.lessons;
                const open = isOpen(state, lesson.id);
                return <button type="button" key={lesson.id} disabled={!open} onClick={() => onOpen(lesson.id)}>
                    <span className={finished ? "mark done" : "mark"}>{finished ? <Check size={19} /> : open ? index + 1 : <Lock size={16} />}</span>
                    <span><b>{lesson.title}</b><small>{open ? lesson.goal : "Finish the lesson above first."}</small></span>
                </button>;
            })}</div>
        </section>)}</div>
    </>;
}

/** Daily training, single topics and the puzzle level. */
export function Puzzles({ weaknesses, startNow }: { weaknesses: Problem[]; startNow?: boolean }) {
    const state = useLearning();
    const [session, setSession] = useState<{ items: Item[]; title: string } | null>(null);
    const [result, setResult] = useState<boolean[] | null>(null);
    const [error, setError] = useState("");

    async function start(topic?: string) {
        setError("");
        setResult(null);
        try {
            const all = await loadPuzzles();
            const items = topic
                ? topicItems(all, state, topic == "mixed" ? Object.keys(topics) : [topic], [-200, -130, -80, -40, 0, 30, 60, 90, 120, 150])
                : dailyItems(all, state, weaknesses);
            setSession({ items, title: topic ? topics[topic] || "Mixed puzzles" : "Daily training" });
            scrollTo(0, 0);
        } catch (reason) {
            setError(message(reason));
        }
    }

    // #coach-daily goes straight to the first puzzle
    useEffect(() => {
        if (startNow) start();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [startNow]);
    const leave = () => { if (startNow) location.hash = "coach-puzzles"; };

    if (session) {
        return <div className="training lesson">
            <div className="section-head"><h1>{session.title}</h1>
                <button type="button" onClick={() => { setSession(null); leave(); }}>Stop</button></div>
            <PuzzleSession items={session.items} lastLabel="Finish"
                heading={index => `Puzzle ${index + 1} of ${session.items.length}. Checks first, then captures, then threats.`}
                onDone={results => { setResult(results); setSession(null); leave(); scrollTo(0, 0); }} />
        </div>;
    }

    const today = state.days[dayKey(new Date())] || 0;
    const weakest = weakestTopic(state);
    const series = state.history.map(entry => ({ date: new Date(entry.date), rating: entry.rating }));

    return <>
        <section className="lead">
            <h1>{result ? `${result.filter(Boolean).length} of ${result.length} right` : today >= DAILY ? "Done for today" : "Daily training"}</h1>
            <p>{result
                ? "Counted without hints or wrong moves. The ones you missed come back in the next days."
                : today >= DAILY ? `You did ${today} puzzles today. You can always do more.`
                    : `${DAILY} puzzles, about 10 minutes.${weaknesses.length ? " Some are chosen from the mistakes in your own games." : ""} Look for the move before you touch a piece.`}</p>
            <button type="button" className="primary" onClick={() => start()}>{result || today >= DAILY ? "Train more" : "Start"}</button>
        </section>
        {error && <p className="error" role="alert">{error}</p>}
        <dl className="figures">
            <div><dt>Puzzle level</dt><dd>{state.rating}</dd><small>{state.tries < 20 ? "Still finding your level" : "Follows your results"}</small></div>
            <div><dt>Right first time</dt><dd>{state.tries ? `${Math.round(state.solved / state.tries * 100)}%` : "–"}</dd><small>{state.solved} of {state.tries} puzzles</small></div>
            <div><dt>Training streak</dt><dd>{trainingStreak(state)}</dd><small>{trainingStreak(state) == 1 ? "day" : "days"}</small></div>
            <div><dt>To repeat</dt><dd>{Object.keys(state.missed).length}</dd><small>missed puzzles</small></div>
        </dl>
        {series.length > 1 && <section className="card"><h2>Your puzzle level</h2><RatingChart series={series} label="Puzzle" /></section>}
        <section>
            <h2>Train one topic</h2>
            {weakest && <p className="muted topic-tip">Your weakest topic so far is {topics[weakest].toLowerCase()}.</p>}
            <div className="topics">{Object.entries(topics).map(([id, label]) => {
                const score = state.topics[id];
                return <button type="button" key={id} onClick={() => start(id)}><b>{label}</b>
                    <small>{score ? `${score.right} of ${score.right + score.wrong} right` : "Not tried yet"}</small></button>;
            })}
                <button type="button" onClick={() => start("mixed")}><b>Mixed</b><small>All topics</small></button></div>
        </section>
    </>;
}
