import type { Classification } from "@/constants/Classification";
import { ratingOf } from "../lib/analysis";

export function Badge({ id, size = 20 }: { id: Classification; size?: number }) {
    const rating = ratingOf(id);
    if (!rating) return null;
    return <span className="badge" role="img" aria-label={rating.label} title={rating.label}
        style={{ background: rating.colour, width: size, height: size, fontSize: size * 0.58 }}>
        {rating.glyph}
    </span>;
}
