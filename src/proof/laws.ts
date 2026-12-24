/** What the texts say, at and around every number and date a check can turn on. */
import { breaksMeet, type Duty } from '../core/index.ts';
import type { Check, Group } from './harness.ts';
import { clause, clauseSource, day, exact, hourOf, lawOf, rule, yesNo } from './run.ts';

const check = (
  id: string,
  claim: string,
  source: Check['source'],
  expected: Check['expected'],
  run: Check['run'],
): Check => ({
  id,
  claim,
  source,
  expected,
  run,
});

const qa = (wbgt: number) =>
  clause('qa-2021', 'qa-4-9', { wbgt: exact(wbgt) }).state === 'applied' ? 'stop' : 'no stop';

/** The midday ban needs no measurement: only the date and the clock. */
const ban = async (date: string, hour: number, minute = 0) => {
  const r = lawOf(await day('doha', date, hour, { minute }), 'qa');
  const c = r.hours[hour]?.clauses.find((x) => x.clauseId === 'qa-2');
  if (!c) throw new Error('No midday ban');
  return c.part ? `until ${c.part.to}` : yesNo(c);
};

const DECREE = 'qa-4-9';

const qatar: Group = {
  id: 'qatar',
  title: 'Qatar: the limit and the midday ban',
  about:
    'The Arabic says work stops when the reading is more than 32.1, and at set hours in summer whatever the reading.',
  checks: [
    check(
      'Q1',
      "Qatar's limit is not reached at exactly 32.1",
      clauseSource('qa-2021', DECREE),
      'no stop',
      () => qa(32.1),
    ),
    check('Q2', 'It is reached at 32.11', clauseSource('qa-2021', DECREE), 'stop', () => qa(32.11)),
    check(
      'Q3',
      'The midday ban starts on 1 June: at 10:30 on 31 May and on 1 June',
      clauseSource('qa-2021', 'qa-2'),
      'no, yes',
      async () => `${await ban('2026-05-31', 10, 30)}, ${await ban('2026-06-01', 10, 30)}`,
    ),
    check(
      'Q4',
      'and ends after 15 September: at 11:00 on the 15th and on the 16th',
      clauseSource('qa-2021', 'qa-2'),
      'yes, no',
      async () => `${await ban('2026-09-15', 11)}, ${await ban('2026-09-16', 11)}`,
    ),
    check(
      'Q5',
      'It runs from 10:00 to 15:30: the hours 9, 10, 15 and 16 on 1 July',
      clauseSource('qa-2021', 'qa-2'),
      'no, yes, until 15:30, no',
      async () => (await Promise.all([9, 10, 15, 16].map((h) => ban('2026-07-01', h)))).join(', '),
    ),
  ],
};

/** China's tiers run on the day's official forecast, which the user types. */
const forecast = (high: number, clauseId: string) => clause('cn-2012', clauseId, {}, { forecastHighC: high });
const cnDuty = (id: string): Duty => rule('cn-2012').clauses.find((c) => c.id === id)?.duty as Duty;
const tier = (high: number) =>
  ['cn-8-1', 'cn-8-2', 'cn-8-3'].find((id) => forecast(high, id).state === 'applied');
const answer = (high: number) => {
  const id = tier(high);
  if (!id) return 'no';
  const d = cnDuty(id);
  return d.kind === 'limit-hours' ? `${d.maxHours} h` : d.kind;
};

const china: Group = {
  id: 'china',
  title: 'China: three tiers on the forecast',
  about:
    "China's 2012 measure acts on the day's official forecast high. Its Article 24 says the number named is included.",
  checks: [
    check(
      'C1',
      'China stops outdoor work at a forecast of 40.0 °C',
      clauseSource('cn-2012', 'cn-8-1'),
      'stop',
      () => answer(40),
    ),
    check('C2', 'At 39.9 °C the day is limited to 6 hours', clauseSource('cn-2012', 'cn-8-2'), '6 h', () =>
      answer(39.9),
    ),
    check(
      'C3',
      'with none in the hottest 3 hours',
      clauseSource('cn-2012', 'cn-8-2'),
      '3 h',
      () => `${cnDuty(tier(39.9) as string).notInHottestHours} h`,
    ),
    check('C4', '37.0 °C is already in the 6-hour tier', clauseSource('cn-2012', 'cn-8-2'), '6 h', () =>
      answer(37),
    ),
    check(
      'C5',
      '36.9 °C means rotating work and no overtime',
      clauseSource('cn-2012', 'cn-8-3'),
      'rotate',
      () => answer(36.9),
    ),
    check('C6', '35.0 °C counts and 34.9 °C does not', clauseSource('cn-2012', 'cn-8-3'), 'yes, no', () =>
      [35, 34.9].map((t) => (tier(t) ? 'yes' : 'no')).join(', '),
    ),
  ],
};

