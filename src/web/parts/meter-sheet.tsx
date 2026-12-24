import { useMemo, useState } from 'preact/hooks';
import {
  type Bi,
  dateWords,
  decodeCsv,
  localClock,
  type MeterCsv,
  type Quantity,
  RANGES,
  type Reading,
  readMeterCsv,
  toC,
  toF,
} from '../../core/index.ts';
import { typedNumber } from '../state.ts';
import { clockWords, S } from '../words.ts';
import { Pick, Typed } from './field.tsx';
import { useLang, useText } from './shell.tsx';

type Field = 'wbgtC' | 'wetBulbC' | 'globeC' | 'airC' | 'rh' | 'accuracyC';
const FIELDS: Record<Field, Bi> = {
  wbgtC: S.wbgtField,
  wetBulbC: S.wetField,
  globeC: S.globeField,
  airC: S.airField,
  rh: S.rhField,
  accuracyC: S.accuracyField,
};

interface Props {
  date: string;
  zone: string;
  /** The instant a typed reading is filed under. */
  utc: number;
  count: number;
  /** What the weather data alone gives for the hour of an instant. */
  estimateAt: (utc: number) => Quantity | undefined;
  onReadings: (added: Reading[], first: string) => void;
  onRemove: () => void;
}

/** Further than this outside the estimated range, a reading is more likely a slip of the hand than the heat. */
const FAR = 5;

