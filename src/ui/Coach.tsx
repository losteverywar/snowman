import type { ReactNode } from "react";
import { defaultPieces } from "react-chessboard";
import type { Classification } from "@/constants/Classification";
import { ratingOf } from "../lib/analysis";

/** The coach's voice: a carved knight beside a light card. */
export function Coach({ rating, children }: { rating?: Classification; children: ReactNode }) {
    const Knight = defaultPieces.wN;
    return <div className="coach" aria-live="polite">
        <div className="coach-piece" aria-hidden="true"
            style={{ background: ratingOf(rating)?.colour }}><Knight /></div>
        <div className="coach-text">{children}</div>
    </div>;
}
