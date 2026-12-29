import { total, winRate, type Tally } from "../lib/stats";

/** Won, drawn and lost as one bar, with the numbers written out. */
export function TallyBar({ name, tally }: { name: string; tally: Tally }) {
    const games = total(tally);
    return <div className="tally">
        <p><b>{name}</b><span>{games == 1 ? "1 game" : `${games.toLocaleString("en-GB")} games`}{games > 0 && `, ${winRate(tally)}% won`}</span></p>
        <div className="tally-bar" role="img" aria-label={`${tally.win} won, ${tally.draw} drawn, ${tally.loss} lost`}>
            {(["win", "draw", "loss"] as const).map(key => tally[key] > 0 &&
                <i key={key} className={key} style={{ flexGrow: tally[key] }} title={`${tally[key]} ${{ win: "won", draw: "drawn", loss: "lost" }[key]}`} />)}
        </div>
        <small>{tally.win} won, {tally.draw} drawn, {tally.loss} lost</small>
    </div>;
}