export function MeterSheet({ date, zone, utc, count, estimateAt, onReadings, onRemove }: Props) {
  const t = useText();
  const lang = useLang();
  const [unit, setUnit] = useState<'C' | 'F'>('C');
  const [typed, setTyped] = useState<Record<Field, string>>({
    wbgtC: '',
    wetBulbC: '',
    globeC: '',
    airC: '',
    rh: '',
    accuracyC: '',
  });
  const [wrong, setWrong] = useState<Partial<Record<Field | 'all', string>>>({});
  const [file, setFile] = useState<MeterCsv | null>(null);
  /** The figure a visitor has been asked to look at again. */
  const [asked, setAsked] = useState<{ reading: Reading; text: string } | null>(null);

  /** The estimated range a WBGT reading lies far outside of, if it does. */
  function farFrom(r: Reading): Quantity | undefined {
    const q = r.wbgtC === undefined ? undefined : estimateAt(r.utc);
    return q && ((r.wbgtC as number) < q.lo - FAR || (r.wbgtC as number) > q.hi + FAR) ? q : undefined;
  }

  function save(e: Event) {
    e.preventDefault();
    const bad: typeof wrong = {};
    const r: Reading = { utc, from: 'meter' };
    for (const f of Object.keys(FIELDS) as Field[]) {
      if (!typed[f].trim()) continue;
      const x = typedNumber(typed[f]);
      const name = t(FIELDS[f]);
      if (Number.isNaN(x)) {
        bad[f] = t(S.notANumber, { name, v: typed[f] });
        continue;
      }
      const value = f === 'rh' || unit === 'C' ? x : f === 'accuracyC' ? x / 1.8 : toC(x);
      const [min, max] = f === 'accuracyC' ? [0, 5] : RANGES[f];
      if (!(value >= min && value <= max)) {
        const show = (v: number) => (f === 'rh' || unit === 'C' ? v : f === 'accuracyC' ? v * 1.8 : toF(v));
        bad[f] = t(S.outOf, {
          name,
          a: show(min),
          b: `${show(max)} ${f === 'rh' ? '%' : `°${unit}`}`,
          v: typed[f],
        });
      } else r[f] = value;
    }
    const enough =
      r.wbgtC !== undefined || r.airC !== undefined || (r.wetBulbC !== undefined && r.globeC !== undefined);
    if (!enough && !Object.keys(bad).length) bad.all = t(S.meterEmpty);
    setWrong(bad);
    setAsked(null);
    if (Object.keys(bad).length) return;
    const far = farFrom(r);
    if (!far) return onReadings([r], date);
    const show = (c: number) => `${(unit === 'F' ? toF(c) : c).toFixed(1)} °${unit}`;
    setAsked({
      reading: r,
      text: t(S.farOne, { lo: show(far.lo), hi: show(far.hi), v: show(r.wbgtC as number) }),
    });
  }

  const input = (f: Field) => (
    <Typed
      key={f}
      name={f}
      label={FIELDS[f]}
      value={typed[f]}
      onInput={(v) => {
        setTyped({ ...typed, [f]: v });
        setAsked(null);
      }}
      wrong={wrong[f]}
    />
  );
  const read = (text: string) => setFile(text.trim() ? readMeterCsv(text, zone) : null);
  const first = file?.readings[0] ? localClock(file.readings[0].utc, zone).date : '';
  const far = useMemo(() => file?.readings.filter(farFrom) ?? [], [file]);
  const farFirst = far[0] && localClock(far[0].utc, zone);
  const sameDay = file?.readings.some((r) => localClock(r.utc, zone).date === date);

  return (
    <div class="form">
      <p>{t(S.meterIntro)}</p>
      <form onSubmit={save} noValidate>
        <Pick
          label={S.unit}
          value={unit}
          onChange={setUnit}
          options={[
            { value: 'C', label: '°C' },
            { value: 'F', label: '°F' },
          ]}
        />
        {input('wbgtC')}
        <details open={Boolean(wrong.wetBulbC || wrong.globeC) || undefined}>
          <summary>{t(S.orParts)}</summary>
          {input('wetBulbC')}
          {input('globeC')}
        </details>
        {input('airC')}
        {input('rh')}
        {input('accuracyC')}
        <p class="wrong" role="alert">
          {wrong.all}
        </p>
        {asked && (
          <p class="wrong" role="alert">
            {asked.text}
          </p>
        )}
        <div class="actions">
          <button type="submit" class="main">
            {t(S.useReading)}
          </button>
          {asked && (
            <button type="button" onClick={() => onReadings([asked.reading], date)}>
              {t(S.farAnyway)}
            </button>
          )}
        </div>
      </form>
      {count > 0 && (
        <button type="button" onClick={onRemove}>
          {t(S.removeReadings)}
        </button>
      )}

      <hr />
      <h3>{t(S.fileTitle)}</h3>
      <p>{t(S.fileIntro)}</p>
      <label class="field">
        <span>{t(S.chooseFile)}</span>
        <input
          type="file"
          accept=".csv,.txt,.tsv,text/csv,text/plain"
          onChange={async (e) => {
            const f = e.currentTarget.files?.[0];
            if (f) read(decodeCsv(new Uint8Array(await f.arrayBuffer())));
          }}
        />
      </label>
      <label class="field">
        <span>{t(S.orPaste)}</span>
        <textarea
          rows={4}
          spellcheck={false}
          placeholder={`time,wbgt_c\n${date} 13:30,32.4`}
          onInput={(e) => read(e.currentTarget.value)}
        />
      </label>
      <div aria-live="polite">
        {file?.problems.slice(0, 12).map((p) => (
          <p class={p.level === 'note' ? 'note' : 'wrong'} key={`${p.row}${p.message.en}`}>
            {p.row ? t(S.row, { n: p.row }) : ''}
            {p.message[lang]}
          </p>
        ))}
        {file && file.problems.length > 12 && (
          <p class="note">{t(S.moreRows, { n: file.problems.length - 12 })}</p>
        )}
        {file && file.readings.length > 0 && (
          <>
            <table class="used">
              <thead>
                <tr>
                  <th scope="col">{t(S.time)}</th>
                  <th scope="col">WBGT °C</th>
                  <th scope="col">{t(S.air)} °C</th>
                </tr>
              </thead>
              <tbody>
                {file.readings.slice(0, 5).map((r) => {
                  const c = localClock(r.utc, zone);
                  return (
                    <tr key={r.utc}>
                      <th scope="row">
                        {c.date} {clockWords(c.hour, c.minute, lang)}
                      </th>
                      <td>{r.wbgtC?.toFixed(1) ?? '–'}</td>
                      <td>{r.airC?.toFixed(1) ?? '–'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {file.readings.length > 5 && <p class="note">{t(S.moreRows, { n: file.readings.length - 5 })}</p>}
            {!sameDay && (
              <p class="note">
                {t(S.otherDays, { date: dateWords(date, lang), first: dateWords(first, lang) })}
              </p>
            )}
            {farFirst && (
              <p class="wrong">
                {t(S.farMany, {
                  n: far.length,
                  time: `${farFirst.date} ${clockWords(farFirst.hour, farFirst.minute, lang)}`,
                })}
              </p>
            )}
            <button
              type="button"
              class="main"
              onClick={() => onReadings(file.readings, sameDay ? date : first)}
            >
              {file.readings.length === 1 ? t(S.useOne) : t(S.useMany, { n: file.readings.length })}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
