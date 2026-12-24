import bands from '../../data/bands.json' with { type: 'json' };

/**
 * How far an estimate from weather data tends to be from an instrument, found by comparing the two over tens of
 * thousands of hours (docs/VALIDATION.md). error = estimate - measured, so the true value lies between
 * estimate - p95 and estimate - p05 about nine times in ten.
 */
export type Band = readonly [p05: number, p95: number];

const pair = (b: number[]): Band => [b[0] as number, b[1] as number];

export const AIR_BAND = pair(bands.air_c);
export const HEAT_INDEX_BAND = pair(bands.heat_index_f);
export const KMA_BAND = pair(bands.kma_c);

/**
 * WBGT is hardest to estimate in light wind and strong sun, so its band depends on both. It also depends on the estimate
 * itself: once estimates pass about 32 °C the meters stop following them, so the lower end of the range stops rising.
 */
export function wbgtBand(windMs: number, solarWm2: number, estimateC: number): Band {
  const w = bands.wbgt_c;
  if (solarWm2 <= 0) return pair(w.night);
  const wind = w.wind_m_s_upper.findIndex((u) => u === null || windMs < u);
  const sun = w.solar_w_m2_upper.findIndex((u) => u === null || solarWm2 <= u);
  const [p05, p95] = pair(w.sunlit[wind]?.[sun] as number[]);
  return [p05, Math.max(p95, estimateC - (w.highest_lower_end_c[wind] as number))];
}

/** From here up an estimate is, more often than not, too hot (docs/VALIDATION.md, section 3). */
export const WBGT_HIGH_C = 32;

/** The highest limits at which an estimate may still say "applied". Above them the study found it too often wrong. */
export const WBGT_CAP_C = 28.0;
export const AIR_CAP_F = 100;
