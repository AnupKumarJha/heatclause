import { useEffect, useState } from 'preact/hooks';
import {
  type Clause,
  type Column,
  type DayResult,
  dateWords,
  ESTIMATED,
  fingerprint,
  type HourInput,
  type LawHour,
  type LawResult,
  NOT_ADVICE,
  plansAt,
  RULES,
  RULES_VERSION,
  STATE_RULES,
} from '../../core/index.ts';
import { testWords } from '../limits.ts';
import { agreedWords, S, tidy } from '../words.ts';
import { Drawing, PAPER } from './shadow.tsx';
import { Statute, useLang, useText } from './shell.tsx';

const R = {
  title: { en: 'What each law asked for, hour by hour', hi: 'हर कानून ने हर घंटे क्या माँगा' },
  lawAsOf: { en: 'Law as it stood on {date}.', hi: 'कानून, जैसा {date} को था।' },
  key: {
    en: 'A applied. M+ may have applied, estimate over the limit. M− may have applied, estimate just under. M may have applied, a condition cannot be checked. – no duty found. ? cannot say.',
    hi: 'A लागू था। M+ लागू हो सकता था, अनुमान सीमा से ऊपर। M− लागू हो सकता था, अनुमान थोड़ा नीचे। M लागू हो सकता था, एक शर्त जाँची नहीं जा सकती। – कोई कर्तव्य नहीं मिला। ? कह नहीं सकते।',
  },
  hours: { en: 'Hours', hi: 'घंटे' },
  meterRow: { en: 'Read on a meter', hi: 'मीटर से पढ़ा गया' },
  low: { en: 'WBGT could be as low as', hi: 'WBGT इतना कम हो सकता है' },
  high: { en: 'WBGT could be as high as', hi: 'WBGT इतना ज़्यादा हो सकता है' },
  noNumber: {
    en: 'no number for this work in the central rules',
    hi: 'केंद्रीय नियमों में इस काम के लिए कोई संख्या नहीं',
  },
  notRead: {
    en: 'cannot say: the version read began on {date}, and what applied before has not been read',
    hi: 'कह नहीं सकते: पढ़ा गया संस्करण {date} से लागू है, उससे पहले का कानून नहीं पढ़ा गया',
  },
  plans: {
    en: '{law}: the employer had to pick one of these plans, and which one is not known',
    hi: '{law}: नियोक्ता को इनमें से एक योजना चुननी थी, कौन-सी चुनी यह मालूम नहीं',
  },
  plan: { en: '{plan}, if chosen', hi: '{plan}, अगर चुनी गई' },
  worth: { en: 'What M+ is worth on a WBGT limit.', hi: 'WBGT सीमा पर M+ का मतलब।' },
  homeLaw: { en: 'What the law of this place says', hi: 'इस जगह का कानून क्या कहता है' },
  mixed: {
    en: 'Hours marked • rest on a meter reading. All others are estimated from weather data, not measured on site.',
    hi: '• वाले घंटे मीटर की रीडिंग पर टिके हैं। बाकी सब मौसम के आँकड़ों से अनुमान हैं, मौके पर नापे नहीं गए।',
  },
  when: { en: 'When {test}: {duty}.', hi: 'जब {test}: {duty}।' },
  clauses: {
    en: 'Every clause that applied or may have applied, with its hours. The table shows each law’s strongest certain answer.',
    hi: 'हर धारा जो लागू थी या हो सकती थी, अपने घंटों के साथ। तालिका में हर कानून का सबसे मज़बूत पक्का उत्तर है।',
  },
  rulesVersion: { en: 'Rules {v}. Fingerprint of the inputs: {f}', hi: 'नियम {v}। इनपुट का फ़िंगरप्रिंट: {f}' },
};

const letter = (h: { state: LawHour['state']; lean?: 'over' | 'under' } | undefined): string =>
  !h
    ? ''
    : h.state === 'applied'
      ? 'A'
      : h.state === 'may'
        ? { over: 'M+', under: 'M−', none: 'M' }[h.lean ?? 'none']
        : h.state === 'unknown'
          ? '?'
          : '–';

