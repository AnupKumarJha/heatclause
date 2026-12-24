/** The command line, with everything it touches passed in, so that the tests can run it whole. */
import {
  CITIES,
  checkDay,
  checkPlace,
  countSeason,
  createEstimator,
  type DayResult,
  DEFAULT_DRAFT,
  DRAFT_MEASURES,
  dateWords,
  decodeCsv,
  draftRule,
  evaluateDay,
  fingerprint,
  localClock,
  NOT_ADVICE,
  NOT_ENCODED,
  type PackedCity,
  type Place,
  parseDate,
  type Reading,
  RULES,
  RULES_VERSION,
  type RuleVersion,
  readMeterCsv,
  readWeather,
  readZone,
  type Setting,
  unpackCity,
  validateRule,
  version,
  weatherUrl,
  zoneUrl,
} from '../core/index.ts';
import { type Args, BadInput, need, needNumber, number, oneOf, readArgs } from './args.ts';
import { clauseText, footer, grid, hourReport, measurements, row, wrap } from './format.ts';

export interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
  readFile: (path: string) => Uint8Array;
  city: (id: string) => PackedCity;
  fetchJson: (url: string) => Promise<unknown>;
  now: () => number;
}

export const HELP = `HeatClause: what each country's heat-at-work rule asked for, hour by hour.

  heatclause day --city patna --date 2024-05-30 [--hour 13]
  heatclause fetch --lat 25.59 --lon 85.14 --date 2024-05-30 [--hour 13]
  heatclause meter readings.csv --zone Asia/Kolkata [--law sg]
  heatclause count --city patna --measure wbgt --op at-least --value 32
  heatclause count --city patna --rule my-line.json
  heatclause rules
  heatclause clause qa-4-9
  heatclause cities

A meter file is a CSV with a time column and any of wbgt_c, air_c, rh, globe_c, wet_bulb_c (or _f):
  time,wbgt_c
  2026-07-14 09:00,33

About the work (default: heavy construction work outdoors in the sun, used to the heat, for long spells)
  --work light|moderate|heavy|very-heavy    --where outdoor-sun|indoor
  --sector construction|agriculture|other   --new-to-heat   --short-work
  --warning none|yellow|orange|red          the official heat warning that day (Spain)
  --forecast-high 41                        the official forecast high in °C (China)
  --shade-wet-bulb 28                       wet bulb outside in the shade in °C (Goa factories)

Also: --law-as-of 2026-12-24 uses the law of another day. --json prints data. --version.
Exit code 0: done. 2: something in the input needs fixing. It never says whether a duty applied.

${NOT_ADVICE.en}`;

const today = (io: Io) => new Date(io.now()).toISOString().slice(0, 10);

function setting(a: Args): Partial<Setting> {
  const s: Partial<Setting> = {};
  const work = oneOf(a, 'work', ['light', 'moderate', 'heavy', 'very-heavy']);
  const where = oneOf(a, 'where', ['outdoor-sun', 'indoor']);
  const sector = oneOf(a, 'sector', ['construction', 'agriculture', 'other']);
  const warning = oneOf(a, 'warning', ['none', 'yellow', 'orange', 'red']);
  const forecast = number(a, 'forecast-high', -40, 60);
  const shade = number(a, 'shade-wet-bulb', -10, 50);
  if (work) s.work = work;
  if (where) s.where = where;
  if (sector) s.sector = sector;
  if (warning) s.officialWarning = warning;
  if (forecast !== undefined) s.forecastHighC = forecast;
  if (shade !== undefined) s.outsideShadeWetBulbC = shade;
  if (a.flags.has('new-to-heat')) s.usedToHeat = false;
  if (a.flags.has('short-work')) s.longWork = false;
  return s;
}

const date = (a: Args, name: 'date' | 'law-as-of'): string => {
  try {
    return parseDate(need(a, name));
  } catch (e) {
    throw e instanceof RangeError ? new BadInput(e.message) : e;
  }
};

function cityNamed(a: Args) {
  const id = need(a, 'city').toLowerCase();
  const found = CITIES.find((c) => c.id === id);
  if (!found) throw new BadInput(`No city "${id}" is held. Held: ${CITIES.map((c) => c.id).join(', ')}.`);
  return found;
}

