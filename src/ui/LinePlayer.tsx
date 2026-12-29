import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Chess, type Move } from "chess.js";
import { Lightbulb } from "lucide-react";
import { sideToMove } from "../lib/analysis";
import { playMoveSound } from "../lib/sound";
import { useSettings } from "../lib/store";
import { Board, type Arrow } from "./Board";
import { Coach } from "./Coach";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

interface Props {
    title: string;
    text: string;
    fen?: string;
    moves?: string;
    opponentFirst?: boolean;
    notes?: string[];
    also?: string[];
    arrows?: string[];
    /** Said when the line is finished; the last note is used if left out. */
    finished?: string;
    nextLabel: string;
    /** `clean` means no wrong move, hint or answer. */
    onFinish?: (clean: boolean) => void;
    onNext: () => void;
    children?: ReactNode;
}

/** The learner plays one side of a line, and the board answers. */
export function LinePlayer(props: Props) {
    const { title, text, fen = START, opponentFirst = false, notes, also, finished } = props;
    const { sound, speed } = useSettings();
    const line = useMemo(() => {
        const board = new Chess(fen);
        return (props.moves?.split(" ") || []).map(move => board.move(move));
    }, [fen, props.moves]);

    const [index, setIndex] = useState(0);
    const [wrong, setWrong] = useState("");
    const [help, setHelp] = useState<"" | "hint" | "answer">("");
    /** A different good move at the end of the line. */
    const [other, setOther] = useState<Move | null>(null);
    const clean = useRef(true);

    const done = index >= line.length;
    const own = !done && (index % 2 == 0) != opponentFirst;
    const first = sideToMove(fen);
    const side = opponentFirst ? (first == "white" ? "black" : "white") : first;
    const last = index > 0 ? (done && other) || line[index - 1] : undefined;
    const position = last?.after || fen;

    // The other side answers after a short pause
    useEffect(() => {
        if (own || done) return;
        const timer = setTimeout(() => {
            if (sound) playMoveSound(line[index].san);
            setIndex(index + 1);
        }, (index ? 650 : 500) + speed);
        return () => clearTimeout(timer);
    }, [own, done, index, line, sound, speed]);

    const finish = useRef(props.onFinish);
    finish.current = props.onFinish;
    useEffect(() => {
        if (done && line.length) finish.current?.(clean.current);
    }, [done, line]);

    const onMove = useCallback((move: Move) => {
        const wanted = line[index];
        const final = index == line.length - 1;
        const right = move.lan == wanted.lan || (final && also?.includes(move.san)) || move.san.includes("#");
        if (sound) playMoveSound(move.san);
        if (!right) {
            clean.current = false;
            return setWrong(move.san);
        }
        setWrong("");
        setHelp("");
        if (move.lan != wanted.lan) setOther(move);
        setIndex(move.san.includes("#") ? line.length : index + 1);
    }, [line, index, also, sound]);

    const wanted = own ? line[index] : undefined;
    const played = Math.floor((index + (opponentFirst ? 0 : 1)) / 2);
    const note = played > 0 ? notes?.[done ? notes.length - 1 : played - 1] : undefined;
    const arrows = useMemo<Arrow[]>(() => help == "answer" && wanted
        ? [{ uci: wanted.lan, kind: "best" }]
        : !index && props.arrows ? props.arrows.map(uci => ({ uci, kind: "second" })) : [],
        [help, wanted, index, props.arrows]);

    const message = wrong
        ? `${wrong} isn't the move here. Look again, or take a hint.`
        : help == "answer" && wanted ? `The move is ${wanted.san}. Play it to go on.`
        : help == "hint" ? "Move the highlighted piece."
        : done && line.length && finished ? finished
        : note || text;

    return <div className="trainer">
        <div className="trainer-text">
            <Coach>
                <h2>{wrong ? "Not this one" : done && line.length ? "Well done" : title}</h2>
                <p>{message}</p>
                {note && own && !wrong && !help && <p><b>Your move.</b></p>}
            </Coach>
        </div>
        <div className="trainer-board">
            <Board fen={position} side={side} lastMove={last?.lan} arrows={arrows}
                hint={help == "hint" ? wanted?.from : undefined} locked={!own} onMove={onMove} />
        </div>
        <div className="trainer-side">
            <div className="pair">
                {done
                    ? <button type="button" className="primary" onClick={props.onNext}>{props.nextLabel}</button>
                    : <>
                        <button type="button" disabled={!own || !!help} onClick={() => {
                            clean.current = false;
                            setWrong("");
                            setHelp("hint");
                        }}><Lightbulb size={19} /> Hint</button>
                        <button type="button" disabled={!own || help == "answer"} onClick={() => {
                            clean.current = false;
                            setWrong("");
                            setHelp("answer");
                        }}>Show move</button>
                    </>}
            </div>
            {props.children}
        </div>
    </div>;
}
