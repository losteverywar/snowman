import { ChevronRight, Mail, Rabbit, Timer, Zap } from "lucide-react";
import { formatTimeControl } from "../lib/chesscom";
import type { GameInfo, Review } from "../lib/game";
import { summarise } from "../lib/analysis";
import { moveCount, outcomeFor, playerSide } from "../lib/stats";

const icons = { bullet: Rabbit, blitz: Zap, rapid: Timer, daily: Mail };
const letters = { win: "W", draw: "D", loss: "L" };
const words = { win: "Won", draw: "Drawn", loss: "Lost" };

export function GameRow({ game, username, review, onOpen }: {
    game: GameInfo;
    username: string;
    review?: Review;
    onOpen: (game: GameInfo) => void;
}) {
    const side = playerSide(game, username);
    const outcome = side && outcomeFor(game.result, side);
    const opponent = side == "white" ? game.black : game.white;
    const accuracy = review && summarise(review.positions, side || "white").accuracy;
    const Icon = icons[game.timeClass as keyof typeof icons];
    const moves = moveCount(game);

    return <button type="button" className="game" onClick={() => onOpen(game)}>
        <span className={`outcome ${outcome || ""}`} title={outcome ? words[outcome] : undefined}>
            {outcome ? letters[outcome] : "–"}</span>
        <span className="game-main">
            <span className="game-name">
                {side && <i className={`stone ${side == "white" ? "black" : "white"}`} />}
                <b>{side ? opponent.name : `${game.white.name} vs ${game.black.name}`}</b>
                {side && opponent.rating && <small>{opponent.rating}</small>}
            </span>
            <span className="game-detail">
                {Icon && <Icon size={15} />}
                <span>{[formatTimeControl(game.timeControl), game.opening || review?.positions.at(-1)?.opening]
                    .filter(Boolean).join(", ") || "Unknown opening"}</span>
            </span>
        </span>
        <span className="game-end">
            {accuracy != undefined
                ? <b className="accuracy-chip">{accuracy.toFixed(1)}</b>
                : <b className="todo">Review</b>}
            <small>{moves ? `${moves} moves` : ""}</small>
        </span>
        <ChevronRight size={18} className="chevron" />
    </button>;
}