const SG_FAQ = {
  title: 'Ministry of Manpower, FAQs on heat stress measures for outdoor work',
  url: 'https://www.mom.gov.sg/heat-stress-measures-for-outdoor-work/faqs-on-heat-stress-measures-for-outdoor-work',
};
const faq = (where: string) => ({ ...SG_FAQ, where });
const sg = (wbgt: number) => hourOf('sg-2026', { wbgt: exact(wbgt) });
const sgDuty = (id: string): Duty => rule('sg-2026').clauses.find((c) => c.id === id)?.duty as Duty;
/** The minutes of the required rest at a reading, or "none". */
const sgRest = (wbgt: number) => {
  const c = sg(wbgt).clauses.find((x) => x.clauseId === 'sg-2026-10');
  return c?.state === 'applied' ? (sgDuty('sg-2026-10').minutes as number) : 'none';
};
const met = (breaks: { atMinute: number; minutes: number }[], worked: number) =>
  breaksMeet(sgDuty('sg-2026-10'), breaks, worked) ? 'met' : 'not met';

const singapore: Group = {
  id: 'singapore',
  title: 'Singapore: rest by the hour',
  about: "The ministry's figures, and its own answers about what counts as a break.",
  checks: [
    check(
      'S1',
      'Singapore asks 10 minutes of rest an hour at 32.0, for heavy work',
      clauseSource('sg-2026', 'sg-2026-10'),
      10,
      () => sgRest(32),
    ),
    check('S2', 'It requires none at 31.99', clauseSource('sg-2026', 'sg-2026-10'), 'none', () =>
      sgRest(31.99),
    ),
    check(
      'S3',
      'At 33.0 the required rest is still 10 minutes; 15 is recommended',
      clauseSource('sg-2026', 'sg-2026-15'),
      '10 required, 15 recommended',
      () => {
        const applied = sg(33).clauses.filter((c) => c.state === 'applied');
        return applied
          .map((c) => sgDuty(c.clauseId))
          .filter((d) => d.kind === 'rest')
          .map((d) => `${d.minutes} ${d.strength}`)
          .sort()
          .join(', ');
      },
    ),
    check(
      'S4',
      'The version changes on 1 December 2026',
      {
        ...clauseSource('sg-2026', 'sg-2026-10'),
        where: 'heat stress chart, "effective from 1 December 2026"',
      },
      'sg-2024, sg-2026',
      async () =>
        (
          await Promise.all(
            ['2026-11-30', '2026-12-01'].map(async (d) => lawOf(await day('singapore', d, 12), 'sg').version),
          )
        ).join(', '),
    ),
    check(
      'S5',
      'A 10-minute break may not be split into 5 and 5',
      faq('can the break be split'),
      'not met',
      () =>
        met(
          [
            { atMinute: 10, minutes: 5 },
            { atMinute: 40, minutes: 5 },
          ],
          60,
        ),
    ),
    check(
      'S6',
      '100 minutes of work and then 20 of rest does not do',
      faq('can the rest be combined for every 2 hours'),
      'not met',
      () => met([{ atMinute: 100, minutes: 20 }], 120),
    ),
    check(
      'S7',
      'A 15-minute tea break inside the hour counts',
      faq('a scheduled 15-minute tea break'),
      'met',
      () => met([{ atMinute: 30, minutes: 15 }], 60),
    ),
    check(
      'S8',
      'The heat breaks are paid time',
      faq('are the breaks paid'),
      true,
      () => sgDuty('sg-2026-10').paid === true,
    ),
  ],
};

const kr = (kmaC: number) => hourOf('kr-2025', { kmaC: exact(kmaC) });
const krDuty = (id: string) => rule('kr-2025').clauses.find((c) => c.id === id)?.duty as Duty;
const krLaw = async (date: string) => lawOf(await day('seoul', date, 12), 'kr').status;

