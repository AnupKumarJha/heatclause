import { useState } from 'preact/hooks';
import {
  type Bi,
  CITIES,
  checkDay,
  checkPlace,
  DEFAULT_SETTING,
  dateWords,
  LAW_ORDER,
  localClock,
  type Reading,
  RULES,
  type Setting,
} from '../../core/index.ts';
import { typedNumber, type View } from '../state.ts';
import { citySeason, fetchWeather, inSeason, keptWeather } from '../weather.ts';
import { S, SECTOR_WORDS, USED_WORDS, WARNING_WORDS, WHERE_WORDS, WORK_WORDS } from '../words.ts';
import { Pick, Typed } from './field.tsx';
import { useLang, useText } from './shell.tsx';

const ELSEWHERE = 'elsewhere';

function hottestDay(season: Reading[], zone: string): string {
  const top = season.reduce((a, b) => ((b.airC ?? -99) > (a.airC ?? -99) ? b : a));
  return localClock(top.utc, zone).date;
}

interface Props {
  view: View;
  onView: (v: Partial<View>) => void;
  /** Weather has arrived for a place and day. */
  onWeather: () => void;
  onClose: () => void;
}

export function PlaceSheet({ view, onView, onWeather, onClose }: Props) {
  const t = useText();
  const lang = useLang();
  const s = { ...DEFAULT_SETTING, ...view.setting };
  const [where, setWhere] = useState(view.city?.id ?? ELSEWHERE);
  const [lat, setLat] = useState(view.city ? '' : String(view.place.lat));
  const [lon, setLon] = useState(view.city ? '' : String(view.place.lon));
  const [home, setHome] = useState(view.place.homeLaw ?? '');
  const [date, setDate] = useState(view.date);
  const [forecast, setForecast] = useState(view.setting.forecastHighC?.toString() ?? '');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<{ where: 'lat' | 'lon' | 'ask'; text: Bi | string } | null>(null);
  const city = CITIES.find((c) => c.id === where) ?? null;
  const held = inSeason(city, date);
  const kept = city && !held ? keptWeather(city.place, date) : undefined;

  const setting = (part: Partial<Setting>) => onView({ setting: { ...view.setting, ...part } });

  async function goHottest(id: string) {
    const c = CITIES.find((x) => x.id === id);
    if (!c) return;
    const day = c.id === 'patna' ? '2024-05-30' : hottestDay(await citySeason(c), c.place.zone);
    setDate(day);
    onView({ city: c, place: c.place, date: day });
  }

  function chooseWhere(id: string) {
    setWhere(id);
    setWrong(null);
    if (id !== ELSEWHERE) goHottest(id);
  }

  function chooseDate(d: string) {
    setDate(d);
    setWrong(null);
    if (city && d && (inSeason(city, d) || keptWeather(city.place, d)))
      onView({ city, place: city.place, date: d });
  }

  async function ask() {
    const point = city ? city.place : { lat: typedNumber(lat), lon: typedNumber(lon) };
    if (Number.isNaN(point.lat)) return setWrong({ where: 'lat', text: S.notNumber });
    if (Number.isNaN(point.lon)) return setWrong({ where: 'lon', text: S.notNumber });
    const badPlace = checkPlace(point.lat, point.lon);
    if (badPlace) return setWrong({ where: Math.abs(point.lat) > 66 ? 'lat' : 'lon', text: badPlace });
    const badDay = checkDay(date || '-', Date.now());
    if (badDay) return setWrong({ where: 'ask', text: badDay });
    if (!navigator.onLine) return setWrong({ where: 'ask', text: S.offline });
    setBusy(true);
    setWrong(null);
    try {
      const { zone } = await fetchWeather(point, date);
      onWeather();
      onView({ city, place: city ? city.place : { ...point, zone, homeLaw: home || undefined }, date });
      onClose();
    } catch (e) {
      // A browser reports a dropped connection as a TypeError with words of its own.
      setWrong({ where: 'ask', text: e instanceof TypeError ? S.offline : (e as Error).message });
    }
    setBusy(false);
  }

  const say = (field: string) =>
    wrong?.where === field ? (typeof wrong.text === 'string' ? wrong.text : t(wrong.text)) : undefined;
  const options = <T extends string>(words: Record<T, Bi>) =>
    (Object.keys(words) as T[]).map((value) => ({ value, label: words[value][lang] }));
  const laws = LAW_ORDER.filter((l) => l !== 'in-ga').map((law) => ({
    value: law,
    label: RULES.find((r) => r.law === law)?.name[lang] ?? law,
  }));

  return (
    <div class="form">
      <Pick
        label={S.place}
        value={where}
        onChange={chooseWhere}
        options={[
          ...CITIES.map((c) => ({ value: c.id, label: `${c.name[lang]}, ${c.country[lang]}` })),
          { value: ELSEWHERE, label: t(S.elsewhere) },
        ]}
      />
      {!city && (
        <div class="pair">
          <Typed signed name="lat" label={S.latitude} value={lat} onInput={setLat} wrong={say('lat')} />
          <Typed signed name="lon" label={S.longitude} value={lon} onInput={setLon} wrong={say('lon')} />
        </div>
      )}
      {!city && (
        <Pick
          label={S.homeLaw}
          value={home}
          onChange={setHome}
          options={[{ value: '', label: t(S.noneOfThese) }, ...laws]}
        />
      )}
      <label class="field">
        <span>{t(S.day)}</span>
        <input
          type="date"
          name="day"
          value={date}
          min="2017-01-01"
          onChange={(e) => chooseDate(e.currentTarget.value)}
        />
      </label>
      {city && (
        <p class="note">
          {t(S.held, { a: dateWords(city.from, lang), b: dateWords(city.to, lang) })}{' '}
          <button type="button" class="inline" onClick={() => goHottest(city.id)}>
            {t(S.hottest)}
          </button>
        </p>
      )}
      {!held && !kept && (
        <div class="ask">
          <button type="button" class="main" onClick={ask} disabled={busy}>
            {t(busy ? S.getting : S.getWeather)}
          </button>
          <p class="note">{t(S.sends)}</p>
        </div>
      )}
      <p class="wrong" role="alert">
        {say('ask')}
      </p>

      <hr />
      <Pick
        label={S.work}
        value={s.work}
        onChange={(work) => setting({ work })}
        options={options(WORK_WORDS)}
      />
      <Pick
        label={S.where}
        value={s.where}
        onChange={(w) => setting({ where: w })}
        options={options(WHERE_WORDS)}
      />
      <Pick
        label={S.sector}
        value={s.sector}
        onChange={(sector) => setting({ sector })}
        options={options(SECTOR_WORDS)}
      />
      <Pick
        label={S.used}
        value={s.usedToHeat ? 'yes' : 'no'}
        onChange={(u) => setting({ usedToHeat: u === 'yes' })}
        options={options(USED_WORDS)}
      />
      <Pick
        label={S.warning}
        value={s.officialWarning ?? ''}
        onChange={(w) => setting({ officialWarning: (w || undefined) as Setting['officialWarning'] })}
        options={[{ value: '', label: t(S.warnUnset) }, ...options(WARNING_WORDS)]}
      />
      <Typed
        name="forecast"
        label={S.forecast}
        value={forecast}
        onInput={(v) => {
          setForecast(v);
          const x = typedNumber(v);
          setting({ forecastHighC: x >= -40 && x <= 60 ? x : undefined });
        }}
        wrong={
          forecast && !(typedNumber(forecast) >= -40 && typedNumber(forecast) <= 60)
            ? t(S.outOf, { name: t(S.air), a: -40, b: '60 °C', v: forecast })
            : undefined
        }
      />
      {(held || kept) && (
        <button type="button" class="main" onClick={onClose}>
          {t(S.done)}
        </button>
      )}
    </div>
  );
}
