import type { Bi, Duty, Measure, RuleVersion, Test } from './types.ts';
import { isClock, isMonthDay } from './validate.ts';

export type DraftMeasure = Extract<Measure, 'wbgt_c' | 'air_c' | 'heat_index_f' | 'kma_apparent_c'>;

/** The line a visitor writes. Every part is a choice or a number, so nothing else can be printed as if it were law. */
export interface DraftLine {
  measure: DraftMeasure;
  /** gte reads "reaches", gt reads "goes above". */
  op: 'gt' | 'gte';
  value: number;
  unit: 'C' | 'F';
  clock: { from: string; to: string };
  season: { from: string; to: string };
  duty: { kind: 'stop' | 'shade' | 'water' } | { kind: 'rest'; minutes: number; everyMinutes: 60 | 120 };
}

export const DEFAULT_DRAFT: DraftLine = {
  measure: 'wbgt_c',
  op: 'gte',
  value: 32,
  unit: 'C',
  clock: { from: '00:00', to: '24:00' },
  season: { from: '03-01', to: '07-31' },
  duty: { kind: 'rest', minutes: 15, everyMinutes: 60 },
};

export const DRAFT_MEASURES: Record<DraftMeasure, Bi & { units: ('C' | 'F')[]; min: number; max: number }> = {
  wbgt_c: { en: 'WBGT', hi: 'WBGT', units: ['C', 'F'], min: -10, max: 50 },
  air_c: { en: 'the air temperature', hi: 'हवा का तापमान', units: ['C', 'F'], min: -40, max: 60 },
  heat_index_f: { en: 'the heat index', hi: 'हीट इंडेक्स', units: ['F'], min: 0, max: 60 },
  kma_apparent_c: {
    en: 'the Korean apparent temperature',
    hi: 'कोरियाई अनुभूत तापमान',
    units: ['C'],
    min: 0,
    max: 60,
  },
};

const MONTHS = {
  en: 'January February March April May June July August September October November December'.split(' '),
  hi: 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर'.split(' '),
};

const dayName = (md: string, lang: 'en' | 'hi') =>
  `${Number(md.slice(3))} ${MONTHS[lang][Number(md.slice(0, 2)) - 1]}`;

/** What is wrong with a draft, in words, or an empty list. */
export function checkDraft(d: DraftLine): Bi[] {
  const out: Bi[] = [];
  const m = DRAFT_MEASURES[d.measure];
  if (!m || !['gt', 'gte'].includes(d.op) || !m.units.includes(d.unit))
    return [{ en: 'That measure and unit do not go together.', hi: 'यह माप और इकाई साथ नहीं चलते।' }];
  const [min, max] = d.unit === 'F' ? [m.min * 1.8 + 32, m.max * 1.8 + 32] : [m.min, m.max];
  if (!(d.value >= min && d.value <= max))
    out.push({
      en: `Choose a limit from ${min} to ${max} °${d.unit}.`,
      hi: `${min} से ${max} °${d.unit} के बीच सीमा चुनें।`,
    });
  if (!isClock(d.clock.from) || !isClock(d.clock.to) || d.clock.from === d.clock.to)
    out.push({ en: 'The start and end times must differ.', hi: 'शुरू और ख़त्म होने का समय अलग होना चाहिए।' });
  if (!isMonthDay(d.season.from) || !isMonthDay(d.season.to))
    out.push({ en: 'Choose a first and last day.', hi: 'पहला और आख़िरी दिन चुनें।' });
  if (
    d.duty.kind === 'rest' &&
    !(d.duty.minutes >= 5 && d.duty.minutes <= 60 && [60, 120].includes(d.duty.everyMinutes))
  )
    out.push({ en: 'Rest can be 5 to 60 minutes.', hi: 'आराम 5 से 60 मिनट हो सकता है।' });
  if (!['rest', 'stop', 'shade', 'water'].includes(d.duty.kind))
    out.push({ en: 'Choose what the employer must do.', hi: 'चुनें कि नियोक्ता को क्या करना होगा।' });
  return out;
}

function dutyOf(d: DraftLine): Duty {
  switch (d.duty.kind) {
    case 'rest': {
      const { minutes, everyMinutes } = d.duty;
      const long = everyMinutes === 120;
      return {
        kind: 'rest',
        strength: 'required',
        minutes,
        everyMinutes,
        text: {
          en: `${minutes} minutes' rest every ${long ? '2 hours' : 'hour'}`,
          hi: `हर ${long ? '2 घंटे' : 'घंटे'} में ${minutes} मिनट आराम`,
        },
      };
    }
    case 'stop':
      return { kind: 'stop', strength: 'required', text: { en: 'stop work', hi: 'काम रोकना' } };
    case 'shade':
      return { kind: 'shade', strength: 'required', text: { en: 'shade close by', hi: 'पास में छाया' } };
    case 'water':
      return {
        kind: 'water',
        strength: 'required',
        text: { en: 'cool drinking water, free of charge', hi: 'ठंडा पीने का पानी, बिना पैसे लिए' },
      };
  }
}