/** Prints one day: the hour asked for in sentences, or the whole day as a grid. */
async function report(a: Args, io: Io, result: DayResult, title: string): Promise<void> {
  const print = await fingerprint(result);
  if (a.flags.has('json')) {
    io.out(JSON.stringify({ ...result, fingerprint: print }, null, 1));
    return;
  }
  const hour = number(a, 'hour', 0, 23);
  const estimated = result.hours.some((h) => h.readings.some((r) => r.from === 'estimate'));
  const s = result.setting;
  const about = `${s.work} ${s.sector} work, ${s.where === 'indoor' ? 'indoors' : 'outdoors in the sun'}.`;
  let body: string[];
  if (hour === undefined) {
    body = [...grid(result), '', 'Add --hour 13 to read one hour in full.'];
    io.out(`${title}. ${about[0]?.toUpperCase()}${about.slice(1)}`);
  } else {
    const columns = result.hours.flatMap((h, i) => (h.clock.hour === hour ? [i] : []));
    const column = columns[0];
    if (column === undefined)
      throw new BadInput(`There was no ${hour}:00 on ${result.date}: the clocks went forward.`);
    const h = result.hours[column] as DayResult['hours'][number];
    const minute = String(h.clock.minute).padStart(2, '0');
    io.out(`${title}, ${h.clock.hour}:${minute} local. ${about[0]?.toUpperCase()}${about.slice(1)}`);
    body = hourReport(result, column, today(io));
    if (columns.length > 1)
      body.push('', `The clocks went back, so there were two ${hour}:00 hours. This is the first.`);
  }
  for (const line of [...body, ...footer(result, print, estimated)]) io.out(line);
}

async function evaluate(a: Args, place: Place, day: string, readings: Reading[]) {
  return evaluateDay({
    place,
    date: day,
    readings,
    setting: setting(a),
    rules: RULES,
    lawAsOf: a.values['law-as-of'] ? date(a, 'law-as-of') : day,
    estimator: await createEstimator(),
  });
}

async function dayCommand(a: Args, io: Io) {
  const city = cityNamed(a);
  const day = date(a, 'date');
  if (day < city.from || day > city.to)
    throw new BadInput(
      `${city.name.en} is held from ${city.from} to ${city.to}. For other days: heatclause fetch --lat ${city.place.lat} --lon ${city.place.lon} --date ${day}`,
    );
  const result = await evaluate(a, city.place, day, unpackCity(io.city(city.id)));
  await report(a, io, result, `${city.name.en}, ${dateWords(day, 'en')}`);
  if (!city.place.homeLaw && !a.flags.has('json'))
    io.out(`${city.country.en}: we have not read a rule for this place.`);
}

async function fetchCommand(a: Args, io: Io) {
  const lat = needNumber(a, 'lat', -90, 90);
  const lon = needNumber(a, 'lon', -180, 180);
  const day = date(a, 'date');
  const wrong = checkPlace(lat, lon) ?? checkDay(day, io.now());
  if (wrong) throw new BadInput(wrong.en);
  io.err(
    `Contacting Open-Meteo (archive-api.open-meteo.com) with ${lat.toFixed(2)}, ${lon.toFixed(2)} and the date. Nothing else is sent.`,
  );
  let readings: Reading[];
  let zone = a.values.zone;
  try {
    readings = readWeather(await io.fetchJson(weatherUrl(lat, lon, day, io.now())));
    zone ??= readZone(await io.fetchJson(zoneUrl(lat, lon, day)));
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    throw new BadInput(
      why.startsWith('Open-Meteo') ? why : `Could not reach Open-Meteo (${why}). Check the connection.`,
    );
  }
  const place = { lat, lon, zone };
  await report(
    a,
    io,
    await evaluate(a, place, day, readings),
    `${lat}, ${lon} (${zone}), ${dateWords(day, 'en')}`,
  );
}

const MAX_BYTES = 20_000_000;

