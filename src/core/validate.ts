import type { Bi, RuleVersion, Test } from './types.ts';

const ONE_OF = {
  kind: ['binding', 'regulator', 'state-unconfirmed', 'guidance', 'draft'],
  duty: [
    'stop',
    'limit-exceeded',
    'rest',
    'limit-hours',
    'adapt',
    'rotate',
    'one-of',
    'procedure',
    'shade',
    'water',
  ],
  strength: ['required', 'recommended'],
  op: ['gt', 'gte', 'lt', 'lte'],
  unit: ['C', 'F'],
  averaging: ['instant', 'hour-mean', 'day-max'],
  measure: ['wbgt_c', 'air_c', 'heat_index_f', 'kma_apparent_c', 'day_max_air_c', 'wet_bulb_c', 'globe_c'],
  where: ['outdoor-sun', 'indoor'],
  work: ['light', 'moderate', 'heavy', 'very-heavy'],
  sector: ['construction', 'agriculture', 'other'],
  warning: ['orange', 'red'],
  cannotCheck: ['OTHER_MEASURES'],
  niosh: ['REL', 'RAL'],
} as const;

const SETTING_KEYS = ['where', 'work', 'sector', 'sectorUnclear', 'longWork', 'usedToHeat'];
const DUTY_NUMBERS = ['minutes', 'everyMinutes', 'maxHours', 'notInHottestHours'];

type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);

export function isMonthDay(x: unknown): x is string {
  return typeof x === 'string' && /^\d{2}-\d{2}$/.test(x) && isDate(`2024-${x}`);
}

