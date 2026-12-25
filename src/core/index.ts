/**
 * HeatClause as a library: what each country's heat-at-work rule asked for, hour by hour.
 *
 * Nothing here touches the network, the page or the clock. Load the heat model once with createEstimator(), then
 * everything is a plain function call. Start with evaluateDay.
 */
export {
  AIR_BAND,
  AIR_CAP_F,
  type Band,
  HEAT_INDEX_BAND,
  KMA_BAND,
  WBGT_CAP_C,
  WBGT_HIGH_C,
  wbgtBand,
} from './bands.ts';
export { CITIES, type City, type PackedCity, unpackCity } from './cities.ts';
export { type Column, dayColumns, daysBetween, localClock, parseDate } from './clock.ts';
export {
  checkDraft,
  DEFAULT_DRAFT,
  DRAFT_MEASURES,
  type DraftLine,
  type DraftMeasure,
  decodeDraft,
  draftRule,
  draftSentence,
  encodeDraft,
} from './draft.ts';
export { type Break, breaksMeet, compareDuties, restPerHour } from './duties.ts';
export { createEstimator, type Estimator, type ModelResult, RANGES } from './estimator.ts';
export {
  type DayOptions,
  DEFAULT_SETTING,
  dayFacts,
  dayHours,
  evaluateDay,
  evaluateHour,
  LAW_ORDER,
  type PlanHour,
  plansAt,
  versionOn,
} from './evaluate.ts';
export { fingerprint } from './fingerprint.ts';
export { compareRange, evaluateTest, stateRank } from './logic.ts';
export { decodeCsv, type MeterCsv, type RowProblem, readMeterCsv } from './meter-csv.ts';
export {
  checkDay,
  checkPlace,
  FIRST_DAY,
  lastDay,
  OPEN_METEO,
  readWeather,
  readZone,
  weatherUrl,
  zoneUrl,
} from './open-meteo.ts';
export {
  heatIndexF,
  kmaApparentC,
  nioshLimitC,
  stullWetBulbC,
  toC,
  toF,
  WORK_WATTS,
  wattsFromKcalPerHour,
  wbgtFromParts,
} from './quantities.ts';
export { NIOSH, NOT_ENCODED, RULES, RULES_VERSION, readOn, STALE_AFTER_DAYS } from './rules.ts';
export { countSeason, type SeasonCount, type Tally } from './season.ts';
export { type Sun, sunPosition } from './sun.ts';
export type * from './types.ts';
export { validateRule } from './validate.ts';
export {
  clauseWords,
  dateWords,
  ESTIMATED,
  type Lang,
  lawWords,
  MACHINE_HINDI,
  marginWords,
  NOT_ADVICE,
  nearest,
  notReadWords,
  type OverHealth,
  overHealth,
  REASONS,
  STATE_RULES,
  STILL_OVER_HEALTH,
} from './words.ts';

export const version = '0.1.0';
