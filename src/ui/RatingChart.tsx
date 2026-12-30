import { useEffect, useRef, useState } from "react";
import { dayKey } from "../lib/stats";
import { formatDate } from "./Games";

interface Point { date: Date; rating: number }

const HEIGHT = 230;
const TOP = 16;
const BOTTOM = 30;

/** Rating at the end of each day. Touch or point to read a value. */
export function RatingChart({ series, label }: { series: Point[]; label: string }) {
    const box = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(340);
    const [active, setActive] = useState<number | null>(null);

    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(box.current!);
        return () => observer.disconnect();
    }, []);

    const days = [...new Map(series.map(point => [dayKey(point.date), point])).values()];
    const low = Math.min(...days.map(point => point.rating));
    const high = Math.max(...days.map(point => point.rating));
    const step = [10, 25, 50, 100, 200, 500].find(size => (high - low) / size <= 4) || 1000;
    const floor = Math.floor((low - 1) / step) * step;
    const ceiling = Math.ceil((high + 1) / step) * step;
    const ticks = Array.from({ length: (ceiling - floor) / step + 1 }, (_, index) => floor + index * step);

    const left = 42;
    const right = 14;
    const first = +days[0].date;
    const span = +days[days.length - 1].date - first || 1;
    const x = (point: Point) => days.length == 1
        ? (left + width - right) / 2
        : left + (+point.date - first) / span * (width - left - right);
    const y = (rating: number) =>
        TOP + (ceiling - rating) / (ceiling - floor) * (HEIGHT - TOP - BOTTOM);

    const path = days.map(point => `${x(point).toFixed(1)},${y(point.rating).toFixed(1)}`).join(" ");
    const shown = days[Math.min(active ?? days.length - 1, days.length - 1)];

    function pick(clientX: number) {
        const position = clientX - box.current!.getBoundingClientRect().left;
        let nearest = 0;
        days.forEach((point, index) => {
            if (Math.abs(x(point) - position) < Math.abs(x(days[nearest]) - position)) nearest = index;
        });
        setActive(nearest);
    }

    return <div className="chart" ref={box}>
        <p className="chart-read"><b>{shown.rating}</b> {formatDate(shown.date)}</p>
        <svg width={width} height={HEIGHT} role="img"
            aria-label={`${label} rating from ${days[0].rating} to ${days[days.length - 1].rating}, highest ${high}`}
            onPointerMove={event => pick(event.clientX)} onPointerDown={event => pick(event.clientX)}
            onPointerLeave={() => setActive(null)}>
            {ticks.map(tick => <g key={tick}>
                <line className="grid" x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} />
                <text x={left - 8} y={y(tick) + 4} textAnchor="end">{tick}</text>
            </g>)}
            {days.length > 1 && <>
                <polygon className="area" points={`${x(days[0])},${HEIGHT - BOTTOM} ${path} ${x(days[days.length - 1])},${HEIGHT - BOTTOM}`} />
                <polyline className="line" points={path} />
            </>}
            {active != null && <line className="cross" x1={x(shown)} x2={x(shown)} y1={TOP} y2={HEIGHT - BOTTOM} />}
            <circle className="dot" cx={x(shown)} cy={y(shown.rating)} r="5" />
            <text x={left} y={HEIGHT - 8}>{formatDate(days[0].date)}</text>
            {days.length > 1 && <text x={width - right} y={HEIGHT - 8} textAnchor="end">{formatDate(days[days.length - 1].date)}</text>}
        </svg>
    </div>;
}
