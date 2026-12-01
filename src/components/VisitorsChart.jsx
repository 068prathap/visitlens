'use client';

import { useState } from 'react';

const W = 1000;
const H = 220;
const PAD = { top: 10, right: 0, bottom: 26, left: 34 };

function niceMax(v) {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow * 4 >= v) * pow;
  return step * 4;
}

function label(key, hourly) {
  if (hourly) return key.slice(11, 16);
  const d = new Date(`${key}T00:00:00`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function VisitorsChart({ series, hourly }) {
  const [hover, setHover] = useState(null);
  const max = niceMax(Math.max(...series.map((d) => d.visitors), 0));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / series.length;
  const gap = Math.max(2, Math.min(slot * 0.25, 10));
  const bw = Math.max(1, slot - gap);
  const y = (v) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i);
  const every = Math.ceil(series.length / (hourly ? 8 : 10));

  const bar = (x, top, w) => {
    const h = PAD.top + innerH - top;
    if (h <= 0) return '';
    const r = Math.min(4, w / 2, h);
    const b = PAD.top + innerH;
    return `M${x},${b}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${b}Z`;
  };

  const h = hover != null ? series[hover] : null;

  return (
    <div className="chartBox">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Visitors over time" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="gridline" x1={PAD.left} x2={W} y1={y(t)} y2={y(t)} vectorEffect="non-scaling-stroke" />
          </g>
        ))}
        {series.map((d, i) => (
          <path key={d.key} className={`bar${hover != null && hover !== i ? ' dim' : ''}`} d={bar(PAD.left + i * slot + gap / 2, y(d.visitors), bw)} />
        ))}
        {series.map((d, i) => (
          <rect key={d.key} className="hit" x={PAD.left + i * slot} y={PAD.top} width={slot} height={innerH}
            onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
        ))}
      </svg>
      <div className="axisLayer" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} className="yTick" style={{ top: `${(y(t) / H) * 100}%` }}>{t >= 1000 ? `${t / 1000}k` : t}</span>
        ))}
        {series.map((d, i) =>
          i % every === 0 ? (
            <span key={d.key} className="xTick" style={{ left: `${((PAD.left + i * slot + slot / 2) / W) * 100}%` }}>{label(d.key, hourly)}</span>
          ) : null
        )}
        {h && (
          <div
            className="tip"
            style={{
              left: `${((PAD.left + hover * slot + slot / 2) / W) * 100}%`,
              top: `${(y(h.visitors) / H) * 100}%`,
              transform: `translate(${hover < series.length * 0.2 ? '-15%' : hover > series.length * 0.8 ? '-85%' : '-50%'}, calc(-100% - 6px))`,
            }}
          >
            <b>{hourly ? `${label(h.key, true)}` : new Date(`${h.key}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</b>
            {h.visitors.toLocaleString('en-US')} visitors · {h.pageviews.toLocaleString('en-US')} page views
          </div>
        )}
      </div>
      <table className="srOnly">
        <caption>Visitors and page views</caption>
        <tbody>
          {series.map((d) => (
            <tr key={d.key}><th scope="row">{d.key}</th><td>{d.visitors} visitors</td><td>{d.pageviews} page views</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