/** The line as a sentence, in the manner of the statutes around it. */
export function draftSentence(d: DraftLine): Bi {
  const m = DRAFT_MEASURES[d.measure];
  const wholeDay = d.clock.from === '00:00' && d.clock.to === '24:00';
  const en = {
    rest:
      d.duty.kind === 'rest'
        ? `give ${d.duty.minutes} minutes' rest every ${d.duty.everyMinutes === 120 ? '2 hours' : 'hour'}`
        : '',
    stop: 'stop the work',
    shade: 'provide shade close by',
    water: 'provide cool drinking water, free of charge',
  }[d.duty.kind];
  const hi = {
    rest:
      d.duty.kind === 'rest'
        ? `हर ${d.duty.everyMinutes === 120 ? '2 घंटे' : 'घंटे'} में ${d.duty.minutes} मिनट आराम देगा`
        : '',
    stop: 'काम रोकेगा',
    shade: 'पास में छाया का इंतज़ाम करेगा',
    water: 'ठंडा पीने का पानी बिना पैसे लिए देगा',
  }[d.duty.kind];
  const between = `between ${dayName(d.season.from, 'en')} and ${dayName(d.season.to, 'en')}`;
  return {
    en: `When ${m.en} ${d.op === 'gte' ? 'reaches' : 'goes above'} ${d.value} °${d.unit}, ${wholeDay ? 'at any hour' : `from ${d.clock.from} to ${d.clock.to}`}, ${between}, the employer shall ${en}.`,
    hi: `${dayName(d.season.from, 'hi')} से ${dayName(d.season.to, 'hi')} के बीच, ${wholeDay ? 'किसी भी घंटे' : `${d.clock.from} से ${d.clock.to} तक`}, जब ${m.hi} ${d.value} °${d.unit} ${d.op === 'gte' ? 'तक पहुँचे' : 'से ऊपर जाए'}, तो नियोक्ता ${hi}।`,
  };
}

/** Turns a visitor's line into a rule the engine treats like any other. Throws when the line does not pass checkDraft. */
export function draftRule(d: DraftLine): RuleVersion {
  const wrong = checkDraft(d)[0];
  if (wrong) throw new RangeError(wrong.en);
  const parts: Test[] = [
    { measure: d.measure, op: d.op, value: d.value, unit: d.unit, averaging: 'instant' },
  ];
  if (!(d.clock.from === '00:00' && d.clock.to === '24:00')) parts.push({ clock: d.clock });
  if (!(d.season.from === '01-01' && d.season.to === '12-31')) parts.push({ season: d.season });
  const sentence = draftSentence(d);
  return {
    id: 'draft',
    law: 'draft',
    country: 'draft',
    name: { en: 'Your draft. Not a law.', hi: 'आपका मसौदा। यह कानून नहीं है।' },
    instrument: 'A line written on HeatClause',
    authority: 'Drafted by a visitor to HeatClause',
    kind: 'draft',
    inForce: { from: null, to: null },
    scope: { en: 'Every kind of work, everywhere.', hi: 'हर तरह का काम, हर जगह।' },
    legalMeasure: { en: 'Whatever the line names.', hi: 'जो इस पंक्ति में लिखा है।' },
    clauses: [
      {
        id: 'draft-1',
        article: 'The missing line',
        quote: { lang: 'en', text: sentence.en },
        translation: { ...sentence, status: 'machine-drafted' },
        source: null,
        when: parts.length === 1 ? (parts[0] as Test) : { all: parts },
        duty: dutyOf(d),
        exceptions: [],
      },
    ],
    notes: [],
    encoded: { first: 'a visitor', second: 'none', lawyerReviewed: false },
  };
}

const SHORT: Record<DraftMeasure, string> = {
  wbgt_c: 'wbgt',
  air_c: 'air',
  heat_index_f: 'hi',
  kma_apparent_c: 'kma',
};

/** A draft as a short piece of a web address, such as `wbgt-gte-32C-0000-2400-0301-0731-rest15x60`. */
export function encodeDraft(d: DraftLine): string {
  const flat = (s: string) => s.replace(/\D/g, '');
  const duty = d.duty.kind === 'rest' ? `rest${d.duty.minutes}x${d.duty.everyMinutes}` : d.duty.kind;
  return [
    SHORT[d.measure],
    d.op,
    // A minus sign would read as a separator.
    `${String(d.value).replace('-', 'm')}${d.unit}`,
    flat(d.clock.from),
    flat(d.clock.to),
    flat(d.season.from),
    flat(d.season.to),
    duty,
  ].join('-');
}

/** Reads what encodeDraft wrote. Null for anything else: an address can be edited by anyone. */
export function decodeDraft(s: string): DraftLine | null {
  const m =
    /^(wbgt|air|hi|kma)-(gte?)-(m?\d{1,3}(?:\.\d{1,2})?)([CF])-(\d\d)(\d\d)-(\d\d)(\d\d)-(\d\d)(\d\d)-(\d\d)(\d\d)-(stop|shade|water|rest(\d{1,2})x(60|120))$/.exec(
      s,
    );
  if (!m) return null;
  const [, short, op, value, unit, h1, m1, h2, m2, mo1, d1, mo2, d2, duty, minutes, every] = m;
  const draft: DraftLine = {
    measure: (Object.keys(SHORT) as DraftMeasure[]).find((k) => SHORT[k] === short) as DraftMeasure,
    op: op as DraftLine['op'],
    value: Number((value as string).replace('m', '-')),
    unit: unit as 'C' | 'F',
    clock: { from: `${h1}:${m1}`, to: `${h2}:${m2}` },
    season: { from: `${mo1}-${d1}`, to: `${mo2}-${d2}` },
    duty: minutes
      ? { kind: 'rest', minutes: Number(minutes), everyMinutes: Number(every) as 60 | 120 }
      : { kind: duty as 'stop' | 'shade' | 'water' },
  };
  return checkDraft(draft).length ? null : draft;
}
