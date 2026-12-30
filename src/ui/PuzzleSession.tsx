import { useState } from "react";
import { sideToMove } from "../lib/analysis";
import { afterPuzzle, topics, updateLearning, type Item } from "../lib/learn";
import { LinePlayer } from "./LinePlayer";

/** Puzzles one after another. Every one counts for the puzzle level. */
export function PuzzleSession({ items, heading, lastLabel, onDone }: {
    items: Item[];
    heading: (index: number) => string;
    lastLabel: string;
    onDone: (results: boolean[]) => void;
}) {
    const [results, setResults] = useState<boolean[]>([]);
    const [index, setIndex] = useState(0);
    const { puzzle, topic } = items[index];
    // The opponent moves first, so the learner has the other colour
    const player = sideToMove(puzzle.fen) == "white" ? "Black" : "White";

    return <LinePlayer key={`${index}-${puzzle.id}`} title={`Find the best move for ${player}`}
        text={heading(index)} fen={puzzle.fen} moves={puzzle.moves} opponentFirst
        finished={`${topics[topic]}, puzzle rating ${puzzle.rating}.${results[index] == false
            ? " This one comes back tomorrow, so you can solve it without help." : ""}`}
        nextLabel={index < items.length - 1 ? "Next puzzle" : lastLabel}
        onFinish={clean => {
            // The effect can run twice in development
            if (results[index] != undefined) return;
            setResults([...results, clean]);
            updateLearning(state => afterPuzzle(state, puzzle, topic, clean));
        }}
        onNext={() => index < items.length - 1 ? setIndex(index + 1) : onDone(results)}>
        <div className="dots" role="img" aria-label={`Puzzle ${index + 1} of ${items.length}`}>
            {items.map((item, number) => <i key={item.puzzle.id} className={results[number] == undefined
                ? number == index ? "now" : "" : results[number] ? "right" : "missed"} />)}</div>
    </LinePlayer>;
}