/** Two statuses in words, so that the proof page reads without knowing the library's names. */
const inWords: Record<string, string> = {
  notRead: 'cannot say',
  evaluated: 'in force',
};
const began = (before: string, after: string) => [before, after].map((x) => inWords[x] ?? x).join(', then ');

const korea: Group = {
  id: 'korea',
  title: 'South Korea: apparent temperature',
  about: 'Since July 2025 two lines: 31 °C for heat-wave work and 33 °C for a rest every two hours.',
  checks: [
    check(
      'K1',
      'Korea asks 20 minutes of rest within every 2 hours at 33.0',
      clauseSource('kr-2025', 'kr-560-3'),
      '20/120',
      () => {
        const d = krDuty(kr(33).strongest as string);
        return `${d.minutes}/${d.everyMinutes}`;
      },
    ),
    check(
      'K2',
      'At 32.99 it asks for one of three measures',
      clauseSource('kr-2025', 'kr-560-2'),
      'one-of',
      () => krDuty(kr(32.99).strongest as string).kind,
    ),
    check(
      'K3',
      '31.0 is heat-wave work and 30.99 is not',
      clauseSource('kr-2025', 'kr-560-2'),
      'yes, no',
      () => [31, 30.99].map((t) => (kr(t).state === 'applied' ? 'yes' : 'no')).join(', '),
    ),
    check(
      'K4',
      'The rule began on 17 July 2025: asked on the 16th and the 17th',
      { ...clauseSource('kr-2025', 'kr-560-3'), where: 'amendment note 신설 2025. 7. 17.' },
      'cannot say, then in force',
      async () => began(await krLaw('2025-07-16'), await krLaw('2025-07-17')),
    ),
  ],
};

/** Japan's two tests define one thing, a hot place. */
const hot = (wbgt: number, air: number) =>
  clause('jp-2026', 'jp-612-2-2026', { wbgt: exact(wbgt), air: exact(air) }).state === 'applied'
    ? 'yes'
    : 'no';
const circular = rule('jp-2026').clauses[0]?.support?.[0];
const jpSource = {
  title: 'Ministry of Health, Labour and Welfare circular 基発0520第6号',
  where: circular?.article ?? '',
  url: circular?.source?.url ?? '',
};
const jpOn = async (date: string) => lawOf(await day('tokyo', date, 12), 'jp');

const japan: Group = {
  id: 'japan',
  title: 'Japan: what makes a place hot',
  about: 'The article says "hot place"; the circular gives the two numbers.',
  checks: [
    check('J1', 'In Japan a WBGT of 28.0 makes a hot place', jpSource, 'yes', () => hot(28, 25)),
    check('J2', 'So does an air temperature of 31.0', jpSource, 'yes', () => hot(20, 31)),
    check('J3', '27.99 with 30.99 does not', jpSource, 'no', () => hot(27.99, 30.99)),
    check(
      'J4',
      'The rule began on 1 June 2025',
      clauseSource('jp-2025', 'jp-612-2-2025'),
      'cannot say, then in force',
      async () => began((await jpOn('2025-05-31')).status, (await jpOn('2025-06-01')).status),
    ),
    check(
      'J5',
      'Its wording changed on 1 April 2026',
      clauseSource('jp-2026', 'jp-612-2-2026'),
      'the 2025 text, then the 2026 text',
      async () =>
        [await jpOn('2026-03-31'), await jpOn('2026-04-01')]
          .map((r) => (r.version ?? 'none').replace(/^jp-(\d+)$/, 'the $1 text'))
          .join(', then '),
    ),
  ],
};

const air = (f: number) => exact(((f - 32) * 5) / 9);
const ca = (id: string, airC: number, sector: 'construction' | 'agriculture' = 'construction') =>
  clause('us-ca-2015', id, { air: exact(airC) }, { sector });
const rests = (ruleId: string, held: Parameters<typeof hourOf>[1], plan?: string): string => {
  const r = rule(ruleId);
  const found = hourOf(ruleId, held).clauses.flatMap((h) => {
    const c = r.clauses.find((x) => x.id === h.clauseId);
    return c && h.state === 'applied' && c.duty.kind === 'rest' && c.option === plan ? [c.duty] : [];
  });
  const most = found.sort(
    (a, b) =>
      (b.minutes as number) / (b.everyMinutes as number) - (a.minutes as number) / (a.everyMinutes as number),
  )[0];
  return most ? `${most.minutes}/${most.everyMinutes}` : 'none';
};
const light = (hi: number) =>
  hourOf('us-or-2022', { heatIndexF: exact(hi) }, { work: 'light' }).state === 'applied'
    ? 'covered'
    : 'exempt';

