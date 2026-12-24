import type { Where, Work } from './types.ts';

export const toF = (c: number): number => (c * 9) / 5 + 32;
export const toC = (f: number): number => ((f - 32) * 5) / 9;

/**
 * Heat index in °F, US National Weather Service: Steadman's simple form, then Rothfusz's regression with the
 * two published adjustments. https://www.wpc.ncep.noaa.gov/html/heatindex_equation.shtml
 */
export function heatIndexF(airF: number, rh: number): number {
  const T = airF;
  const R = rh;
  const simple = (0.5 * (T + 61 + (T - 68) * 1.2 + 0.094 * R) + T) / 2;
  if (simple < 80) return simple;
  const hi =
    -42.379 +
    2.04901523 * T +
    10.14333127 * R -
    0.22475541 * T * R -
    0.00683783 * T * T -
    0.05481717 * R * R +
    0.00122874 * T * T * R +
    0.00085282 * T * R * R -
    0.00000199 * T * T * R * R;
  if (R < 13 && T >= 80 && T <= 112) return hi - ((13 - R) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
  if (R > 85 && T >= 80 && T <= 87) return hi + ((R - 85) / 10) * ((87 - T) / 5);
  return hi;
}

/** Wet bulb from air temperature and humidity. Stull 2011, J. Appl. Meteor. Climatol. 50:2267, equation 1. */
export function stullWetBulbC(airC: number, rh: number): number {
  return (
    airC * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(airC + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * rh ** 1.5 * Math.atan(0.023101 * rh) -
    4.686035
  );
}

/** Summer apparent temperature of the Korea Meteorological Administration, in use since 2 June 2022. */
export function kmaApparentC(airC: number, rh: number): number {
  const w = stullWetBulbC(airC, rh);
  return -0.2442 + 0.55399 * w + 0.45535 * airC - 0.0022 * w * w + 0.00278 * w * airC + 3.0;
}

/** WBGT from its parts. NIOSH 2016-106, page 113. Outdoors the air temperature is needed as well. */
export function wbgtFromParts(p: { wetBulbC: number; globeC: number; airC?: number }, where: Where): number {
  if (where === 'indoor') return 0.7 * p.wetBulbC + 0.3 * p.globeC;
  if (p.airC === undefined) throw new RangeError('Outdoor WBGT needs the air temperature as well.');
  return 0.7 * p.wetBulbC + 0.2 * p.globeC + 0.1 * p.airC;
}

/** Heat made by the body, watts, for a 70 kg worker. Oregon OAR 437-002-0156 Appendix A, Table 1.1. */
export const WORK_WATTS: Readonly<Record<Work, number>> = {
  light: 180,
  moderate: 300,
  heavy: 415,
  'very-heavy': 520,
};

/** NIOSH 2016-106, page 93: REL for people used to the heat, RAL for people new to it. °C WBGT, one-hour mean. */
export function nioshLimitC(watts: number, usedToHeat: boolean): number {
  if (!(watts > 0)) throw new RangeError('The work rate must be above 0 watts.');
  return usedToHeat ? 56.7 - 11.5 * Math.log10(watts) : 59.9 - 14.1 * Math.log10(watts);
}

/** The conversion NIOSH 2016-106 uses when it writes a work rate in kilocalories an hour. */
export const wattsFromKcalPerHour = (kcalPerHour: number): number => kcalPerHour * 1.163;
