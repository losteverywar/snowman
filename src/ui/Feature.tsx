import type { ReactNode } from "react";
import { defaultPieces } from "react-chessboard";
import { boards, useSettings } from "../lib/store";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";

/** A still picture of a position. */
export function MiniBoard({ fen = START, flipped = false }: { fen?: string; flipped?: boolean }) {
    const theme = boards[useSettings().board];
    const squares = fen.split(" ")[0].replaceAll("/", "").replace(/\d/g, count => " ".repeat(Number(count))).split("");
    if (flipped) squares.reverse();
    return <div className="mini-board" aria-hidden="true">{squares.map((piece, index) => {
        const Piece = piece != " " && defaultPieces[(piece < "a" ? "w" : "b") + piece.toUpperCase()];
        return <span key={index} style={{ background: (index + (index >> 3)) % 2 ? theme.dark : theme.light }}>
            {Piece && <Piece />}</span>;
    })}</div>;
}

/** The one thing to do next: a position, a few words and a button. */
export function Feature({ fen, flipped, children }: { fen?: string; flipped?: boolean; children: ReactNode }) {
    return <section className="feature">
        <MiniBoard fen={fen} flipped={flipped} />
        <div className="feature-text">{children}</div>
    </section>;
}