const unitedStates: Group = {
  id: 'united-states',
  title: 'California, Washington and Oregon',
  about: 'Three states, three measures, and the difference between "exceeds" and "equals or exceeds".',
  checks: [
    check(
      'U1',
      'California asks for shade above, not at, 80 °F',
      clauseSource('us-ca-2015', 'ca-d-1'),
      'no, yes',
      () => [80, 80.1].map((f) => yesNo(ca('ca-d-1', air(f).value))).join(', '),
    ),
    check(
      'U2',
      'High-heat procedures start at exactly 95 °F, which is 35.0 °C',
      clauseSource('us-ca-2015', 'ca-e'),
      'yes',
      () => yesNo(ca('ca-e', 35)),
    ),
    check(
      'U3',
      'Only farm work gets the 10-minute rest every 2 hours at 95 °F',
      clauseSource('us-ca-2015', 'ca-e-6'),
      'farm yes, building no',
      () => `farm ${yesNo(ca('ca-e-6', 35, 'agriculture'))}, building ${yesNo(ca('ca-e-6', 35))}`,
    ),
    check(
      'U4',
      'In Washington 32.2 °C is below 90 °F, and 90 °F brings 10 minutes in 2 hours',
      clauseSource('us-wa-2023', 'wa-t2-90'),
      'none, 10/120',
      () => `${rests('us-wa-2023', { air: exact(32.2) })}, ${rests('us-wa-2023', { air: air(90) })}`,
    ),
    check(
      'U5',
      'From 100 °F it is 15 minutes an hour',
      clauseSource('us-wa-2023', 'wa-t2-100'),
      '15/60',
      () => rests('us-wa-2023', { air: air(100) }),
    ),
    check(
      'U6',
      "Oregon's Table 1 at heat index 90 and 100",
      clauseSource('us-or-2022', 'or-t1-90'),
      '10/120, 15/60',
      () => [90, 100].map((v) => rests('us-or-2022', { heatIndexF: exact(v) }, 'Table 1')).join(', '),
    ),
    check(
      'U7',
      "Oregon's Table 2 at 90, 95, 100 and 105",
      clauseSource('us-or-2022', 'or-t2-90'),
      '10/120, 20/60, 30/60, 40/60',
      () =>
        [90, 95, 100, 105].map((v) => rests('us-or-2022', { heatIndexF: exact(v) }, 'Table 2')).join(', '),
    ),
    check(
      'U8',
      'In Oregon light work is exempt below 90 °F: at 85 and at 90',
      { ...clauseSource('us-or-2022', 'or-4'), where: 'OAR 437-002-0156(1)(b)(A), page J-93' },
      'exempt, covered',
      () => `${light(85)}, ${light(90)}`,
    ),
  ],
};

const warned = (officialWarning?: 'none' | 'yellow' | 'orange' | 'red') =>
  clause('es-2023', 'es-da-3', {}, officialWarning ? { officialWarning } : {});

const spain: Group = {
  id: 'spain',
  title: "Spain: the weather agency's warning",
  about:
    'Spain sets two conditions: an official warning, which this tool cannot know unless you type it, and other measures not being enough, which it cannot know at all.',
  checks: [
    check(
      'E1',
      'An orange or red warning alone is not enough to say the duty applied, only that it may have; a yellow one brings none',
      clauseSource('es-2023', 'es-da-3'),
      'may, may, not',
      () => (['orange', 'red', 'yellow'] as const).map((w) => warned(w).state).join(', '),
    ),
    check(
      'E2',
      'No warning typed is "cannot say", not "no duty"',
      clauseSource('es-2023', 'es-da-3'),
      'unknown',
      () => warned().state,
    ),
  ],
};

const goaLimit = (dry: number, globe?: number) =>
  clause(
    'in-ga-factories',
    'ga-24-schedule',
    { air: exact(dry), wetBulb: exact(27), ...(globe === undefined ? {} : { globe: exact(globe) }) },
    { where: 'indoor' },
  ).margin?.limit ?? Number.NaN;
const goa = (where: string) => ({ ...clauseSource('in-ga-factories', 'ga-24-schedule'), where });