async function meterCommand(a: Args, io: Io) {
  const path = a.words[1];
  if (!path) throw new BadInput('Name the file: heatclause meter readings.csv --zone Asia/Kolkata');
  const city = a.values.city ? cityNamed(a) : undefined;
  const zone = a.values.zone ?? city?.place.zone;
  if (!zone) throw new BadInput('Say where the meter was: --zone Asia/Kolkata, or --city patna.');
  const place: Place = {
    lat: number(a, 'lat', -90, 90) ?? city?.place.lat ?? 0,
    lon: number(a, 'lon', -180, 180) ?? city?.place.lon ?? 0,
    zone,
  };
  let bytes: Uint8Array;
  try {
    bytes = io.readFile(path);
  } catch {
    throw new BadInput(`Cannot read "${path}". Check the name and the folder.`);
  }
  if (bytes.length > MAX_BYTES) throw new BadInput('The file is over 20 MB. Cut it to the days you need.');
  const file = readMeterCsv(decodeCsv(bytes), zone);
  const said = file.problems.map((p) => `${p.row ? `Line ${p.row}: ` : ''}${p.message.en}`);
  if (!file.readings.length) throw new BadInput(said.join('\n'));
  for (const line of said) io.err(line);

  const dates = [...new Set(file.readings.map((r) => localClock(r.utc, zone).date))];
  const only = a.values.date ? date(a, 'date') : undefined;
  if (only && !dates.includes(only)) throw new BadInput(`The file has no reading on ${only}.`);
  const law = a.values.law;
  if (law && !RULES.some((r) => r.law === law && r.kind !== 'guidance'))
    throw new BadInput(`--law "${law}" is not one of: ${[...new Set(RULES.map((r) => r.law))].join(', ')}.`);

  const results: DayResult[] = [];
  const where = setting(a).where ?? 'outdoor-sun';
  const hidden = RULES.find((r) => r.law === law && r.covers?.hideOutside);
  if (hidden && !hidden.covers?.where?.includes(where))
    throw new BadInput(
      `--law ${law} covers only ${hidden.covers?.where?.join(' or ')} work: add --where ${hidden.covers?.where?.[0]}.`,
    );
  for (const day of only ? [only] : dates) {
    const r = await evaluate(a, place, day, file.readings);
    results.push(law ? { ...r, laws: r.laws.filter((l) => l.law === law) } : r);
  }
  if (a.flags.has('json')) {
    io.out(JSON.stringify({ problems: file.problems, days: results }, null, 1));
    return;
  }
  for (const r of results) {
    const print = await fingerprint(r);
    io.out(`Meter readings, ${r.date} (${zone}).`);
    const columns = r.hours.flatMap((h, i) => (h.readings.length ? [i] : []));
    const hour = number(a, 'hour', 0, 23);
    if (hour !== undefined || law) {
      for (const i of columns) {
        const h = r.hours[i] as DayResult['hours'][number];
        if (hour !== undefined && h.clock.hour !== hour) continue;
        io.out('');
        io.out(`${String(h.clock.hour).padStart(2, '0')}:00`);
        for (const line of hourReport(r, i, today(io))) io.out(line);
      }
    } else {
      for (const line of grid(r)) io.out(line);
      io.out('');
      for (const i of columns) {
        const h = r.hours[i] as DayResult['hours'][number];
        io.out(`${String(h.clock.hour).padStart(2, '0')}:00  ${measurements(h)}`);
      }
    }
    for (const line of footer(r, print, false)) io.out(line);
    io.out('');
  }
}

function ruleFile(io: Io, path: string): RuleVersion {
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(io.readFile(path)));
  } catch {
    throw new BadInput(`Cannot read "${path}" as a rule file. It must be JSON.`);
  }
  const checked = validateRule(json);
  if (!checked.ok) throw new BadInput(`"${path}" is not a rule file:\n${checked.errors.join('\n')}`);
  return checked.rule;
}

function lineAsked(a: Args, io: Io): RuleVersion {
  if (a.values.rule) return ruleFile(io, a.values.rule);
  const measure = oneOf(a, 'measure', ['wbgt', 'air', 'heat-index', 'apparent']);
  if (!measure)
    throw new BadInput('Say --measure wbgt, air, heat-index or apparent, or give --rule my-line.json.');
  const id = (
    { wbgt: 'wbgt_c', air: 'air_c', 'heat-index': 'heat_index_f', apparent: 'kma_apparent_c' } as const
  )[measure];
  const op = oneOf(a, 'op', ['at-least', 'above']) ?? 'at-least';
  const unit = oneOf(a, 'unit', ['C', 'F']) ?? DRAFT_MEASURES[id].units[0];
  const value = needNumber(a, 'value', -1000, 1000);
  try {
    return draftRule({
      ...DEFAULT_DRAFT,
      measure: id,
      op: op === 'above' ? 'gt' : 'gte',
      value,
      unit: unit as 'C' | 'F',
      season: { from: '01-01', to: '12-31' },
    });
  } catch (e) {
    throw e instanceof RangeError ? new BadInput(e.message) : e;
  }
}

