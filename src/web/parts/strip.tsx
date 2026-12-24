import type { Duty, DutyKind, HourInput, LawHour, LawResult, RuleVersion } from '../../core/index.ts';

/**
 * How far a duty's shade hangs down, in quarters of the row. The more a clause changes the work, the deeper it goes:
 * stopping work, then rest and shorter hours, then procedures, then shade and water.
 */
const DEPTH: Record<DutyKind, 1 | 2 | 3 | 4> = {
  stop: 4,
  'limit-exceeded': 4,
  rest: 3,
  'limit-hours': 3,
  adapt: 3,
  rotate: 3,
  'one-of': 3,
  procedure: 2,
  shade: 1,
  water: 1,
};

/** One hour of a row: solid shade down to `sure`, hatched from there down to `maybe`. */
export interface Cell {
  sure: number;
  maybe: number;
  lean: 'over' | 'under';
  unknown?: boolean;
}
const EMPTY: Cell = { sure: 0, maybe: 0, lean: 'over' };

export function cellOf(h: LawHour, rule: RuleVersion): Cell {
  if (h.state === 'unknown') return { ...EMPTY, unknown: true };
  const duty = (id: string | null): Duty | undefined => rule.clauses.find((c) => c.id === id)?.duty;
  const strongest = duty(h.strongest);
  const possible = duty(h.possible);
  const cell = { ...EMPTY };
  if (strongest && h.state === 'applied') cell.sure = DEPTH[strongest.kind];
  if (strongest && h.state === 'may') {
    cell.maybe = DEPTH[strongest.kind];
    cell.lean = h.lean ?? 'over';
  }
  if (possible && DEPTH[possible.kind] > cell.maybe) {
    cell.maybe = DEPTH[possible.kind];
    cell.lean = h.clauses.find((c) => c.clauseId === h.possible)?.lean ?? 'over';
  }
  return cell;
}

const same = (a: Cell, b: Cell) =>
  a.sure === b.sure && a.maybe === b.maybe && a.lean === b.lean && a.unknown === b.unknown;

interface Props {
  /** Null for a law with nothing to show hour by hour. */
  cells: Cell[] | null;
  /** A broken top line: not a law for this work. */
  broken?: boolean;
  /** The chosen column, marked with a hairline. */
  at?: number;
  /** Columns a meter reading has just settled. They fill in over a moment. */
  fresh?: number[];
}

export function Strip({ cells, broken, at, fresh = [] }: Props) {
  const n = cells?.length || 24;
  const pc = (x: number) => `${(x * 100) / n}%`;
  const runs: { from: number; to: number; cell: Cell }[] = [];
  cells?.forEach((cell, i) => {
    const last = runs.at(-1);
    if (last && same(last.cell, cell) && !fresh.includes(i) && !fresh.includes(i - 1)) last.to = i + 1;
    else runs.push({ from: i, to: i + 1, cell });
  });
  return (
    <svg class="strip" aria-hidden="true">
      {runs.map(({ from, to, cell }) => {
        // A hair wider than the column, so that no pale seam shows between neighbours.
        const place = { x: pc(from), width: pc(to - from) };
        const { sure, maybe } = cell;
        return (
          <g key={from}>
            {maybe > sure && (
              <rect
                {...place}
                y={`${sure * 25}%`}
                height={`${(maybe - sure) * 25}%`}
                fill={`url(#may-${cell.lean})`}
              />
            )}
            {sure > 0 && (
              <rect
                {...place}
                y="0"
                height={`${sure * 25}%`}
                class={fresh.includes(from) ? 'sure settle' : 'sure'}
              />
            )}
            {cell.unknown && <line class="cannot" x1={pc(from)} x2={pc(to)} y1="50%" y2="50%" />}
          </g>
        );
      })}
      <line class={broken ? 'edge broken' : 'edge'} x1="0" x2="100%" y1="0.75" y2="0.75" />
      {at !== undefined && <line class="now" x1={pc(at + 0.5)} x2={pc(at + 0.5)} y1="0" y2="100%" />}
    </svg>
  );
}

/** The two hatches, defined once for every strip on the page. */
export function Hatches() {
  return (
    <svg class="hatches" aria-hidden="true">
      <pattern id="may-over" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="2" height="4" />
      </pattern>
      <pattern
        id="may-under"
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="1" height="6" />
      </pattern>
    </svg>
  );
}

export function lawCells(law: LawResult, rule: RuleVersion | undefined): Cell[] | null {
  // A day before the text we hold is an open question, not a silent law.
  if (law.status === 'notRead') return Array.from({ length: 24 }, () => ({ ...EMPTY, unknown: true }));
  return rule && law.hours.length ? law.hours.map((h) => cellOf(h, rule)) : null;
}

export const overHealth = (health: LawResult, column: number): boolean => {
  const h = health.hours[column];
  return h?.state === 'applied' || (h?.state === 'may' && h.lean === 'over');
};

export const hasWeather = (h: HourInput | undefined): boolean => Boolean(h && (h.air || h.wbgt || h.wetBulb));
