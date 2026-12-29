import { chanceLoss, diagnose, isError, summarise, type Problem } from "./analysis";
import type { GameInfo, Position, Review, Side } from "./game";
import { outcomeFor, playerSide } from "./stats";

export interface Task {
    key: string;
    game: GameInfo;
    side: Side;
    /** Index of the weak move in the game. */
    ply: number;
    before: Position;
    played: Position;
    problem: Problem | null;
    loss: number;
}

export const problems: Record<Problem, { label: string; advice: string }> = {
    losesMaterial: {
        label: "Losing material",
        advice: "Before you move, check what your opponent can capture afterwards."
    },
    missesMaterial: {
        label: "Missing chances to win material",
        advice: "On every turn, look at checks and captures first."
    },
    allowsMate: {
        label: "Allowing checkmate",
        advice: "When your king is open, look at every check your opponent has."
    },
    missesMate: {
        label: "Missing checkmate",
        advice: "When the enemy king is exposed, look at every check before anything else."
    },
    position: {
        label: "Drifting into worse positions",
        advice: "When nothing is under attack, improve your least active piece."
    }
};

export function tasksFrom(positions: Position[], game: GameInfo, side: Side): Task[] {
    return positions.flatMap((played, ply) => {
        const before = positions[ply - 1];
        if (played.side != side || !isError(played.classification)
            || !before?.lines[0]?.moves[0] || !played.lines[0]) return [];
        return [{
            key: `${game.id}:${ply}`, game, side, ply, before, played,
            problem: diagnose(played, before),
            loss: chanceLoss(before.lines[0].evaluation, played.lines[0].evaluation, side)
        }];
    });
}

function inTimeTrouble(task: Task) {
    const base = Number(task.game.timeControl?.split("+")[0]);
    return task.played.clock != undefined && base > 0
        && task.played.clock < Math.max(10, base * 0.1);
}

const mean = (values: (number | undefined)[]) => {
    const known = values.filter(value => value != undefined);
    return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : undefined;
};

/** What the reviewed games say about one player. */
export function coachReport(reviews: Review[], username: string) {
    const own = reviews.flatMap(review => {
        const side = playerSide(review.game, username);
        return side && review.reviewedAt ? [{ review, side }] : [];
    });
    if (!own.length) return null;

    const summaries = own.map(({ review, side }) => summarise(review.positions, side));
    const tasks = own.flatMap(({ review, side }) => tasksFrom(review.positions, review.game, side));
    const lost = tasks.reduce((sum, task) => sum + task.loss, 0);

    const weaknesses = (Object.keys(problems) as Problem[]).map(id => {
        const matching = tasks.filter(task => task.problem == id);
        return {
            id, ...problems[id],
            count: matching.length,
            share: lost ? matching.reduce((sum, task) => sum + task.loss, 0) / lost : 0
        };
    }).filter(entry => entry.count).sort((a, b) => b.share - a.share);

    // Most of the training is about the biggest weakness, worst mistakes first
    const rank = new Map(weaknesses.map((entry, index) => [entry.id, index]));
    const training = [...tasks].sort((a, b) =>
        (rank.get(a.problem!) ?? 9) - (rank.get(b.problem!) ?? 9) || b.loss - a.loss);

    return {
        games: own.length,
        wins: own.filter(({ review, side }) => outcomeFor(review.game.result, side) == "win").length,
        accuracy: mean(summaries.map(summary => summary.accuracy)),
        errorsPerGame: tasks.length / own.length,
        phases: summaries[0].phases.map(({ name }, index) => ({
            name, accuracy: mean(summaries.map(summary => summary.phases[index].accuracy))
        })),
        timeTrouble: tasks.filter(inTimeTrouble).length,
        errors: tasks.length,
        weaknesses,
        training
    };
}

export type CoachReport = NonNullable<ReturnType<typeof coachReport>>;
