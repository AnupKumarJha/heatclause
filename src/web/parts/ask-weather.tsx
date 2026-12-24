import { useState } from 'preact/hooks';
import { type Bi, checkDay, dateWords, type Lang } from '../../core/index.ts';
import { fetchWeather, monthOf, type Span } from '../weather.ts';
import { S } from '../words.ts';
import { useText } from './shell.tsx';

/** "May 2026" for a whole month, or "1 March to 31 July 2026" as a pair of dates. */
const monthWords = (date: string, lang: Lang) => dateWords(date, lang).replace(/^\d+ /, '');

export interface Request {
  span: Span;
  label: string;
}

/** The month around a day, and the season a draft names in that year, as things that can be asked for. */
export function longer(
  date: string,
  season: { from: string; to: string } | null,
  lang: Lang,
  t: (b: Bi, v?: Record<string, string>) => string,
): Request[] {
  const now = Date.now();
  const month = monthOf(date, now);
  const out = [{ span: month, label: t(S.getMonth, { month: monthWords(date, lang) }) }];
  if (season && season.from < season.to) {
    const year = date.slice(0, 4);
    const last = monthOf(`${year}-${season.to}`, now).to;
    const to = `${year}-${season.to}` < last ? `${year}-${season.to}` : last;
    const span = { from: `${year}-${season.from}`, to };
    if (span.from < span.to && (span.from !== month.from || span.to !== month.to))
      out.push({
        span,
        label: t(S.getSpan, { a: dateWords(span.from, lang).replace(/ \d{4}$/, ''), b: dateWords(to, lang) }),
      });
  }
  return out;
}

/** Buttons that ask Open-Meteo for a run of days, with what is sent written under them. */
export function AskWeather({
  requests,
  place,
  onDone,
}: {
  requests: Request[];
  /** Says what is wrong with the place instead of giving one, when something is. */
  place: () => { lat: number; lon: number; zone?: string } | null;
  onDone: (zone: string, span: Span) => void;
}) {
  const t = useText();
  const [busy, setBusy] = useState<Request | null>(null);
  const [wrong, setWrong] = useState<Bi | string | null>(null);

  async function ask(r: Request) {
    const p = place();
    if (!p) return;
    const badDay = checkDay(r.span.from || '-', Date.now());
    if (badDay) return setWrong(badDay);
    if (!navigator.onLine) return setWrong(S.offline);
    setBusy(r);
    setWrong(null);
    try {
      const { zone } = await fetchWeather(p, r.span);
      onDone(zone, r.span);
    } catch (e) {
      // A browser reports a dropped connection as a TypeError with words of its own.
      setWrong(e instanceof TypeError ? S.offline : (e as Error).message);
    }
    setBusy(null);
  }
  return (
    <div class="ask">
      <div class="actions">
        {requests.map((r, i) => (
          <button
            key={r.label}
            type="button"
            class={i === 0 ? 'main' : undefined}
            onClick={() => ask(r)}
            disabled={busy !== null}
          >
            {busy === r ? t(S.getting) : r.label}
          </button>
        ))}
      </div>
      <p class="note">{t(S.sends)}</p>
      <p class="wrong" role="alert">
        {wrong && (typeof wrong === 'string' ? wrong : t(wrong))}
      </p>
    </div>
  );
}
