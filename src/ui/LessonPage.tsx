import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { currentLearning, loadPuzzles, nextLesson, PASS, TEST, topicItems, updateLearning, type Item } from "../lib/learn";
import type { Lesson } from "../lib/lessons";
import { Coach } from "./Coach";
import { LinePlayer } from "./LinePlayer";
import { PuzzleSession } from "./PuzzleSession";

const PRACTICE = [-350, -250, -170, -90, -30];
const EXAM = [-60, 0, 60];

/** Explanation, moves to play, practice puzzles and a short test. */
export function LessonPage({ lesson, onClose, onOpen }: {
    lesson: Lesson;
    onClose: () => void;
    onOpen: (id: string) => void;
}) {
    const steps = useMemo(() => [
        ...lesson.parts.map((part, index) => ({ part, index, memory: false })),
        ...(lesson.repeatLines
            ? lesson.parts.filter(part => part.moves && !part.fen).map((part, index) => ({ part, index, memory: true }))
            : [])
    ], [lesson]);
    const [step, setStep] = useState(0);
    const [items, setItems] = useState<Item[] | null>(null);
    const [error, setError] = useState("");
    const [score, setScore] = useState<number | null>(null);
    const [round, setRound] = useState(0);

    useEffect(() => {
        let current = true;
        setItems(null);
        setError("");
        loadPuzzles().then(all => {
            if (current) setItems(topicItems(all, currentLearning(), lesson.themes, [...PRACTICE, ...EXAM]));
        }).catch(reason => current && setError(reason.message));
        return () => { current = false; };
    }, [lesson, round]);

    useEffect(() => { scrollTo(0, 0); }, [step, score]);

    const total = steps.length + PRACTICE.length + TEST;
    const passed = score != null && score >= PASS;
    const following = passed ? nextLesson(currentLearning()) : undefined;
    const active = steps[step];

    return <div className="page wide-page lesson">
        <div className="lesson-bar">
            <button type="button" className="icon" aria-label="Close lesson" onClick={onClose}><X size={22} /></button>
            <h1>{lesson.title}</h1>
        </div>
        <progress aria-label="Lesson progress" value={score != null ? total : step} max={total} />

        {score != null
            ? <div className="lesson-end">
                <Coach>
                    <h2>{passed ? "Lesson finished" : "Almost there"}</h2>
                    <p>{score} of {TEST} test puzzles right without help. {passed
                        ? "The next lesson is open."
                        : `You need ${PASS}. Try some new puzzles, there is no rush.`}</p>
                    <p><b>Remember:</b> {lesson.remember}</p>
                </Coach>
                <div className="pair">
                    <button type="button" onClick={onClose}>All lessons</button>
                    {passed
                        ? following && <button type="button" className="primary" onClick={() => onOpen(following.id)}>Next lesson</button>
                        : <button type="button" className="primary" onClick={() => { setScore(null); setRound(round + 1); }}>New puzzles</button>}
                </div>
            </div>
            : active
                ? <LinePlayer key={step} {...active.part}
                    title={active.memory ? `From memory, line ${active.index + 1}` : lesson.title}
                    text={active.memory ? "Play the same moves again, now without help." : active.part.text}
                    notes={active.memory ? undefined : active.part.notes}
                    finished={active.memory ? "You know this line now." : undefined}
                    nextLabel={step < steps.length - 1 ? "Next" : "Go to the puzzles"}
                    onNext={() => setStep(step + 1)} />
                : error
                    ? <div className="row"><p className="error" role="alert">{error}</p>
                        <button type="button" onClick={() => setRound(round + 1)}>Try again</button></div>
                    : !items ? <p className="muted">Loading puzzles…</p>
                        : <PuzzleSession key={round} items={items} lastLabel="See the result"
                            heading={index => index < PRACTICE.length
                                ? `Practice ${index + 1} of ${PRACTICE.length}. Use what you just learned.`
                                : `Test ${index - PRACTICE.length + 1} of ${TEST}. Take your time, you need ${PASS} right without help.`}
                            onDone={results => {
                                const right = results.slice(-TEST).filter(Boolean).length;
                                setScore(right);
                                if (right >= PASS) updateLearning(state => ({
                                    ...state,
                                    lessons: { ...state.lessons, [lesson.id]: Math.max(right, state.lessons[lesson.id] || 0) }
                                }));
                            }} />}
    </div>;
}
