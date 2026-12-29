import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Chess, type Move, type Square } from "chess.js";
import { Chessboard, defaultPieces } from "react-chessboard";
import type { Classification } from "@/constants/Classification";
import { ratingOf } from "../lib/analysis";
import { boards, useSettings } from "../lib/store";
import type { Side } from "../lib/game";
import { Badge } from "./Badge";

interface Props {
    fen: string;
    side: Side;
    lastMove?: string;
    classification?: Classification;
    arrow?: string;
    hint?: string;
    locked?: boolean;
    onMove: (move: Move) => void;
}

const promotions = ["q", "r", "b", "n"] as const;
const promotionNames = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" };

export function Board(props: Props) {
    const { fen, side, lastMove, classification, arrow, hint, locked, onMove } = props;
    const settings = useSettings();
    const theme = boards[settings.board];
    const [selected, setSelected] = useState<string | null>(null);
    const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);

    useEffect(() => {
        setSelected(null);
        setPromotion(null);
    }, [fen]);

    const board = useMemo(() => new Chess(fen), [fen]);
    const targets = useMemo(
        () => selected ? board.moves({ square: selected as Square, verbose: true }) : [],
        [board, selected]
    );

    function attempt(from: string, to: string, piece?: string): boolean {
        if (locked) return false;
        const legal = board.moves({ square: from as Square, verbose: true })
            .filter(move => move.to == to);
        if (!legal.length) return false;
        if (legal[0].promotion && !piece) {
            setPromotion({ from, to });
            return false;
        }
        onMove(new Chess(fen).move({ from, to, promotion: piece }));
        return true;
    }

    function clickSquare(square: string) {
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
        tint(lastMove.slice(0, 2), colour + "77");
        tint(lastMove.slice(2, 4), colour + "99");
    }
    if (hint) tint(hint, "#6f9fd0aa");
    if (selected) tint(selected, "#6f9fd099");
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
            left: `${Math.min(97, (column + 1) * 12.5 - 1.5)}%`,
            top: `${Math.max(3, row * 12.5 + 1.5)}%`
        };
    })();

    return <div className="board">
        <Chessboard options={{
            id: "review",
            position: fen,
            boardOrientation: side,
            allowDragging: !locked,
            allowDragOffBoard: false,
            canDragPiece: ({ piece }) => piece.pieceType[0] == board.turn(),
            onPieceDrop: ({ sourceSquare, targetSquare }) =>
                !!targetSquare && attempt(sourceSquare, targetSquare),
            onSquareClick: ({ square }) => clickSquare(square),
            arrows: arrow
                ? [{ startSquare: arrow.slice(0, 2), endSquare: arrow.slice(2, 4), color: "#5f9e3f" }]
                : [],
            squareStyles: styles,
            lightSquareStyle: { backgroundColor: theme.light },
            darkSquareStyle: { backgroundColor: theme.dark },
            lightSquareNotationStyle: { color: theme.dark },
            darkSquareNotationStyle: { color: theme.light },
            animationDurationInMs: 180
        }} />
        {badge && <span className="board-badge" style={badge}>
            <Badge id={classification!} size={30} />
        </span>}
        {promotion && <div className="promotion" role="dialog" aria-label="Choose a piece">
            {promotions.map(piece => {
                const Piece = defaultPieces[`${board.turn()}${piece.toUpperCase()}`];
                return <button type="button" key={piece} aria-label={promotionNames[piece]}
                    onClick={() => attempt(promotion.from, promotion.to, piece)}>
                    <Piece />
                </button>;
            })}
        </div>}
    </div>;
}
