import type { ReactNode } from "react";
import { ArrowRight, BookOpen, Check, CheckCheck, Star } from "lucide-react";
import { Classification as C } from "@/constants/Classification";
import { ratingOf } from "../lib/analysis";

const icons: Partial<Record<C, (size: number) => ReactNode>> = {
    [C.THEORY]: size => <BookOpen size={size} strokeWidth={2.6} />,
    [C.BEST]: size => <Star size={size} fill="currentColor" strokeWidth={0} />,
    [C.EXCELLENT]: size => <CheckCheck size={size} strokeWidth={3} />,
    [C.OKAY]: size => <Check size={size} strokeWidth={3.4} />,
    [C.FORCED]: size => <ArrowRight size={size} strokeWidth={3} />
};

export function Badge({ id, size = 24 }: { id: C; size?: number }) {
    const rating = ratingOf(id);
    if (!rating) return null;
    return <span className="badge" role="img" aria-label={rating.label} title={rating.label}
        style={{ background: rating.colour, width: size, height: size, fontSize: size * 0.66, borderRadius: size * 0.24 }}>
        {icons[id]?.(size * 0.68) || rating.glyph}
    </span>;
}
