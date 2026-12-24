import type { ComponentChildren } from 'preact';
import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { type Column, type Place, sunPosition } from '../../core/index.ts';
import { curtain, lying, standing, sunAside } from '../figure.ts';

const wideQuery = () => window.matchMedia('(min-width: 1000px)');

export function useWide(): boolean {
  const [wide, set] = useState(() => wideQuery().matches);
  useEffect(() => {
    const q = wideQuery();
    const on = () => set(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return wide;
}

interface Frame {
  width: number;
  height: number;
  /** Side margins of the 24 hours. On a wide screen the rows below use the same ones, in style.css. */
  left: number;
  right: number;
  /** Height of the ground line, and of the person standing on it. */
  ground: number;
  tall: number;
  /** Label every hour, every third, or with 0 none. */
  every: number;
}
const PHONE = { height: 216, left: 16, right: 16, ground: 166, tall: 72, every: 3 };
const WIDE = { height: 298, left: 344, right: 24, ground: 228, tall: 96, every: 1 };
export const PAPER: Frame = {
  ...WIDE,
  width: 1000,
  height: 112,
  left: 160,
  right: 0,
  ground: 96,
  tall: 44,
  every: 0,
};

interface Day {
  place: Place;
  columns: Column[];
  /** The moment the person stands in. */
  at: number;
  label: string;
}

/** One day as a shadow: midnight to midnight, computed from the sun's real position. */
export function Drawing({ place, columns, at, label, frame }: Day & { frame: Frame }) {
  const clip = useId();
  const { width, height, left, right, ground, tall, every } = frame;
  const start = columns[0]?.startUtc ?? 0;
  const end = columns.at(-1)?.endUtc ?? start + 864e5;
  const x = (utc: number) => left + ((utc - start) / (end - start)) * (width - left - right);

  const dark = useMemo(() => {
    const depth = (t: number) =>
      (ground * curtain(sunPosition(t, place.lat, place.lon).elevation)).toFixed(1);
    const points: string[] = [];
    for (let t = start; t <= end; t += 3e5) points.push(`${x(t).toFixed(1)} ${depth(t)}`);
    return `M0 0V${depth(start)}L${points.join('L')}H${width}V0Z`;
  }, [start, end, width, ground, left, right, place.lat, place.lon]);

  const sun = sunPosition(at, place.lat, place.lon);
  const [up, radius] = [(sun.elevation / 90) * (ground - 18), tall / 5.4];
  const chosen = columns.findIndex((c) => at >= c.startUtc && at < c.endUtc);
  // The ring around the chosen hour would cover its neighbours where the columns are narrow.
  const roomy = every === 1 && (width - left - right) / columns.length > 26;
  const body = standing(x(at), ground, tall);
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : 'true'}
    >
      <clipPath id={clip}>
        <path d={dark} />
      </clipPath>
      <rect class="day" width={width} height={height} />
      <path class="ink" d={dark} />
      {sun.elevation > 0 && (
        <circle
          class="sun"
          cx={x(at) + sunAside(up, tall, radius, sun.azimuth)}
          cy={ground - up}
          r={radius}
        />
      )}
      <path class="ink person" d={body} />
      {sun.elevation > 0 && (
        <path class="ink cast" d={lying(x(at), ground, tall, sun, place.lat < 0 ? -1 : 1)} />
      )}
      <path class="day" d={body} clip-path={`url(#${clip})`} />
      <path class="ground" d={`M0 ${ground}H${width}`} />
      {columns.map((c, i) =>
        every && (i === chosen || (c.hour % every === 0 && (roomy || Math.abs(i - chosen) > 1))) ? (
          <text
            key={c.startUtc}
            class={i === chosen ? 'now' : undefined}
            x={x((c.startUtc + c.endUtc) / 2)}
            y={height - (every === 1 ? 13 : 7)}
          >
            {c.hour}
          </text>
        ) : null,
      )}
    </svg>
  );
}

interface Props extends Day {
  /** Called with a column number when the drawing is touched or dragged. */
  onPick?: (column: number) => void;
  /** From edge to edge, without the hours. */
  full?: boolean;
  children?: ComponentChildren;
}

/** The drawing at the width of the page. */
export function Shadow({ onPick, full, children, ...day }: Props) {
  const wide = useWide();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => document.documentElement.clientWidth);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => e && setWidth(e.contentRect.width));
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const frame: Frame = { ...(wide ? WIDE : PHONE), width };
  if (full) Object.assign(frame, { left: frame.right, height: frame.ground + 30, every: 0 });

  const pick = (e: PointerEvent) => {
    if (!onPick || !box.current || (e.type === 'pointermove' && !(e.buttons & 1))) return;
    const across = e.clientX - box.current.getBoundingClientRect().left - frame.left;
    const n = day.columns.length;
    onPick(Math.max(0, Math.min(n - 1, Math.floor((across / (width - frame.left - frame.right)) * n))));
  };
  return (
    <div class={onPick ? 'shadow touch' : 'shadow'} ref={box} onPointerDown={pick} onPointerMove={pick}>
      <Drawing {...day} frame={frame} />
      {children}
    </div>
  );
}
