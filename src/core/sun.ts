const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
const wrap = (x: number, n: number) => ((x % n) + n) % n;

export interface Sun {
  /** Degrees above the horizon. Negative when the sun is down. */
  elevation: number;
  /** Degrees clockwise from north. */
  azimuth: number;
  declination: number;
  /** Minutes the sundial runs ahead of the clock. */
  equationOfTime: number;
}

/**
 * Where the sun is. NOAA's solar calculator, which uses Meeus' formulas (US government work, public domain).
 * Geometric position: bending of light by the air is left out, which matters by under 0.6° at the horizon
 * and 0.02° when the sun is high.
 */
export function sunPosition(utc: number, lat: number, lon: number): Sun {
  const T = (utc / 864e5 + 2440587.5 - 2451545) / 36525;
  const meanLongitude = wrap(280.46646 + T * (36000.76983 + T * 0.0003032), 360);
  const anomaly = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const centre =
    sin(anomaly) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    sin(2 * anomaly) * (0.019993 - 0.000101 * T) +
    sin(3 * anomaly) * 0.000289;
  const node = 125.04 - 1934.136 * T;
  const longitude = meanLongitude + centre - 0.00569 - 0.00478 * sin(node);
  const tilt =
    23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * cos(node);
  const declination = Math.asin(sin(tilt) * sin(longitude)) / RAD;
  const y = Math.tan((tilt * RAD) / 2) ** 2;
  const equationOfTime =
    (4 / RAD) *
    (y * sin(2 * meanLongitude) -
      2 * e * sin(anomaly) +
      4 * e * y * sin(anomaly) * cos(2 * meanLongitude) -
      0.5 * y * y * sin(4 * meanLongitude) -
      1.25 * e * e * sin(2 * anomaly));
  const hourAngle = wrap(wrap(utc, 864e5) / 6e4 + equationOfTime + 4 * lon, 1440) / 4 - 180;
  const cosZenith = sin(lat) * sin(declination) + cos(lat) * cos(declination) * cos(hourAngle);
  const elevation = 90 - Math.acos(Math.min(1, Math.max(-1, cosZenith))) / RAD;
  const azimuth = wrap(
    Math.atan2(sin(hourAngle), cos(hourAngle) * sin(lat) - Math.tan(declination * RAD) * cos(lat)) / RAD +
      180,
    360,
  );
  return { elevation, azimuth, declination, equationOfTime };
}
