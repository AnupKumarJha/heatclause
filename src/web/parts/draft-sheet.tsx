import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  type City,
  type Clause,
  checkDraft,
  countSeason,
  DEFAULT_SETTING,
  DRAFT_MEASURES,
  type DraftLine,
  type DraftMeasure,
  dateWords,
  draftRule,
  draftSentence,
  type Estimator,
  localClock,
  type Place,
  RULES,
  type RuleVersion,
  type SeasonCount,
  type Setting,
  toC,
  toF,
  versionOn,
} from '../../core/index.ts';
import { dayMonth, testWords } from '../limits.ts';
import { typedNumber } from '../state.ts';
import { inSeason, type Weather } from '../weather.ts';
import { agreedWords, S, tidy } from '../words.ts';
import { AskWeather, longer } from './ask-weather.tsx';
import { Pick, Typed } from './field.tsx';
import { today } from './law-sheet.tsx';
import { download, Statute, useLang, useText } from './shell.tsx';
import { type Cell, Strip } from './strip.tsx';

interface Props {
  draft: DraftLine;
  onDraft: (d: DraftLine) => void;
  onRemove: () => void;
  cells: Cell[] | null;
  column: number;
  place: Place;
  placeName: string;
  weather: Weather;
  city: City | null;
  /** The day shown on the page. */
  date: string;
  onWeather: () => void;
  setting: Partial<Setting>;
  estimator: Estimator;
}

/** Limits that change how work is done, each as a rule of its own, so that a weaker clause cannot hide a stronger. */
function encodedLines(): { rule: RuleVersion; clause: Clause }[] {
  const now = today();
  return ['qa', 'cn', 'sg', 'kr', 'us-ca', 'us-wa', 'us-or'].flatMap((law) => {
    const rule = versionOn(RULES, law, now);
    return (rule?.clauses ?? [])
      .filter(
        (c) =>
          c.when &&
          c.duty.strength === 'required' &&
          c.option !== 'Table 2' &&
          (['stop', 'rest', 'limit-hours'].includes(c.duty.kind) || c.id === 'ca-e'),
      )
      .map((clause) => ({ rule: { ...(rule as RuleVersion), clauses: [clause] }, clause }));
  });
}

type Line = { key: string; name: string; limit: string; count: SeasonCount };

