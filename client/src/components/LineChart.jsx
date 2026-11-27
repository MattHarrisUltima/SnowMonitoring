/**
 * LineChart: small SVG line chart with no chart library.
 * Swap it for Recharts, Chart.js or similar when you skin the app; the
 * props are deliberately simple.
 *
 * Props
 *   labels  string[]                     x-axis labels (one per point)
 *   series  [{ name, values: (number|null)[], className }]
 *           className sets the line colour via CSS (im-line--a, im-line--b, ...)
 *   height  number?                      px in the 760-wide viewBox (default 220)
 *   format  (n) => string                y-axis / tooltip formatter
 *
 * Hovering shows a cursor line and the values at that point in the legend.
 * null values leave a gap in the line.
 */
import React, { useState } from 'react';

const WIDTH = 760;
const PAD = { left: 56, right: 12, top: 12, bottom: 24 };
const TICKS = [0, 0.25, 0.5, 0.75, 1];

export default function LineChart({ labels, series, height = 220, format = (v) => String(Math.round(v)) }) {
    const [hover, setHover] = useState(null);

    if (!labels?.length) return <p className="im-muted">No history in this window.</p>;

    const innerW = WIDTH - PAD.left - PAD.right;
    const innerH = height - PAD.top - PAD.bottom;

    // Y scale: 0 → max of all series (+10% headroom)
    const peak = Math.max(0, ...series.flatMap((s) => s.values.filter((v) => v !== null)));
    const max = peak > 0 ? peak * 1.1 : 1;

    const x = (i) => PAD.left + (labels.length <= 1 ? 0 : (i / (labels.length - 1)) * innerW);
    const y = (v) => PAD.top + innerH - (v / max) * innerH;

    // Build an SVG path per series, starting a new segment after each gap.
    const paths = series.map((s) => {
        let d = '';
        s.values.forEach((v, i) => {
            if (v === null) return;
            const cmd = d && s.values[i - 1] !== null ? 'L' : 'M';
            d += `${cmd}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
        });
        return { name: s.name, className: s.className, d };
    });

    const onMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * WIDTH;
        const i = Math.round(((px - PAD.left) / innerW) * (labels.length - 1));
        setHover(Math.max(0, Math.min(labels.length - 1, i)));
    };

    return (
        <div className="im-chart">
            <div className="im-chart__legend">
                {series.map((s) => (
                    <span key={s.name} className="im-chart__key">
                        <i className={`im-chart__swatch ${s.className}`} /> {s.name}
                        {hover !== null && s.values[hover] !== null ? <b> {format(s.values[hover])}</b> : null}
                    </span>
                ))}
                {hover !== null ? <span className="im-muted">{labels[hover]}</span> : null}
            </div>
            <svg
                className="im-chart__svg"
                viewBox={`0 0 ${WIDTH} ${height}`}
                width="100%"
                role="img"
                aria-label={series.map((s) => s.name).join(', ')}
                onMouseMove={onMove}
                onMouseLeave={() => setHover(null)}
            >
                {TICKS.map((t) => {
                    const ty = PAD.top + innerH - t * innerH;
                    return (
                        <g key={t}>
                            <line className="im-chart__grid" x1={PAD.left} x2={WIDTH - PAD.right} y1={ty} y2={ty} />
                            <text className="im-chart__tick" x={PAD.left - 6} y={ty + 4} textAnchor="end">
                                {format(max * t)}
                            </text>
                        </g>
                    );
                })}
                {paths.map((p) => (
                    <path key={p.name} className={`im-chart__line ${p.className}`} d={p.d} />
                ))}
                {hover !== null ? (
                    <line className="im-chart__cursor" x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} />
                ) : null}
            </svg>
        </div>
    );
}
