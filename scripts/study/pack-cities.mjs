// Packs Open-Meteo answers into data/cities: whole numbers, hour-to-hour changes, only the local days wanted.
// Usage: node scripts/study/pack-cities.mjs FOLDER   (made by fetch-weather.mjs, one <id>.json per city)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { localClock } from '../../src/core/clock.ts';

const folder = process.argv[2];
if (!folder) throw new Error('Say which folder holds the weather files.');
const cities = JSON.parse(readFileSync('data/cities/index.json', 'utf8'));
const deltas = (xs) => xs.map((x, i) => (i ? x - xs[i - 1] : x));

for (const c of cities) {
  const file = JSON.parse(readFileSync(join(folder, `${c.id}.json`), 'utf8'));
  const h = (file[c.id] ?? file).hourly;
  const keep = h.time.flatMap((t, i) => {
    const { date } = localClock(Date.parse(`${t}Z`), c.place.zone);
    return date >= c.from && date <= c.to ? [i] : [];
  });
  const column = (name, scale) =>
    deltas(
      keep.map((i) => {
        if (typeof h[name][i] !== 'number') throw new Error(`${c.id}: no ${name} at ${h.time[i]}`);
        return Math.round(h[name][i] * scale);
      }),
    );
  const packed = {
    id: c.id,
    start: `${h.time[keep[0]]}Z`,
    hours: keep.length,
    air: column('temperature_2m', 10),
    rh: column('relative_humidity_2m', 1),
    pressure: column('surface_pressure', 1),
    wind: column('wind_speed_10m', 10),
    solar: column('shortwave_radiation', 1),
  };
  writeFileSync(`data/cities/${c.id}.json`, `${JSON.stringify(packed)}\n`);
  console.log(`${c.id}: ${keep.length} hours from ${packed.start}`);
}
