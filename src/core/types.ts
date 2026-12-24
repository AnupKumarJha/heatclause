/** Every public type. A rule file is a RuleVersion; docs/RULE-FORMAT.md explains it in words for a lawyer. */

/** Text in both interface languages. */
export interface Bi {
  en: string;
  hi: string;
}

export type Where = 'outdoor-sun' | 'indoor';
export type Work = 'light' | 'moderate' | 'heavy' | 'very-heavy';
export type Sector = 'construction' | 'agriculture' | 'other';
export type WarningLevel = 'none' | 'yellow' | 'orange' | 'red';

/** gt: more than. gte: at least. lt: less than. lte: at most. */
export type Op = 'gt' | 'gte' | 'lt' | 'lte';

export type Measure =
  'wbgt_c' | 'air_c' | 'heat_index_f' | 'kma_apparent_c' | 'day_max_air_c' | 'wet_bulb_c' | 'globe_c';

export interface ScheduleRow {
  from: number;
  to: number;
  maxWetBulb: number;
}

export interface Comparison {
  measure: Measure;
  op: Op;
  value: number;
  /** The unit the law writes. A reading in °C is converted, unrounded, before it is compared. */
  unit: 'C' | 'F';
  averaging: 'instant' | 'hour-mean' | 'day-max';
  /** Set when the law names a different quantity from the one we can hold, in words. Caps the answer at "may". */
  proxy?: string;
}

/** The condition that brings a duty into play. */
export type Test =
  | { all: Test[] }
  | { any: Test[] }
  | Comparison
  /** Month and day, both included, such as "06-01". May run over the new year. */
  | { season: { from: string; to: string } }
  /** Local clock, end not included, such as "10:00" to "15:30". */
  | { clock: { from: string; to: string } }
  | {
      setting: {
        where?: Where[];
        work?: Work[];
        sector?: Sector[];
        /** Sectors for which the text lists some trades and not others, so the answer is "cannot say". */
        sectorUnclear?: Sector[];
        longWork?: true;
        usedToHeat?: boolean;
      };
    }
  | { given: 'official_warning'; in: ('orange' | 'red')[] }
  /** A condition of the law that nothing held here can settle. Caps the answer at "may" and says why. */
  | { cannotCheck: 'OTHER_MEASURES' }
  | { nioshLimit: 'REL' | 'RAL' }
  /** A table of the highest wet bulb for each band of dry bulb, raised when the shade outside is over `shadeAbove`. */
  | { schedule: ScheduleRow[]; shadeAbove: number };

export type DutyKind =
  | 'stop'
  | 'limit-exceeded'
  | 'rest'
  | 'limit-hours'
  | 'adapt'
  | 'rotate'
  | 'one-of'
  | 'procedure'
  | 'shade'
  | 'water';

export interface Duty {
  kind: DutyKind;
  strength: 'required' | 'recommended';
  minutes?: number;
  everyMinutes?: number;
  paid?: boolean;
  maxHours?: number;
  notInHottestHours?: number;
  mayBeSplit?: boolean;
  mayBeCombined?: boolean;
  existingBreaksCount?: boolean;
  text: Bi;
}

/** Words quoted from a source, with where they were read. */
export interface Quoted {
  article: string;
  quote: { lang: string; text: string };
  translation: { en: string; hi: string; status: 'machine-drafted' };
  /** Null only for a line drafted by a visitor. */
  source: { url: string; sha256: string; readOn: string; file: string } | null;
}

export interface Clause extends Quoted {
  id: string;
  /** Null when the clause gives no number to evaluate. */
  when: Test | null;
  duty: Duty;
  exceptions: Bi[];
  /** Clauses that share a law but sit in different options are alternatives the employer may choose between. */
  option?: string;
  /** Other passages the encoding rests on: definitions, provisos, guidance. */
  support?: Quoted[];
}

export interface RuleVersion {
  id: string;
  law: string;
  country: string;
  name: Bi;
  instrument: string;
  authority: string;
  kind: 'binding' | 'regulator' | 'state-unconfirmed' | 'guidance' | 'draft';
  /** Both days included. A null start means the date is not known. */
  inForce: { from: string | null; to: string | null };
  scope: Bi;
  /** Settings the law reaches at all. Outside them the law's status is "outOfScope" with this reason. */
  covers?: { where?: Where[]; sector?: Sector[]; reason: Bi; hideOutside?: boolean };
  /** What the law itself says must be measured, which is often not what we hold. */
  legalMeasure: Bi;
  clauses: Clause[];
  notes: string[];
  encoded: { first: string; second: string; lawyerReviewed: false };
}

/** The four answers, in order: not < unknown < may < applied. */
export type State = 'not' | 'unknown' | 'may' | 'applied';
export type Lean = 'over' | 'under';

