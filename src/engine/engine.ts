import { Chess } from "chess.js";
import type { EngineLine } from "@/types/game/position/EngineLine";
import EngineVersion from "@/constants/EngineVersion";

export interface SearchOptions {
    depth: number;
    lines: number;
    onUpdate?: (lines: EngineLine[]) => void;
    signal?: AbortSignal;
}

const PV_LENGTH = 10;

/** Positions with no legal moves are scored without asking the engine. */
export function terminalLines(fen: string): EngineLine[] | null {
    const board = new Chess(fen);
    if (board.moves().length > 0) return null;

    return [{
        evaluation: board.isCheckmate()
            ? { type: "mate", value: 0 }
            : { type: "centipawn", value: 0 },
        source: EngineVersion.STOCKFISH_17_LITE,
        depth: 0,
        index: 1,
        moves: []
    }];
}

/** Parses one UCI "info" message. Scores are returned from White's view. */
export function parseInfo(message: string, fen: string): EngineLine | null {
    const depth = message.match(/^info depth (\d+)/)?.[1];
    const score = message.match(/ score (cp|mate) (-?\d+)/);
    const pv = message.match(/ pv (.+)/)?.[1];

    // Bound scores are unfinished searches and are not exact
    if (!depth || !score || !pv || / (lower|upper)bound/.test(message)) return null;

    const board = new Chess(fen);
    const sign = board.turn() == "b" ? -1 : 1;
    const moves: EngineLine["moves"] = [];

    for (const uci of pv.trim().split(" ").slice(0, PV_LENGTH)) {
        try {
            moves.push({ uci, san: board.move(uci).san });
        } catch {
            break;
        }
    }

    return {
        depth: Number(depth),
        index: Number(message.match(/ multipv (\d+)/)?.[1] || 1),
        source: EngineVersion.STOCKFISH_17_LITE,
        evaluation: {
            type: score[1] == "cp" ? "centipawn" : "mate",
            value: Number(score[2]) * sign
        },
        moves
    };
}

/** A Stockfish worker that runs one search at a time, in order. */
export class Engine {
    private worker = new Worker(
        new URL("engine/stockfish-17-lite-single.js", document.baseURI)
    );
    private queue: Promise<unknown>;

    constructor() {
        this.queue = this.command("uci", "uciok");
        this.queue.catch(() => {});
    }

    private command(
        text: string,
        until: string,
        onMessage?: (message: string) => void
    ) {
        return new Promise<void>((resolve, reject) => {
            const finish = () => {
                this.worker.removeEventListener("message", listen);
                this.worker.removeEventListener("error", fail);
            };
            const listen = (event: MessageEvent) => {
                const message = String(event.data);
                onMessage?.(message);
                if (message.startsWith(until)) {
                    finish();
                    resolve();
                }
            };
            const fail = () => {
                finish();
                reject(new Error("The chess engine could not start."));
            };

            this.worker.addEventListener("message", listen);
            this.worker.addEventListener("error", fail);
            this.worker.postMessage(text);
        });
    }

    search(fen: string, options: SearchOptions): Promise<EngineLine[]> {
        const result = this.queue.then(() => this.run(fen, options));
        this.queue = result.catch(() => {});
        return result;
    }

    private async run(fen: string, options: SearchOptions) {
        const terminal = terminalLines(fen);
        if (terminal) {
            if (!options.signal?.aborted) options.onUpdate?.(terminal);
            return terminal;
        }
        if (options.signal?.aborted) return [];

        const wanted = Math.min(options.lines, new Chess(fen).moves().length);
        const byDepth = new Map<number, EngineLine[]>();
        let best: EngineLine[] = [];

        const stop = () => this.worker.postMessage("stop");
        options.signal?.addEventListener("abort", stop);

        this.worker.postMessage(`setoption name MultiPV value ${options.lines}`);
        this.worker.postMessage(`position fen ${fen}`);

        try {
            await this.command(`go depth ${options.depth}`, "bestmove", message => {
                const line = parseInfo(message, fen);
                if (!line) return;

                const set = byDepth.get(line.depth) || [];
                set[line.index - 1] = line;
                byDepth.set(line.depth, set);

                // Only use a depth once every line has reached it
                if (set.filter(Boolean).length == wanted) {
                    best = [...set];
                    if (!options.signal?.aborted) options.onUpdate?.(best);
                }
            });
        } finally {
            options.signal?.removeEventListener("abort", stop);
        }

        return best;
    }

    terminate() {
        this.worker.terminate();
    }
}
