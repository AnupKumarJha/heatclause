import {
  type Bi,
  type Clause,
  type ClauseHour,
  clauseWords,
  type DayResult,
  dateWords,
  daysBetween,
  type HourInput,
  type LawResult,
  type Measure,
  type Quantity,
  RULES,
  type RuleVersion,
  readOn,
  STALE_AFTER_DAYS,
} from '../../core/index.ts';
import { testWords } from '../limits.ts';
import { METER_AGREED, S, tidy } from '../words.ts';
import { Statute, useLang, useText } from './shell.tsx';

export const today = (): string => {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

export function Stale({ rule }: { rule: RuleVersion }) {
  const t = useText();
  const read = readOn(rule);
  const age = read ? daysBetween(read, today()) : 0;
  return age > STALE_AFTER_DAYS ? <p class="note">{t(S.stale, { n: age })}</p> : null;
}

const HELD: Partial<Record<Measure, keyof HourInput>> = {
  wbgt_c: 'wbgt',
  air_c: 'air',
  heat_index_f: 'heatIndexF',
  kma_apparent_c: 'kmaC',
  wet_bulb_c: 'wetBulb',
  globe_c: 'globe',
};

/** The number the clause was compared with, in the unit the clause uses. */
function heldFor(measure: Measure, unit: 'C' | 'F', hour: HourInput, day: DayResult): Quantity | undefined {
  const q =
    measure === 'day_max_air_c'
      ? day.hours.reduce<Quantity | undefined>(
          (m, h) => (h.air && (!m || h.air.value > m.value) ? h.air : m),
          undefined,
        )
      : (hour[HELD[measure] as keyof HourInput] as Quantity | undefined);
  if (!q || measure === 'heat_index_f' || unit === 'C') return q;
  const f = (c: number) => (c * 9) / 5 + 32;
  return { ...q, value: f(q.value), lo: f(q.lo), hi: f(q.hi) };
}

function Held({ q, unit }: { q: Quantity; unit: string }) {
  const t = useText();
  const v = { v: `${q.value.toFixed(1)} °${unit}`, lo: q.lo.toFixed(1), hi: `${q.hi.toFixed(1)} °${unit}` };
  if (q.from !== 'meter') return <>{t(S.estimateIs, v)}</>;
  return <>{t(q.hi > q.lo ? S.readingWithin : S.readingIs, v)}</>;
}

/** Says what "may have applied" was worth when it was tried against meters. Only WBGT limits were tried that way. */
export function Agreed({ outcome }: { outcome: ClauseHour }) {
  const t = useText();
  const m = outcome.margin;
  if (outcome.state !== 'may' || outcome.lean !== 'over' || m?.measure !== 'wbgt_c') return null;
  const limit = Math.min(32, Math.floor(m.limit));
  const [a, b] = METER_AGREED[limit] ?? [];
  return a && b ? t(S.meterAgreed, { limit, a, b }) : null;
}

function ClausePart({
  clause,
  outcome,
  hour,
  day,
}: {
  clause: Clause;
  outcome?: ClauseHour;
  hour: HourInput;
  day: DayResult;
}) {
  const t = useText();
  const lang = useLang();
  const m = outcome?.margin;
  const held = m && heldFor(m.measure, m.unit, hour, day);
  const translated = clause.quote.lang !== lang;
  return (
    <section class="clause">
      <p class="article">{clause.article}</p>
      <Statute lang={clause.quote.lang} text={clause.quote.text} />
      {translated && (
        <div class="translation">
          <p lang={lang} class="statute">
            {clause.translation[lang]}
          </p>
          <p class="note">{t(S.translation)}</p>
        </div>
      )}
      <div class="verdict">
        {outcome && <p class="says">{tidy(clauseWords(outcome, clause.duty.text, hour, lang))}</p>}
        {outcome && (
          <p>
            <Agreed outcome={outcome} />
          </p>
        )}
        {clause.duty.strength === 'recommended' && (
          <p>{tidy(t(S.recommended, { duty: clause.duty.text[lang] }))}</p>
        )}
        {clause.when ? (
          <p>
            {t(S.limit, { limit: testWords(clause.when, lang) })} {held && <Held q={held} unit={m.unit} />}
          </p>
        ) : (
          <p>{t(S.noTest)}</p>
        )}
      </div>
      {clause.exceptions.length > 0 && (
        <>
          <h3>{t(S.exceptions)}</h3>
          {clause.exceptions.map((e) => (
            <p key={e.en}>{e[lang]}</p>
          ))}
        </>
      )}
    </section>
  );
}

/** Passages the clauses rest on: definitions, provisos, a ministry's answers. The same one is shown once. */
function Support({ rule }: { rule: RuleVersion }) {
  const t = useText();
  const lang = useLang();
  const seen = new Set<string>();
  const items = rule.clauses
    .flatMap((c) => c.support ?? [])
    .filter((s) => !seen.has(s.quote.text) && seen.add(s.quote.text));
  if (!items.length) return null;
  return (
    <details>
      <summary>
        {t(S.alsoRead)} ({items.length})
      </summary>
      {items.map((s) => (
        <div class="support" key={s.quote.text}>
          <p class="article">{s.article}</p>
          <Statute lang={s.quote.lang} text={s.quote.text} />
          {s.quote.lang !== lang && <p lang={lang}>{s.translation[lang]}</p>}
        </div>
      ))}
    </details>
  );
}

export function inForceWords(
  rule: RuleVersion,
  lang: keyof Bi,
  t: (b: Bi, v?: Record<string, string>) => string,
) {
  const { from, to } = rule.inForce;
  if (!from) return t(S.dateUnknown);
  const a = dateWords(from, lang);
  return to ? t(S.inForceTo, { a, b: dateWords(to, lang) }) : t(S.inForceFrom, { a });
}

export function RuleFacts({ rule }: { rule: RuleVersion }) {
  const t = useText();
  const lang = useLang();
  const sources = new Map(
    rule.clauses
      .flatMap((c) => [c, ...(c.support ?? [])])
      .flatMap((c) => (c.source ? [[c.source.url, c.source]] : [])),
  );
  return (
    <>
      <h3>{t(S.lawMeasures)}</h3>
      <p>{rule.legalMeasure[lang]}</p>
      <h3>{t(S.whoCovered)}</h3>
      <p>{rule.scope[lang]}</p>
      <h3>{t(S.inForce)}</h3>
      <p>{inForceWords(rule, lang, t)}</p>
      <h3>{t(S.source)}</h3>
      <p lang="en">
        {rule.instrument}. {rule.authority}.
      </p>
      {[...sources.values()].map((s) => (
        <p key={s.url} class="source">
          <a href={s.url}>
            {t(S.openSource)} ({new URL(s.url).hostname})
          </a>
          <br />
          {t(S.readOnHash, { date: dateWords(s.readOn, lang), hash: s.sha256.slice(0, 12) })}
        </p>
      ))}
      <Stale rule={rule} />
      {rule.notes.length > 0 && (
        <details>
          <summary>{t(S.notes)}</summary>
          <ul lang="en">
            {rule.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function Used({ hour }: { hour: HourInput }) {
  const t = useText();
  const r = hour.readings.find((x) => x.from === 'meter') ?? hour.readings[0];
  const base = hour.readings.find((x) => x.from === 'estimate');
  const q = (name: Bi, x: Quantity | undefined, unit: string) =>
    x && (
      <tr key={name.en}>
        <th scope="row">{t(name)}</th>
        <td>
          {x.value.toFixed(1)} {unit}
          {x.hi > x.lo && (
            <small>
              {x.lo.toFixed(1)}–{x.hi.toFixed(1)}
            </small>
          )}
        </td>
        <td>{t(x.from === 'meter' ? S.fromMeter : x.from === 'typed' ? S.fromTyped : S.fromEstimate)}</td>
      </tr>
    );
  const raw = (name: Bi, x: number | undefined, unit: string, from: Bi) =>
    x === undefined ? null : (
      <tr key={name.en}>
        <th scope="row">{t(name)}</th>
        <td>
          {x} {unit}
        </td>
        <td>{t(from)}</td>
      </tr>
    );
  return (
    <>
      <h3>{t(S.usedHere)}</h3>
      <table class="used">
        <tbody>
          {q(S.wbgtField, hour.wbgt, '°C')}
          {q(S.air, hour.air, '°C')}
          {q(S.heatIndex, hour.heatIndexF, '°F')}
          {q(S.apparent, hour.kmaC, '°C')}
          {q(S.wetBulb, hour.wetBulb, '°C')}
          {q(S.globe, hour.globe, '°C')}
          {raw(S.humidity, r?.rh, '%', r?.from === 'meter' ? S.fromMeter : S.fromWeather)}
          {raw(S.wind, base?.windMs, 'm/s', S.fromWeather)}
          {raw(S.sunlight, base?.solarWm2, 'W/m²', S.fromWeather)}
        </tbody>
      </table>
    </>
  );
}

/** The clauses of one law, the one that decided this hour first. */
export function LawSheet({ law, day, column }: { law: LawResult; day: DayResult; column: number }) {
  const t = useText();
  const lang = useLang();
  const held = RULES.filter((r) => r.law === law.law);
  const rule = held.find((r) => r.id === law.version) ?? held[0];
  const hour = day.hours[column];
  if (!rule || !hour) return null;
  const h = law.hours[column];
  const rank = (c: Clause) => (c.id === h?.possible ? 0 : c.id === h?.strongest ? 1 : 2);
  const clauses = [...rule.clauses].sort((a, b) => rank(a) - rank(b));
  const others = held.filter((r) => r.id !== rule.id);
  return (
    <>
      {law.status === 'notInForce' && (
        <p class="says">
          {lang === 'hi'
            ? `तब कानून नहीं था। ${dateWords(law.startsOn as string, lang)} से लागू।`
            : `Not yet law on this day. Began on ${dateWords(law.startsOn as string, lang)}.`}
        </p>
      )}
      {law.status === 'outOfScope' && <p class="says">{law.reason?.[lang]}</p>}
      {clauses.map((c) => (
        <ClausePart
          key={c.id}
          clause={c}
          outcome={h?.clauses.find((x) => x.clauseId === c.id)}
          hour={hour}
          day={day}
        />
      ))}
      <Support rule={rule} />
      {h && <Used hour={hour} />}
      <RuleFacts rule={rule} />
      {others.length > 0 && (
        <>
          <h3>{t(S.otherVersions)}</h3>
          <ul>
            {others.map((o) => (
              <li key={o.id}>
                <a href={`./rules#${o.id}`}>{o.instrument}</a>, {inForceWords(o, lang, t)}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