async function countCommand(a: Args, io: Io) {
  const city = cityNamed(a);
  const rule = lineAsked(a, io);
  const count = countSeason({
    place: city.place,
    readings: unpackCity(io.city(city.id)),
    rule,
    setting: setting(a),
    estimator: await createEstimator(),
  });
  if (a.flags.has('json')) {
    io.out(JSON.stringify({ city: city.id, from: city.from, to: city.to, rule, count }, null, 1));
    return;
  }
  io.out(`${city.name.en}, ${city.from} to ${city.to}: ${count.hours} hours on ${count.days} days.`);
  for (const line of wrap(rule.clauses[0]?.quote.text ?? rule.instrument, 0)) io.out(line);
  if (!count.covered) {
    io.out('This rule does not cover the work described.');
    return;
  }
  const tally = (name: string, t: { hours: number; days: number }) =>
    io.out(`${name.padEnd(30)}${String(t.hours).padStart(6)} hours${String(t.days).padStart(6)} days`);
  io.out('');
  tally('Applied', count.applied);
  tally('May have, estimate over', count.over);
  tally('May have, estimate under', count.under);
  tally('Cannot say', count.unknown);
  tally('Applied or estimate over', count.appliedOrOver);
  io.out('');
  io.out('Estimated from weather data, not measured on site. Weather data by Open-Meteo.com (ECMWF).');
  io.out('A count of what this line would have done, not of what any law required.');
  io.out(NOT_ADVICE.en);
}

function rulesCommand(a: Args, io: Io) {
  if (a.flags.has('json')) {
    io.out(JSON.stringify({ version: RULES_VERSION, rules: RULES, notEncoded: NOT_ENCODED }, null, 1));
    return;
  }
  io.out(`Rules ${RULES_VERSION}. No lawyer has reviewed them. Read a clause with: heatclause clause ID`);
  for (const r of RULES) {
    io.out('');
    io.out(
      `${r.id}  ${r.name.en}  (${r.kind}; ${r.inForce.from ?? 'start unknown'} to ${r.inForce.to ?? 'now'})`,
    );
    for (const c of r.clauses) for (const line of row(`  ${c.id}`, c.duty.text.en)) io.out(line);
  }
  io.out('');
  io.out('Not encoded:');
  for (const n of NOT_ENCODED)
    for (const line of row(`  ${n.place.en.slice(0, 20)}`, `${n.place.en}. ${n.reason.en}`)) io.out(line);
}

function clauseCommand(a: Args, io: Io) {
  const id = a.words[1];
  const found = RULES.flatMap((r) =>
    r.clauses.filter((c) => c.id === id).map((c) => ({ rule: r, clause: c })),
  )[0];
  if (!found) throw new BadInput(`No clause "${id ?? ''}". The list: heatclause rules`);
  if (a.flags.has('json')) io.out(JSON.stringify({ rule: found.rule.id, ...found.clause }, null, 1));
  else for (const line of clauseText(found.rule, found.clause)) io.out(line);
}

function citiesCommand(a: Args, io: Io) {
  if (a.flags.has('json')) io.out(JSON.stringify(CITIES, null, 1));
  else for (const c of CITIES) io.out(`${c.id.padEnd(12)}${c.country.en.padEnd(16)}${c.from} to ${c.to}`);
}

const COMMANDS: Record<string, (a: Args, io: Io) => void | Promise<void>> = {
  day: dayCommand,
  fetch: fetchCommand,
  meter: meterCommand,
  count: countCommand,
  rules: rulesCommand,
  clause: clauseCommand,
  cities: citiesCommand,
};

export async function run(argv: string[], io: Io): Promise<number> {
  try {
    const a = readArgs(argv);
    if (a.flags.has('version')) {
      io.out(`heatclause ${version}, rules ${RULES_VERSION}`);
      return 0;
    }
    const name = a.words[0];
    if (!name || name === 'help' || a.flags.has('help')) {
      io.out(HELP);
      return 0;
    }
    const command = COMMANDS[name];
    if (!command) throw new BadInput(`There is no command "${name}". Run: heatclause --help`);
    if (a.words.length > (name === 'meter' || name === 'clause' ? 2 : 1))
      throw new BadInput(`Did not expect "${a.words.at(-1)}". Run: heatclause --help`);
    // A column the clock skipped must be refused before anything is printed.
    const hour = number(a, 'hour', 0, 23);
    if (hour !== undefined && !Number.isInteger(hour))
      throw new BadInput('--hour is a whole number, 0 to 23.');
    await command(a, io);
    return 0;
  } catch (e) {
    if (!(e instanceof BadInput) && !(e instanceof RangeError)) throw e;
    io.err(e.message);
    return 2;
  }
}