export function isDate(x: unknown): x is string {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const t = Date.parse(`${x}T00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(x);
}

export const isClock = (x: unknown): x is string =>
  typeof x === 'string' && (/^([01]\d|2[0-3]):[0-5]\d$/.test(x) || x === '24:00');

/**
 * Checks a rule file and says, in words, everything that is wrong with it. Unknown keys are errors: a misspelt
 * "minuts" that was silently ignored would change what the rule says.
 */
export function validateRule(
  json: unknown,
): { ok: true; rule: RuleVersion } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const fail = (path: string, message: string): undefined => {
    errors.push(`${path}: ${message}`);
  };

  const object = (x: unknown, path: string, allowed: string[]): x is Json => {
    if (!isObject(x)) {
      fail(path, 'should be a group of named values in braces');
      return false;
    }
    for (const k of Object.keys(x))
      if (!allowed.includes(k)) fail(path, `"${k}" is not a name this format knows`);
    return true;
  };
  const text = (x: unknown, path: string) => {
    if (typeof x !== 'string' || !x.trim()) fail(path, 'should be some text');
  };
  const both = (x: unknown, path: string): x is Bi => {
    if (!object(x, path, ['en', 'hi'])) return false;
    text(x.en, `${path}.en`);
    text(x.hi, `${path}.hi`);
    return true;
  };
  const oneOf = (x: unknown, list: readonly string[], path: string) => {
    if (!list.includes(x as string))
      fail(path, `should be one of ${list.join(', ')}, not ${JSON.stringify(x)}`);
  };
  const manyOf = (x: unknown, list: readonly string[], path: string) => {
    if (!Array.isArray(x) || x.length === 0) return fail(path, 'should be a list with at least one entry');
    x.forEach((v, i) => {
      oneOf(v, list, `${path}[${i}]`);
    });
  };
  const number = (x: unknown, path: string) => {
    if (typeof x !== 'number' || !Number.isFinite(x)) fail(path, 'should be a number');
  };

  const test = (t: unknown, path: string, depth = 0): undefined => {
    if (depth > 20) return fail(path, 'conditions are nested more than 20 deep');
    if (!isObject(t)) return fail(path, 'should be a condition in braces');
    if ('all' in t || 'any' in t) {
      const key = 'all' in t ? 'all' : 'any';
      object(t, path, [key]);
      const list = t[key];
      if (!Array.isArray(list) || list.length === 0)
        return fail(path, `"${key}" needs at least one condition`);
      list.forEach((x, i) => {
        test(x, `${path}.${key}[${i}]`, depth + 1);
      });
    } else if ('measure' in t) {
      object(t, path, ['measure', 'op', 'value', 'unit', 'averaging', 'proxy']);
      oneOf(t.measure, ONE_OF.measure, `${path}.measure`);
      oneOf(t.op, ONE_OF.op, `${path}.op`);
      number(t.value, `${path}.value`);
      oneOf(t.unit, ONE_OF.unit, `${path}.unit`);
      oneOf(t.averaging, ONE_OF.averaging, `${path}.averaging`);
      if ('proxy' in t) text(t.proxy, `${path}.proxy`);
      if ((t.measure === 'day_max_air_c') !== (t.averaging === 'day-max'))
        fail(path, 'day_max_air_c and day-max go together');
    } else if ('season' in t || 'clock' in t) {
      const key = 'season' in t ? 'season' : 'clock';
      object(t, path, [key]);
      const span = t[key];
      if (!object(span, `${path}.${key}`, ['from', 'to'])) return;
      const [good, example] =
        key === 'season' ? [isMonthDay, 'a month and day such as 06-01'] : [isClock, 'a time such as 10:00'];
      for (const end of ['from', 'to'])
        if (!good(span[end])) fail(`${path}.${key}.${end}`, `should be ${example}`);
      if (key === 'clock' && span.from === span.to) fail(`${path}.clock`, 'starts and ends at the same time');
    } else if ('setting' in t) {
      object(t, path, ['setting']);
      const s = t.setting;
      if (!object(s, `${path}.setting`, SETTING_KEYS)) return;
      if (Object.keys(s).length === 0) fail(`${path}.setting`, 'is empty');
      if ('where' in s) manyOf(s.where, ONE_OF.where, `${path}.setting.where`);
      if ('work' in s) manyOf(s.work, ONE_OF.work, `${path}.setting.work`);
      if ('sector' in s) manyOf(s.sector, ONE_OF.sector, `${path}.setting.sector`);
      if ('sectorUnclear' in s) {
        manyOf(s.sectorUnclear, ONE_OF.sector, `${path}.setting.sectorUnclear`);
        if (!('sector' in s)) fail(`${path}.setting`, 'sectorUnclear needs a sector beside it');
      }
      if ('longWork' in s && s.longWork !== true)
        fail(`${path}.setting.longWork`, 'should be true or left out');
      if ('usedToHeat' in s && typeof s.usedToHeat !== 'boolean')
        fail(`${path}.setting.usedToHeat`, 'should be true or false');
    } else if ('given' in t) {
      object(t, path, ['given', 'in']);
      if (t.given !== 'official_warning') fail(`${path}.given`, 'should be official_warning');
      manyOf(t.in, ONE_OF.warning, `${path}.in`);
    } else if ('cannotCheck' in t) {
      object(t, path, ['cannotCheck']);
      oneOf(t.cannotCheck, ONE_OF.cannotCheck, `${path}.cannotCheck`);
    } else if ('nioshLimit' in t) {
      object(t, path, ['nioshLimit']);
      oneOf(t.nioshLimit, ONE_OF.niosh, `${path}.nioshLimit`);
    } else if ('schedule' in t) {
      object(t, path, ['schedule', 'shadeAbove']);
      number(t.shadeAbove, `${path}.shadeAbove`);
      if (!Array.isArray(t.schedule) || t.schedule.length === 0)
        return fail(path, 'the schedule has no rows');
      t.schedule.forEach((row, i) => {
        const at = `${path}.schedule[${i}]`;
        if (!object(row, at, ['from', 'to', 'maxWetBulb'])) return;
        for (const k of ['from', 'to', 'maxWetBulb']) number(row[k], `${at}.${k}`);
        const before = (t.schedule as Json[])[i - 1];
        if (before && !((row.from as number) > (before.to as number))) fail(at, 'rows should run upwards');
      });
    } else fail(path, 'is not a condition this format knows');
  };

  const quoted = (c: Json, path: string, draft: boolean) => {
    text(c.article, `${path}.article`);
    if (object(c.quote, `${path}.quote`, ['lang', 'text'])) {
      text(c.quote.lang, `${path}.quote.lang`);
      text(c.quote.text, `${path}.quote.text`);
    }
    if (object(c.translation, `${path}.translation`, ['en', 'hi', 'status'])) {
      text(c.translation.en, `${path}.translation.en`);
      text(c.translation.hi, `${path}.translation.hi`);
      oneOf(c.translation.status, ['machine-drafted'], `${path}.translation.status`);
    }
    if (c.source === null) {
      if (!draft) fail(`${path}.source`, 'only a draft may leave out its source');
    } else if (object(c.source, `${path}.source`, ['url', 'sha256', 'readOn', 'file'])) {
      if (!/^https?:\/\/\S+$/.test(String(c.source.url)))
        fail(`${path}.source.url`, 'should be a web address');
      if (!/^[0-9a-f]{64}$/.test(String(c.source.sha256)))
        fail(`${path}.source.sha256`, 'should be the 64-character SHA-256 of the file that was read');
      if (!isDate(c.source.readOn)) fail(`${path}.source.readOn`, 'should be a date such as 2026-12-24');
      text(c.source.file, `${path}.source.file`);
    }
  };

  const QUOTED = ['article', 'quote', 'translation', 'source'];
  const clause = (c: unknown, path: string, draft: boolean) => {
    if (!object(c, path, ['id', ...QUOTED, 'when', 'duty', 'exceptions', 'option', 'support'])) return;
    text(c.id, `${path}.id`);
    quoted(c, path, draft);
    if (c.when !== null) test(c.when, `${path}.when`);
    const d = c.duty;
    const flags = ['paid', 'mayBeSplit', 'mayBeCombined', 'existingBreaksCount'];
    if (object(d, `${path}.duty`, ['kind', 'strength', 'text', ...DUTY_NUMBERS, ...flags])) {
      oneOf(d.kind, ONE_OF.duty, `${path}.duty.kind`);
      oneOf(d.strength, ONE_OF.strength, `${path}.duty.strength`);
      both(d.text, `${path}.duty.text`);
      for (const k of DUTY_NUMBERS)
        if (k in d && !((d[k] as number) > 0)) fail(`${path}.duty.${k}`, 'should be a number above 0');
      for (const k of flags)
        if (k in d && typeof d[k] !== 'boolean') fail(`${path}.duty.${k}`, 'should be true or false');
      if ('minutes' in d && !((d.minutes as number) <= (d.everyMinutes as number)))
        fail(`${path}.duty`, 'minutes of rest need an everyMinutes at least as long');
    }
    if (!Array.isArray(c.exceptions)) fail(`${path}.exceptions`, 'should be a list, empty if there are none');
    else
      c.exceptions.forEach((x, i) => {
        both(x, `${path}.exceptions[${i}]`);
      });
    if ('option' in c) text(c.option, `${path}.option`);
    if ('support' in c) {
      if (!Array.isArray(c.support)) fail(`${path}.support`, 'should be a list');
      else
        c.support.forEach((x, i) => {
          if (object(x, `${path}.support[${i}]`, QUOTED)) quoted(x, `${path}.support[${i}]`, draft);
        });
    }
  };

  const keys = ['id', 'law', 'country', 'name', 'instrument', 'authority', 'kind', 'inForce', 'scope'];
  if (!object(json, 'rule', [...keys, 'covers', 'legalMeasure', 'clauses', 'notes', 'encoded']))
    return { ok: false, errors };
  for (const k of ['id', 'law', 'country', 'instrument', 'authority']) text(json[k], k);
  both(json.name, 'name');
  both(json.scope, 'scope');
  both(json.legalMeasure, 'legalMeasure');
  oneOf(json.kind, ONE_OF.kind, 'kind');
  const span = json.inForce;
  if (object(span, 'inForce', ['from', 'to'])) {
    for (const k of ['from', 'to'])
      if (span[k] !== null && !isDate(span[k])) fail(`inForce.${k}`, 'should be a date or null');
    if (span.from && span.to && (span.from as string) > (span.to as string))
      fail('inForce', 'ends before it starts');
  }
  if ('covers' in json && object(json.covers, 'covers', ['where', 'sector', 'reason', 'hideOutside'])) {
    if ('where' in json.covers) manyOf(json.covers.where, ONE_OF.where, 'covers.where');
    if ('sector' in json.covers) manyOf(json.covers.sector, ONE_OF.sector, 'covers.sector');
    both(json.covers.reason, 'covers.reason');
  }
  if (!Array.isArray(json.clauses) || json.clauses.length === 0)
    fail('clauses', 'should be a list with at least one');
  else {
    json.clauses.forEach((c, i) => {
      clause(c, `clauses[${i}]`, json.kind === 'draft');
    });
    const ids = json.clauses.map((c) => (isObject(c) ? c.id : undefined));
    if (new Set(ids).size !== ids.length) fail('clauses', 'two clauses have the same id');
  }
  if (!Array.isArray(json.notes) || json.notes.some((n) => typeof n !== 'string'))
    fail('notes', 'should be a list of text');
  if (object(json.encoded, 'encoded', ['first', 'second', 'lawyerReviewed'])) {
    text(json.encoded.first, 'encoded.first');
    text(json.encoded.second, 'encoded.second');
    if (json.encoded.lawyerReviewed !== false)
      fail('encoded.lawyerReviewed', 'should be false. This format has no way yet to record a review');
  }
  return errors.length ? { ok: false, errors } : { ok: true, rule: json as unknown as RuleVersion };
}

/** Every comparison inside a condition, however deep. */
export function comparisonsIn(t: Test | null): Extract<Test, { measure: unknown }>[] {
  if (!t) return [];
  if ('all' in t) return t.all.flatMap(comparisonsIn);
  if ('any' in t) return t.any.flatMap(comparisonsIn);
  return 'measure' in t ? [t] : [];
}