function Count({
  draft,
  place,
  placeName,
  weather,
  city,
  date,
  onWeather,
  setting,
  estimator,
}: Omit<Props, 'onDraft' | 'onRemove' | 'cells' | 'column'>) {
  const t = useText();
  const lang = useLang();
  const [lines, setLines] = useState<Line[] | null>(null);
  const { from, to } = weather;
  // A run of weather begins and ends in Greenwich, so it holds pieces of the days on either side. Those are not counted.
  const readings = useMemo(
    () =>
      weather.readings.filter((r) => {
        const day = localClock(r.utc, place.zone).date;
        return from <= day && day <= to;
      }),
    [weather, place.zone],
  );
  useEffect(() => {
    // The first count of a season runs the heat model over every hour. Waiting for the hand to pause keeps typing smooth.
    const timer = setTimeout(() => {
      const count = (rule: RuleVersion) => countSeason({ place, readings, rule, setting, estimator });
      const mine = draftRule(draft);
      const others = encodedLines()
        .map(({ rule, clause }) => ({
          key: clause.id,
          name: rule.name[lang],
          limit: `${testWords(clause.when as NonNullable<Clause['when']>, lang)}: ${clause.duty.text[lang]}`,
          count: count(rule),
        }))
        .filter((l) => l.count.appliedOrOver.hours + l.count.under.hours > 0);
      setLines([{ key: 'mine', name: t(S.yourLine), limit: '', count: count(mine) }, ...others]);
    }, 250);
    return () => clearTimeout(timer);
  }, [JSON.stringify(draft), readings, JSON.stringify(setting), lang]);

  if (!lines) return <p aria-live="polite">{t(S.counting)}</p>;
  const total = lines[0]?.count;
  const one = from === to;
  const [a, b] = [dateWords(from, lang), dateWords(to, lang)];
  const agreed = agreedWords(32)?.values;
  // The bundled seasons are what there is for their days. Anything fetched can be made longer.
  const more = inSeason(city, date)
    ? []
    : longer(date, draft.season, lang, t).filter((r) => r.span.from < from || r.span.to > to);
  return (
    <div class="counts" aria-live="polite">
      <h3>{t(one ? S.oftenDay : S.often, { place: placeName, a, b })}</h3>
      {total && (
        <p class="note">
          {t(one ? S.hoursOne : S.hoursCount, { h: total.hours.toLocaleString('en'), d: total.days })}
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th scope="col">{t(S.colLine)}</th>
            <th scope="col">{t(S.colApplied)}</th>
            <th scope="col">{t(S.colOver)}</th>
            <th scope="col">{t(S.colDays)}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.key} class={l.key === 'mine' ? 'mine' : undefined}>
              <th scope="row">
                <b>{l.name}</b>
                {l.limit && <small>{tidy(l.limit)}</small>}
              </th>
              <td>{l.count.applied.hours}</td>
              <td>{l.count.over.hours}</td>
              <td>{l.count.appliedOrOver.days}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="note">{t(S.colNote, agreed)}</p>
      {more.length > 0 && (
        <>
          {one && <p>{t(S.oneDay)}</p>}
          <AskWeather requests={more} place={() => place} onDone={onWeather} />
        </>
      )}
    </div>
  );
}

export function DraftSheet(p: Props) {
  const t = useText();
  const lang = useLang();
  const { draft: d } = p;
  const [value, setValue] = useState(String(d.value));
  const [minutes, setMinutes] = useState(d.duty.kind === 'rest' ? String(d.duty.minutes) : '15');
  const [wrong, setWrong] = useState<string>();
  const [copied, setCopied] = useState<string>();

  /** Shows the visitor what is wrong and keeps the last line that worked. */
  function change(part: Partial<DraftLine>) {
    const next = { ...d, ...part };
    const problem = checkDraft(next)[0];
    setWrong(problem && t(problem));
    if (!problem) p.onDraft(next);
  }
  const measures = Object.keys(DRAFT_MEASURES) as DraftMeasure[];
  const units = DRAFT_MEASURES[d.measure].units;
  const every = d.duty.kind === 'rest' ? d.duty.everyMinutes : 60;
  const times = Array.from({ length: 25 }, (_, h) => {
    const time = `${String(h).padStart(2, '0')}:00`;
    return { value: time, label: time };
  });
  /** Rules begin on the 1st or 16th and end on the 15th or the last day. A day from a link is kept as it is. */
  const dayField = (label: typeof S.firstDay, end: 'from' | 'to') => {
    const usual = Array.from({ length: 12 }, (_, i) => {
      const month = String(i + 1).padStart(2, '0');
      const last = i === 1 ? 28 : [3, 5, 8, 10].includes(i) ? 30 : 31;
      return end === 'from' ? [`${month}-01`, `${month}-16`] : [`${month}-15`, `${month}-${last}`];
    }).flat();
    const days = usual.includes(d.season[end]) ? usual : [...usual, d.season[end]].sort();
    return (
      <Pick
        label={label}
        value={d.season[end]}
        onChange={(day) => change({ season: { ...d.season, [end]: day } })}
        options={days.map((day) => ({ value: day, label: dayMonth(day, lang) }))}
      />
    );
  };

  return (
    <div class="form">
      <p>{t(S.draftIntro)}</p>
      <div class="draft-line">
        <Statute lang={lang} text={tidy(draftSentence(d)[lang])} />
        <p class="stamp">{t(S.yourDraft)}</p>
        <Strip cells={p.cells} at={p.column} />
      </div>
      <p class="wrong" role="alert">
        {wrong}
      </p>
      <div class="pair">
        <Pick
          label={S.measure}
          value={d.measure}
          onChange={(measure) => {
            // A limit means nothing on another scale, so each measure starts from a value somebody has used.
            const start = { wbgt_c: 32, air_c: 35, heat_index_f: 100, kma_apparent_c: 33 }[measure];
            const unit = measure === 'heat_index_f' ? 'F' : 'C';
            setValue(String(start));
            change({ measure, value: start, unit });
          }}
          options={measures.map((m) => ({ value: m, label: DRAFT_MEASURES[m][lang] }))}
        />
        <Pick
          label={S.comparison}
          value={d.op}
          onChange={(op) => change({ op })}
          options={[
            { value: 'gte', label: t(S.reaches) },
            { value: 'gt', label: t(S.above) },
          ]}
        />
        <Typed
          name="limit"
          label={S.limitField}
          value={value}
          onInput={(v) => {
            setValue(v);
            const x = typedNumber(v);
            if (Number.isNaN(x)) setWrong(t(S.notANumber, { name: t(S.limitField), v }));
            else change({ value: Math.round(x * 100) / 100 });
          }}
        />
        <Pick
          label={S.unitField}
          value={d.unit}
          onChange={(unit) => {
            const x = Math.round((unit === 'F' ? toF(d.value) : toC(d.value)) * 10) / 10;
            setValue(String(x));
            change({ unit, value: x });
          }}
          options={units.map((u) => ({ value: u, label: `°${u}` }))}
        />
        <Pick
          label={S.fromHour}
          value={d.clock.from}
          onChange={(from) => change({ clock: { ...d.clock, from } })}
          options={times.slice(0, 24)}
        />
        <Pick
          label={S.toHour}
          value={d.clock.to}
          onChange={(to) => change({ clock: { ...d.clock, to } })}
          options={times.slice(1)}
        />
        {dayField(S.firstDay, 'from')}
        {dayField(S.lastDay, 'to')}
      </div>
      <Pick
        label={S.duty}
        value={d.duty.kind}
        onChange={(kind) =>
          change({
            duty: kind === 'rest' ? { kind, minutes: Number(minutes) || 15, everyMinutes: 60 } : { kind },
          })
        }
        options={[
          { value: 'rest', label: t(S.dutyRest) },
          { value: 'stop', label: t(S.dutyStop) },
          { value: 'shade', label: t(S.dutyShade) },
          { value: 'water', label: t(S.dutyWater) },
        ]}
      />
      {d.duty.kind === 'rest' && (
        <div class="pair">
          <Typed
            name="minutes"
            label={S.minutes}
            value={minutes}
            onInput={(v) => {
              setMinutes(v);
              change({ duty: { kind: 'rest', minutes: typedNumber(v), everyMinutes: every } });
            }}
          />
          <Pick
            label={S.every}
            value={String(every)}
            onChange={(e) =>
              change({
                duty: { kind: 'rest', minutes: typedNumber(minutes), everyMinutes: Number(e) as 60 | 120 },
              })
            }
            options={[
              { value: '60', label: t(S.everyHour) },
              { value: '120', label: t(S.every2) },
            ]}
          />
        </div>
      )}
      <Count {...p} setting={{ ...DEFAULT_SETTING, ...p.setting }} />
      <div class="actions">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href);
              setCopied(t(S.copied));
            } catch {
              setCopied(t(S.copyFailed));
            }
          }}
        >
          {t(S.copyLink)}
        </button>
        <button type="button" onClick={() => download('my-line.json', JSON.stringify(draftRule(d), null, 2))}>
          {t(S.downloadDraft)}
        </button>
        <button type="button" onClick={p.onRemove}>
          {t(S.removeDraft)}
        </button>
      </div>
      <p class="note" role="status">
        {copied}
      </p>
    </div>
  );
}