/** "7–16, 18": runs of clock hours. */
function runs(hours: number[]): string {
  const out: [number, number][] = [];
  for (const h of hours) {
    const last = out.at(-1);
    if (last && last[1] === h - 1) last[1] = h;
    else out.push([h, h]);
  }
  return out.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ');
}

interface Props {
  day: DayResult;
  columns: Column[];
  column: number;
  placeName: string;
  work: string;
}

/** One sheet of paper. It is on the page at all times and shows only in print. */
export function Record({ day, columns, column, placeName, work }: Props) {
  const t = useText();
  const lang = useLang();
  const [print, setPrint] = useState('');
  useEffect(() => {
    let live = true;
    fingerprint(day).then((f) => live && setPrint(f));
    return () => {
      live = false;
    };
  }, [day]);
  const at = columns[column];
  const laws = [day.health, ...day.laws];
  const clockOf = (i: number) => columns[i]?.hour ?? i;
  const lines = laws.flatMap((law) => {
    const rule = RULES.find((r) => r.id === law.version);
    return (rule?.clauses ?? []).flatMap((c: Clause) => {
      // Of a plan's table only the row an hour reached is asked for, so the rows under it are left out of that hour.
      const states = law.hours.map((h) => {
        const own = h.clauses.find((x) => x.clauseId === c.id);
        const plan = c.option && rule && plansAt(rule, h).find((p) => p.option === c.option);
        return !plan || plan.reached === own || plan.possible === own ? own : undefined;
      });
      const applied = states.flatMap((s, i) => (s?.state === 'applied' ? [clockOf(i)] : []));
      const may = states.flatMap((s, i) => (s?.state === 'may' ? [clockOf(i)] : []));
      return c.when && applied.length + may.length > 0 ? [{ law, c, applied, may }] : [];
    });
  });
  const plain = lines.filter(({ c }) => !c.option);
  const planned = laws.flatMap((law) => {
    const mine = lines.filter((l) => l.law === law && l.c.option);
    return mine.length ? [{ law, mine }] : [];
  });
  const line = ({ c, applied, may }: (typeof lines)[number]) => (
    <>
      {tidy(
        t(R.when, {
          test: testWords(c.when as NonNullable<Clause['when']>, lang),
          duty: c.duty.text[lang],
        }),
      )}{' '}
      <b>
        {[applied.length > 0 && `A ${runs(applied)}`, may.length > 0 && `M ${runs(may)}`]
          .filter(Boolean)
          .join('; ')}
        .
      </b>
    </>
  );
  /** Said across a row that has no hours, so that a finding is not mistaken for a gap. */
  const across = (law: LawResult): string =>
    law.status === 'noNumber'
      ? t(R.noNumber)
      : law.status === 'notRead'
        ? t(R.notRead, { date: dateWords(law.startsOn as string, lang) })
        : (law.reason?.[lang] ?? '');
  // The WBGT limits that only may have applied on an estimate, worst first: what such an estimate was worth belongs here.
  const limits = laws.flatMap((law) =>
    law.hours.flatMap((h) =>
      h.clauses.flatMap((c) =>
        c.state === 'may' && c.lean === 'over' && c.margin?.measure === 'wbgt_c' ? [c.margin.limit] : [],
      ),
    ),
  );
  const worth = limits.length ? agreedWords(Math.max(...limits)) : null;
  const home = laws.find((l) => l.law === day.place.homeLaw);
  const homeRule = RULES.find((r) => r.id === home?.version);
  const homeShown = lines.filter((l) => l.law === home).map((l) => l.c);
  const homeClauses = homeShown.length ? homeShown : (homeRule?.clauses.slice(0, 1) ?? []);
  const ranged = day.hours.some((h) => h.wbgt && h.wbgt.hi > h.wbgt.lo);
  const wbgtRow = (name: string, of: (q: NonNullable<HourInput['wbgt']>) => number) => (
    <tr>
      <th scope="row">{name} °C</th>
      {day.hours.map((h, i) => (
        <td key={columns[i]?.startUtc}>{h.wbgt && of(h.wbgt).toFixed(1)}</td>
      ))}
    </tr>
  );
  const sources = new Map(lines.flatMap(({ c }) => (c.source ? [[c.source.url, c.source]] : [])));
  const metered = day.hours.some((h) => h.readings.some((r) => r.from === 'meter'));
  return (
    <section class="record" aria-hidden="true">
      <h1>HeatClause. {t(R.title)}</h1>
      <p>
        <b>
          {placeName}, {dateWords(day.date, lang)}.
        </b>{' '}
        {work} {t(R.lawAsOf, { date: dateWords(day.lawAsOf, lang) })}
      </p>
      <p>
        {t(metered ? R.mixed : ESTIMATED)} {t(S.asIf, { place: placeName })}. <b>{t(NOT_ADVICE)}</b>
      </p>
      {at && (
        <Drawing
          place={day.place}
          columns={columns}
          at={(at.startUtc + at.endUtc) / 2}
          label=""
          frame={PAPER}
        />
      )}
      <table class="letters">
        <tbody>
          <tr>
            <th scope="row">{t(R.hours)}</th>
            {columns.map((c) => (
              <td key={c.startUtc}>{c.hour}</td>
            ))}
          </tr>
          {laws.map((law) => (
            <tr key={law.law}>
              <th scope="row">{law === day.health ? t(S.healthRow) : law.name[lang]}</th>
              {law.hours.length ? (
                columns.map((c, i) => <td key={c.startUtc}>{letter(law.hours[i])}</td>)
              ) : (
                <td class="across" colSpan={columns.length}>
                  {across(law)}
                </td>
              )}
            </tr>
          ))}
          {wbgtRow('WBGT', (q) => q.value)}
          {ranged && wbgtRow(t(R.low), (q) => q.lo)}
          {ranged && wbgtRow(t(R.high), (q) => q.hi)}
          <tr>
            <th scope="row">{t(S.air)} °C</th>
            {day.hours.map((h, i) => (
              <td key={columns[i]?.startUtc}>{h.air?.value.toFixed(1)}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t(S.humidity)} %</th>
            {day.hours.map((h, i) => (
              <td key={columns[i]?.startUtc}>{h.readings[0]?.rh?.toFixed(0)}</td>
            ))}
          </tr>
          {metered && (
            <tr>
              <th scope="row">{t(R.meterRow)}</th>
              {day.hours.map((h, i) => (
                <td key={columns[i]?.startUtc}>{h.readings.some((r) => r.from === 'meter') ? '•' : ''}</td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
      <p>
        {t(R.key)}{' '}
        {worth && (
          <b>
            {t(R.worth)} {t(worth.text, worth.values)}
          </b>
        )}
      </p>
      {homeRule && (
        <div class="home-law">
          <p>
            <b>{t(R.homeLaw)}</b> ({homeRule.name[lang]}). {homeRule.law === 'in' && t(STATE_RULES)}
          </p>
          {homeClauses.map((c) => (
            <div key={c.id}>
              <p>{c.article}</p>
              <Statute lang={c.quote.lang} text={c.quote.text} />
              {c.quote.lang !== lang && (
                <p>
                  {c.translation[lang]} <i>{t(S.translation)}</i>
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      <p>
        <b>{t(R.clauses)}</b>
      </p>
      <ul>
        {plain.map((l) => (
          <li key={l.c.id}>
            <b>{l.law === day.health ? 'NIOSH' : l.law.name[lang]}</b>, {l.c.article}. {line(l)}
          </li>
        ))}
        {planned.map(({ law, mine }) => (
          <li key={law.law}>
            <b>{t(R.plans, { law: law.name[lang] })}</b>
            <ul>
              {[...new Set(mine.map((l) => l.c.option as string))].map((option) => (
                <li key={option}>
                  <b>{t(R.plan, { plan: option })}</b>:{' '}
                  {mine
                    .filter((l) => l.c.option === option)
                    .map((l) => (
                      <span key={l.c.id}>{line(l)} </span>
                    ))}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p class="fine">
        {[...sources.values()].map((s) => `${s.url} (${s.readOn}, ${s.sha256.slice(0, 12)})`).join('; ')}
      </p>
      <p class="fine">
        {t(R.rulesVersion, { v: RULES_VERSION, f: print })}. {t(S.weatherBy)}. https://heatclause.vercel.app
      </p>
    </section>
  );
}
