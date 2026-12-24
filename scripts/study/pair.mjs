// Puts each measured WBGT beside the one computed from the model's weather for the same hour and place.
//
//   node scripts/study/pair.mjs FOLDER                        writes FOLDER/pairs.json
//   node scripts/study/pair.mjs FOLDER --proof FILE.csv       also writes the Singapore file the Proof page uses
//
// FOLDER is what fetch-measured.py wrote. pairs.json holds Japan's readings, so it stays on your machine.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createLWBGT } from 'lwbgt';

const folder = process.argv[2];
if (!folder) throw new Error('Say which folder fetch-measured.py wrote.');
const load = (path) => JSON.parse(readFileSync(join(folder, path), 'utf8'));

const measured = [];
const jp = load('jp/jp_raw.json');
const jpModel = load('jp/meteo.json');
for (const [s, , answer] of jp.raw)
  for (const r of answer.data) {
    // Japan's times are written in Japan Standard Time.
    const [, y, mo, d, h] = r.wbgt_date.match(/(\d+)\/(\d+)\/(\d+) (\d+)/).map(Number);
    const o = Number.parseFloat(r.wbgt_WO);
    if (!Number.isFinite(o) || o < -20 || o > 50) continue;
    const [, la, lo] = jp.stations[s];
    measured.push({ c: 'JP', s, t: Date.UTC(y, mo - 1, d, h - 9), o, la, lo, m: jpModel[s] });
  }
const sg = load('sg/sg_wbgt.json');
const sgModel = load('sg/meteo.json');
for (const [s, stamp, o] of sg.rows) {
  if (o < 15 || o > 45) continue;
  const [, la, lo] = sg.stations[s];
  measured.push({ c: 'SG', s, t: Date.parse(`${stamp}:00+08:00`), o, la, lo, m: sgModel[s] });
}

const indexes = new Map();
function weather(m, t) {
  let index = indexes.get(m);
  if (!index) {
    index = new Map(m.hourly.time.map((x, i) => [Date.parse(`${x}Z`), i]));
    indexes.set(m, index);
  }
  const i = index.get(t);
  if (i === undefined) return null;
  const h = m.hourly;
  return {
    T: h.temperature_2m[i],
    H: h.relative_humidity_2m[i],
    P: h.surface_pressure[i],
    W: h.wind_speed_10m[i],
    S: h.shortwave_radiation[i],
  };
}

// The same inputs the library gives the model (src/core/estimator.ts).
const kernel = await createLWBGT();
function estimate(r, x) {
  const d = new Date(r.t);
  const out = kernel.calculate(
    {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      gmt_offset_hours: 0,
      averaging_minutes: 60,
      urban: 0,
      latitude_deg_north: r.la,
      longitude_deg_east: r.lo,
      solar_w_m2: Math.max(0, x.S),
      pressure_hpa: x.P,
      air_temperature_c: x.T,
      relative_humidity_percent: x.H,
      wind_speed_m_s: x.W,
      wind_height_m: 10,
      vertical_temperature_difference_c: -0.1,
    },
    { psychrometric: false },
  );
  return out.status === 0 && out.wbgt_c > -100 ? out.wbgt_c : null;
}

const pairs = measured.map(({ m, ...r }) => {
  const x = weather(m, r.t);
  return { ...r, x, A: x ? estimate(r, x) : null };
});
writeFileSync(join(folder, 'pairs.json'), JSON.stringify(pairs));
console.log(
  `${pairs.filter((r) => r.A !== null).length} of ${pairs.length} readings have an estimate beside them`,
);

const proof = process.argv.indexOf('--proof');
if (proof > 0) {
  const day = pairs
    .filter((r) => r.c === 'SG' && r.A !== null)
    .filter((r) => {
      const local = new Date(r.t + 8 * 36e5).getUTCHours();
      return local >= 8 && local <= 17;
    })
    .sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : a.t - b.t));
  const stations = [...new Map(day.map((r) => [r.s, `# ${r.s},${r.la},${r.lo}`])).values()];
  // Halves go to the even number, which is how the committed file was first written.
  const whole = (x) => (Math.abs(x % 1) === 0.5 ? 2 * Math.round(x / 2) : Math.round(x));
  const lines = day.map((r) =>
    [
      r.s,
      new Date(r.t).toISOString().slice(0, 13),
      r.x.T,
      r.x.H,
      whole(r.x.P),
      r.x.W,
      whole(r.x.S),
      r.o,
    ].join(','),
  );
  const head = 'station,hour_utc,air_c,rh_percent,pressure_hpa,wind10_m_s,solar_w_m2,measured_wbgt_c';
  writeFileSync(
    process.argv[proof + 1],
    `${['# station,lat,lon', ...stations, head, ...lines].join('\n')}\n`,
  );
  console.log(`${lines.length} Singapore daytime hours written`);
}
