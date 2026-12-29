import { Engine } from "./engine";
import { buildPositions, type GameInfo, type Position, type Review } from "../lib/game";
import type { StateTreeNode } from "@/types/game/position/StateTreeNode";
import { PieceColour } from "@/constants/PieceColour";
import { getGameAnalysis } from "@/lib/reporter/report";

/** Rates every move, using WintrChess's reporter on evaluated positions. */
export function classifyPositions(positions: Position[]): Position[] {
    const nodes: StateTreeNode[] = [];

    positions.forEach((position, index) => {
        const node: StateTreeNode = {
            id: String(index),
            mainline: true,
            children: [],
            parent: nodes[index - 1],
            state: {
                fen: position.fen,
                engineLines: position.lines,
                move: position.san && position.uci
                    ? { san: position.san, uci: position.uci }
                    : undefined,
                moveColour: position.side == "white"
                    ? PieceColour.WHITE
                    : position.side && PieceColour.BLACK
            }
        };
        nodes[index - 1]?.children.push(node);
        nodes.push(node);
    });

    getGameAnalysis(nodes[0]);

    let opening: string | undefined;

    return positions.map((position, index) => {
        const { state } = nodes[index];
        opening = state.opening || opening;

        return {
            ...position,
            classification: state.classification,
            accuracy: state.accuracy == undefined
                ? undefined
                : Math.min(100, Math.max(0, state.accuracy)),
            opening
        };
    });
}

/** Evaluates all positions, sharing the work between several engines. */
export async function reviewGame(
    game: GameInfo,
    depth: number,
    onProgress: (done: number, total: number) => void,
    signal: AbortSignal
): Promise<Review> {
    const positions = buildPositions(game.pgn);
    const workerCount = Math.min(
        4, positions.length, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)
    );
    const engines = Array.from({ length: workerCount }, () => new Engine());

    let next = 0;
    let done = 0;

    try {
        await Promise.all(engines.map(async engine => {
            while (next < positions.length && !signal.aborted) {
                const position = positions[next++];
                position.lines = await engine.search(position.fen, {
                    depth, lines: 2, signal
                });
                if (!signal.aborted) onProgress(++done, positions.length);
            }
        }));
    } finally {
        engines.forEach(engine => engine.terminate());
    }

    signal.throwIfAborted();

    return {
        game,
        positions: classifyPositions(positions),
        depth,
        reviewedAt: new Date().toISOString()
    };
}
