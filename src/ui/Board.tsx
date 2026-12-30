import { memo, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Chess, type Move, type Square } from "chess.js";
import { Chessboard, defaultPieces } from "react-chessboard";
import type { Classification } from "@/constants/Classification";
import { ratingOf } from "../lib/analysis";
import { boards, useSettings } from "../lib/store";
import type { Side } from "../lib/game";
import { Badge } from "./Badge";

export interface Arrow { uci: string; kind: "best" | "second" }

interface Props {
    fen: string;
    side: Side;
    lastMove?: string;
    classification?: Classification;
    arrows?: Arrow[];
    hint?: string;
    locked?: boolean;
    /** Taps draw arrows instead of moving pieces. */
    drawing?: boolean;
    onMove: (move: Move) => void;
}

const arrowColours = { best: "#4f9a2f", second: "#3f7fc0", drawn: "#e08a1e" };
const promotions = ["q", "r", "b", "n"] as const;
const promotionNames = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" };

export const Board = memo(function Board(props: Props) {
    const { fen, side, lastMove, classification, arrows = [], hint, locked, drawing, onMove } = props;
    const settings = useSettings();
    const theme = boards[settings.board];
    const [selected, setSelected] = useState<string | null>(null);
    const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
    const [drawn, setDrawn] = useState<string[]>([]);

    useEffect(() => {
        setSelected(null);
        setPromotion(null);
        setDrawn([]);
    }, [fen]);
    useEffect(() => setSelected(null), [drawing]);

    const board = useMemo(() => new Chess(fen), [fen]);
    const targets = useMemo(
        () => selected && !drawing ? board.moves({ square: selected as Square, verbose: true }) : [],
        [board, selected, drawing]
    );

    function attempt(from: string, to: string, piece?: string): boolean {
        if (locked || drawing) return false;
        const legal = board.moves({ square: from as Square, verbose: true })
            .filter(move => move.to == to);
        if (!legal.length) return false;
        if (legal[0].promotion && !piece) {
            setPromotion({ from, to });
            return false;
        }
        setSelected(null);
        onMove(new Chess(fen).move({ from, to, promotion: piece }));
        return true;
    }

    function clickSquare(square: string) {
        if (drawing) {
            if (!selected) return setSelected(square);
            const arrow = selected + square;
            setSelected(null);
            if (selected != square) setDrawn(list => list.includes(arrow)
                ? list.filter(entry => entry != arrow) : [...list, arrow]);
            return;
        }
        if (locked) return;
        if (selected && attempt(selected, square)) return;
        const piece = board.get(square as Square);
        setSelected(piece?.color == board.turn() && square != selected ? square : null);
    }

    const colour = ratingOf(classification)?.colour || "#d9b45a";
    const styles: Record<string, CSSProperties> = {};
    const tint = (square: string, value: string) => {
        styles[square] = { ...styles[square], boxShadow: `inset 0 0 0 100vmax ${value}` };
    };

    if (lastMove) {
        tint(lastMove.slice(0, 2), colour + "70");
        tint(lastMove.slice(2, 4), colour + "94");
    }
    if (hint) tint(hint, "#5486bdb0");
    if (selected) tint(selected, drawing ? "#e08a1eb0" : "#5486bda0");
    for (const move of targets) {
        styles[move.to] = {
            ...styles[move.to],
            backgroundImage: move.captured
                ? "radial-gradient(circle, transparent 58%, #1715136b 60%)"
                : "radial-gradient(circle, #1715136b 17%, transparent 19%)"
        };
    }

    const badge = lastMove && classification && (() => {
        const file = lastMove.charCodeAt(2) - 97;
        const rank = Number(lastMove[3]) - 1;
        const column = side == "white" ? file : 7 - file;
        const row = side == "white" ? 7 - rank : rank;
        return {
            left: `${Math.min(96.5, (column + 1) * 12.5 - 1.2)}%`,
            top: `${Math.max(3.5, row * 12.5 + 1.2)}%`
        };
    })();

    // A drawn arrow replaces a suggestion between the same two squares
    const shown = [
        ...arrows.filter(arrow => !drawn.includes(arrow.uci.slice(0, 4)))
            .map(arrow => ({ uci: arrow.uci, color: arrowColours[arrow.kind] })),
        ...drawn.map(uci => ({ uci, color: arrowColours.drawn }))
    ].map(({ uci, color }) => ({ startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color }));

    return <div className={drawing ? "board drawing" : "board"}>
        <Chessboard options={{
            id: "board",
            position: fen,
            boardOrientation: side,
            allowDragging: !locked && !drawing,
            allowDragOffBoard: false,
            canDragPiece: ({ piece }) => piece.pieceType[0] == board.turn(),
            onPieceDrop: ({ sourceSquare, targetSquare }) =>
                !!targetSquare && attempt(sourceSquare, targetSquare),
            onSquareClick: ({ square }) => clickSquare(square),
            arrows: shown,
            squareStyles: styles,
            showNotation: settings.coordinates,
            lightSquareStyle: { backgroundColor: theme.light },
            darkSquareStyle: { backgroundColor: theme.dark },
            lightSquareNotationStyle: { color: theme.dark },
            darkSquareNotationStyle: { color: theme.light },
            animationDurationInMs: settings.speed || 1,
            showAnimations: settings.speed > 0
        }} />
        {badge && <span className="board-badge" key={fen}
            style={{ ...badge, animationDelay: `${settings.speed * 0.7}ms` }}>
            <Badge id={classification!} size={28} />
        </span>}
        {promotion && <div className="promotion" role="dialog" aria-label="Choose a piece">
            {promotions.map(piece => {
                const Piece = defaultPieces[`${board.turn()}${piece.toUpperCase()}`];
                return <button type="button" key={piece} aria-label={promotionNames[piece]}
                    onClick={() => attempt(promotion.from, promotion.to, piece)}><Piece /></button>;
            })}
        </div>}
    </div>;
});