const india: Group = {
  id: 'india',
  title: 'India: what there is, and what there is not',
  about: "One state's factory table, and two central rules that set no temperature for work in the sun.",
  checks: [
    check(
      'G1',
      'Goa: with a dry bulb of 37 °C the wet bulb allowed is 28.5 °C',
      goa('rule 24 Schedule, page 33'),
      28.5,
      () => goaLimit(37),
    ),
    check(
      'G2',
      'A dry bulb of 34.5 °C, between two rows, takes the higher row',
      goa('rule 24(1), "the higher of these two"'),
      28.5,
      () => goaLimit(34.5),
    ),
    check(
      'G3',
      'A hotter globe replaces the dry bulb: dry 36, globe 41',
      goa('first proviso, page 33'),
      28,
      () => goaLimit(36, 41),
    ),
    check(
      'N1',
      "India's 1998 temperature is for tunnels, with nothing for work in the sun",
      clauseSource('in-1998', 'in-1998-165'),
      'no number for work in the sun; 29 °C for tunnels',
      async () => {
        const r = lawOf(await day('patna', '2024-05-30', 13), 'in');
        const quote = rule('in-1998').clauses[0]?.quote.text ?? '';
        const tunnels = /twenty-nine degree centigrade/.test(quote) && /tunnelling/.test(quote);
        return `${r.status === 'noNumber' ? 'no number for work in the sun' : r.status}; ${tunnels ? '29 °C for tunnels' : 'not found'}`;
      },
    ),
    check(
      'N2',
      'The 2026 central rules start on 8 May 2026 and give no number',
      { ...clauseSource('in-2026', 'in-31-vii'), where: 'G.S.R. 345(E), rule 31(vii)' },
      '7 May: 1998 rules, no number; 8 May: 2026 rules, no number',
      async () =>
        (
          await Promise.all(
            ['2026-05-07', '2026-05-08'].map(async (d) => {
              const r = lawOf(await day('patna', d, 13), 'in');
              const rules =
                r.version === 'in-1998' ? '1998 rules' : r.version === 'in-2026' ? '2026 rules' : r.version;
              return `${Number(d.slice(8))} May: ${rules}, ${r.status === 'noNumber' ? 'no number' : r.status}`;
            }),
          )
        ).join('; '),
    ),
  ],
};

const ILO = {
  title: 'ILO, Heat at work: implications for safety and health (MEOSHW/2026)',
  where: 'Table 1, page 19',
  url: 'https://www.ilo.org/sites/default/files/2026-03/MEOSHW-2026-EN.pdf',
};

/** The top line of a rule, as an operator and a number. */
function topLine(ruleId: string, clauseId: string): string {
  const find = (t: unknown): { op: string; value: number } | undefined => {
    const node = t as { all?: unknown[]; any?: unknown[]; op?: string; value?: number };
    if (node.op !== undefined) return node as { op: string; value: number };
    return (node.all ?? node.any ?? []).map(find).find(Boolean);
  };
  const c = find(rule(ruleId).clauses.find((x) => x.id === clauseId)?.when);
  return `${c?.op === 'gt' ? '>' : '≥'} ${c?.value}`;
}

const international: Group = {
  id: 'ilo',
  title: 'Against an international table',
  about:
    'The International Labour Organization prints a table of national limits. Where it differs from the law text, this follows the law and shows the difference.',
  checks: [
    check('I1', "Our Singapore top line matches the ILO's", ILO, '≥ 33', () =>
      topLine('sg-2026', 'sg-2026-15'),
    ),
    {
      ...check('I2', "Qatar's operator, against the ILO's", ILO, '≥ 32.1', () =>
        topLine('qa-2021', 'qa-4-9'),
      ),
      knownDifference:
        'The ILO prints "at least 32.1". The Arabic of Article 4(9) says يزيد على, "exceeds", so this tool stops work only above 32.1.',
    },
    {
      ...check('I3', "China's operator, against the ILO's", ILO, '> 40', () => topLine('cn-2012', 'cn-8-1')),
      knownDifference:
        'The ILO prints "more than 40". Article 24 of the measure says 以上 includes the number named, so 40 itself stops work.',
    },
  ],
};

export const lawGroups: Group[] = [
  qatar,
  china,
  singapore,
  korea,
  japan,
  unitedStates,
  spain,
  india,
  international,
];
