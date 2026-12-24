import { useEffect, useState } from 'preact/hooks';
import {
  type Clause,
  type Column,
  type DayResult,
  dateWords,
  ESTIMATED,
  fingerprint,
  type LawHour,
  NOT_ADVICE,
  RULES,
  RULES_VERSION,
} from '../../core/index.ts';
import { testWords } from '../limits.ts';
import { S } from '../words.ts';
import { Drawing, PAPER } from './shadow.tsx';
import { useLang, useText } from './shell.tsx';

const R = {
  title: { en: 'What each law asked for, hour by hour', hi: 'हर कानून ने हर घंटे क्या माँगा' },
  lawAsOf: { en: 'Law as it stood on {date}.', hi: 'कानून, जैसा {date} को था।' },
  key: {
    en: 'A applied. M+ may have applied, estimate over the limit. M− may have applied, estimate just under. – no duty found. ? cannot say. blank: not yet law, no number, or not for this work.',
    hi: 'A लागू था। M+ लागू हो सकता था, अनुमान सीमा से ऊपर। M− लागू हो सकता था, अनुमान थोड़ा नीचे। – कोई कर्तव्य नहीं मिला। ? कह नहीं सकते। ख़ाली: तब कानून नहीं था, कोई संख्या नहीं, या इस काम के लिए नहीं।',
  },
  hours: { en: 'Hours', hi: 'घंटे' },
  origin: { en: 'M: read on a meter. All others are estimates.', hi: 'M: मीटर से पढ़ा गया। बाकी सब अनुमान हैं।' },
  mixed: {
    en: 'Hours marked M rest on a meter reading. All others are estimated from weather data, not measured on site.',
    hi: 'M वाले घंटे मीटर की रीडिंग पर टिके हैं। बाकी सब मौसम के आँकड़ों से अनुमान हैं, मौके पर नापे नहीं गए।',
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
        ? h.lean === 'under'
          ? 'M−'
          : 'M+'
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
      const states = law.hours.map((h) => h.clauses.find((x) => x.clauseId === c.id));
      const applied = states.flatMap((s, i) => (s?.state === 'applied' ? [clockOf(i)] : []));
      const may = states.flatMap((s, i) => (s?.state === 'may' ? [clockOf(i)] : []));
      return c.when && applied.length + may.length > 0 ? [{ law, c, applied, may }] : [];
    });
  });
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
              {columns.map((c, i) => (
                <td key={c.startUtc}>{letter(law.hours[i])}</td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row">WBGT °C</th>
            {day.hours.map((h, i) => (
              <td key={columns[i]?.startUtc}>{h.wbgt?.value.toFixed(1)}</td>
            ))}
          </tr>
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
          <tr>
            <th scope="row">{t(S.fromMeter)}</th>
            {day.hours.map((h, i) => (
              <td key={columns[i]?.startUtc}>{h.readings.some((r) => r.from === 'meter') ? 'M' : ''}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <p>
        {t(R.key)} {metered && t(R.origin)}
      </p>
      <p>
        <b>{t(R.clauses)}</b>
      </p>
      <ul>
        {lines.map(({ law, c, applied, may }) => (
          <li key={c.id}>
            <b>{law === day.health ? 'NIOSH' : law.name[lang]}</b>, {c.article}.{' '}
            {t(R.when, {
              test: testWords(c.when as NonNullable<Clause['when']>, lang),
              duty: c.duty.text[lang],
            })}{' '}
            {applied.length > 0 && `A ${runs(applied)}`} {may.length > 0 && `M ${runs(may)}`}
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