export type ReasonCode =
  | 'NO_WEATHER'
  | 'NO_HUMIDITY'
  | 'NO_WBGT'
  | 'NO_WET_BULB'
  | 'NO_GLOBE'
  | 'NO_OUTSIDE_WET_BULB'
  | 'INDOOR_NO_READING'
  | 'NEEDS_OFFICIAL_WARNING'
  | 'NEEDS_OFFICIAL_FORECAST'
  | 'MODEL_NOT_CONVERGED'
  | 'NO_MODEL'
  | 'OUT_OF_RANGE'
  | 'OUT_OF_SCHEDULE'
  | 'CONTRADICTION'
  | 'SECTOR_UNCLEAR'
  | 'KMA_SEASON'
  | 'EST_CAP'
  | 'OTHER_MEASURES'
  | 'PROXY';

/** A value with the range the true value probably lies in. A meter without a stated accuracy has lo = hi. */
export interface Quantity {
  value: number;
  lo: number;
  hi: number;
  from: 'meter' | 'estimate' | 'typed';
  /** How many readings in the hour it rests on. `value` is the highest of them. */
  count: number;
  /** The hour's mean, for limits written as an hourly average. Same as value when count is 1. */
  mean: number;
}

/** One instant. All fields but `utc` and `from` are optional: a missing one is never guessed. */
export interface Reading {
  /** Milliseconds since 1970, UTC. */
  utc: number;
  airC?: number;
  rh?: number;
  windMs?: number;
  /** Mean of the hour before `utc`, which is how Open-Meteo gives it. */
  solarWm2?: number;
  pressureHpa?: number;
  wbgtC?: number;
  globeC?: number;
  /** Naturally ventilated wet bulb. */
  wetBulbC?: number;
  from: 'meter' | 'estimate';
  accuracyC?: number;
}

export interface Place {
  lat: number;
  lon: number;
  /** IANA name, such as "Asia/Kolkata". */
  zone: string;
  name?: string;
  /** A law id such as "in". Leave out when no rule is encoded for the place. */
  homeLaw?: string;
}

export interface Setting {
  where: Where;
  work: Work;
  sector: Sector;
  usedToHeat: boolean;
  /** Prolonged work, in the words of the Korean and Japanese rules. */
  longWork: boolean;
  officialWarning?: WarningLevel;
  /** The high forecast officially for the day, °C (China). */
  forecastHighC?: number;
  /** Wet bulb outside in the shade, °C (Goa factories). */
  outsideShadeWetBulbC?: number;
}

export interface Clock {
  date: string;
  hour: number;
  minute: number;
}

export interface Problem {
  code: ReasonCode;
  /** What was wrong, naming the value. English; the code has a sentence in both languages in words.ts. */
  detail?: string;
  affects: Measure[];
}

/** Everything known about one local clock hour. */
export interface HourInput {
  /** The hour of the column, and the minute at which it was read. */
  clock: Clock;
  readings: Reading[];
  wbgt?: Quantity;
  air?: Quantity;
  heatIndexF?: Quantity;
  kmaC?: Quantity;
  wetBulb?: Quantity;
  globe?: Quantity;
  problems: Problem[];
}

/** What a day rule needs: the highest air temperature, and whether any hour is missing. */
export interface DayFacts {
  max?: Quantity;
  complete: boolean;
}

export interface Outcome {
  state: State;
  /** For "may": which side of the limit the figure fell. Missing when no figure was compared. */
  lean?: Lean;
  /** Why the answer is not a plain yes or no, or what it rests on. */
  reasons: ReasonCode[];
  /** Distance past the limit, in the law's unit. Negative means the limit was not reached. */
  margin?: { value: number; unit: 'C' | 'F'; limit: number; measure: Measure };
  /** Set when a clock window covers only part of the hour. */
  part?: { from: string; to: string };
  /** True when the figures met the limit but the evidence is not good enough to say "applied". */
  capped: boolean;
}

export interface ClauseHour extends Outcome {
  clauseId: string;
}

export interface LawHour {
  /** The answer for the law's required duties taken together. */
  state: State;
  lean?: Lean;
  /** The strongest duty at `state`, or null for "not" and "unknown". */
  strongest: string | null;
  /** A stronger duty than `strongest` that may have applied, or null. */
  possible: string | null;
  clauses: ClauseHour[];
}

/** notRead: the day is before every version we hold. Another rule may have applied, so this is never "no law". */
export type LawStatus = 'evaluated' | 'noNumber' | 'notRead' | 'outOfScope' | 'needsInput';

export interface LawResult {
  law: string;
  name: Bi;
  /** The version in force on `lawAsOf`, or null. */
  version: string | null;
  status: LawStatus;
  /** For notRead: the first day of the earliest version we have read. */
  startsOn?: string;
  /** For outOfScope. */
  reason?: Bi;
  /** One per column. Empty for noNumber, notRead and outOfScope. */
  hours: LawHour[];
}

export interface DayResult {
  place: Place;
  date: string;
  setting: Setting;
  lawAsOf: string;
  hours: HourInput[];
  /** The occupational health limit. Shown beside the laws because a silent law says nothing about health. */
  health: LawResult;
  /** Home law first, then the fixed order. */
  laws: LawResult[];
  rulesVersion: string;
}
