import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import {
  type Clause,
  type ClauseHour,
  clauseWords,
  compareDuties,
  createEstimator,
  type DayResult,
  DEFAULT_DRAFT,
  DEFAULT_SETTING,
  dateWords,
  dayColumns,
  dayFacts,
  draftRule,
  draftSentence,
  ESTIMATED,
  type Estimator,
  evaluateDay,
  evaluateHour,
  type HourInput,
  type Lang,
  type LawResult,
  lawWords,
  localClock,
  NOT_ADVICE,
  type OverHealth,
  overHealth,
  type Reading,
  RULES,
  type RuleVersion,
  type Setting,
  STATE_RULES,
  sunPosition,
  WBGT_HIGH_C,
} from '../core/index.ts';
import { PERSON_M } from './figure.ts';
import { AskWeather } from './parts/ask-weather.tsx';
import { DraftSheet } from './parts/draft-sheet.tsx';
import { Agreed, LawSheet, Stale, today } from './parts/law-sheet.tsx';
import { MeterSheet } from './parts/meter-sheet.tsx';
import { PlaceSheet } from './parts/place-sheet.tsx';
import { Record } from './parts/record.tsx';
import { Shadow } from './parts/shadow.tsx';
import { Sheet } from './parts/sheet.tsx';
import { download, mount, useLang, useText } from './parts/shell.tsx';
import { type Cell, cellOf, Hatches, hasWeather, lawCells, Strip } from './parts/strip.tsx';
import { formatView, parseView, type View } from './state.ts';
import { citySeason, type Weather as Held, inSeason, keepMeter, keptMeter, keptWeather } from './weather.ts';
import {
  clockWords,
  lawOf,
  S,
  SECTOR_WORDS,
  tidy,
  USED_WORDS,
  WHERE_WORDS,
  WORK_WORDS,
  weekday,
} from './words.ts';

type Open = { sheet: 'law'; law: string } | { sheet: 'place' | 'meter' | 'draft' };

/** lawWords speaks of the sun, which is beside the point for a room. */
const lawText = (
  law: LawResult,
  setting: Setting,
  column: number,
  hour: HourInput,
  over: OverHealth,
  lang: Lang,
) =>
  law.status === 'noNumber' && setting.where === 'indoor'
    ? S.noNumberHere[lang]
    : lawWords(law, ruleOf(law), column, hour, over, lang);

const ruleOf = (law: LawResult): RuleVersion | undefined => RULES.find((r) => r.id === law.version);

/** The view lives in the address. An open sheet is one step in the browser's history, so Back closes it. */
function useView() {
  const [view, setView] = useState(() => parseView(location.hash));
  const [open, setOpen] = useState<Open | null>(null);
  useEffect(() => {
    // Browsers refuse an address that changes too often, and a drag across the day would do that.
    const timer = setTimeout(() => history.replaceState(open ? { open } : null, '', formatView(view)), 120);
    return () => clearTimeout(timer);
  }, [view, open]);
  useEffect(() => {
    const back = () => {
      if (open) setOpen(null);
      else setView(parseView(location.hash));
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [open]);
  const show = useCallback(
    (next: Open) => {
      if (!open) history.pushState({ open: next }, '');
      setOpen(next);
    },
    [open],
  );
  const close = useCallback(() => history.back(), []);
  const change = useCallback((part: Partial<View>) => setView((v) => ({ ...v, ...part })), []);
  return { view, change, open, show, close };
}

type Weather = Held | 'loading' | 'missing' | 'failed';

function useWeather(view: View, tries: number): Weather {
  const [weather, set] = useState<Weather>('loading');
  const held = inSeason(view.city, view.date);
  useEffect(() => {
    let live = true;
    const city = view.city;
    if (held && city) {
      citySeason(city)
        .then((readings) => live && set({ readings, from: city.from, to: city.to }))
        .catch(() => live && set('failed'));
    } else {
      set(keptWeather(view.place, view.date) ?? 'missing');
    }
    return () => {
      live = false;
    };
  }, [view.place, held, held ? '' : view.date, tries]);
  return weather;
}

type Found = { law: LawResult; clause: Clause; hour: ClauseHour };

/** What one law asked for in an hour: its strongest certain duty, then a stronger one that may have applied. */
function found(law: LawResult, column: number): Found[] {
  const h = law.hours[column];
  const rule = ruleOf(law);
  if (!h || !rule) return [];
  return [h.strongest, h.possible].flatMap((id) => {
    const clause = rule.clauses.find((c) => c.id === id);
    const hour = h.clauses.find((c) => c.clauseId === id);
    return clause && hour ? [{ law, clause, hour }] : [];
  });
}

/** The strongest duties of the other laws: the one that applied, and a stronger one that may have. */
function strongest(day: DayResult, column: number) {
  const all = day.laws.filter((l) => l.law !== day.place.homeLaw).flatMap((l) => found(l, column));
  const sure = all.filter((f) => f.hour.state === 'applied');
  const maybe = all.filter((f) => f.hour.state === 'may' && f.hour.lean === 'over');
  const first = (xs: Found[]) => xs.sort((a, b) => compareDuties(a.clause.duty, b.clause.duty))[0];
  const applied = first(sure);
  const may = first(maybe);
  const outranks = may && (!applied || compareDuties(may.clause.duty, applied.clause.duty) < 0);
  return { applied, may: outranks ? may : undefined };
}

function healthWords(
  health: LawResult,
  hour: HourInput,
  column: number,
  t: ReturnType<typeof useText>,
): string {
  const h = health.hours[column];
  const m = h?.clauses.find((c) => c.margin)?.margin;
  if (!h || !hour.wbgt || !m || h.state === 'unknown') return t(S.healthUnknown);
  const v = { v: hour.wbgt.value.toFixed(1), limit: `${m.limit.toFixed(1)} °C` };
  if (h.state === 'applied') return t(S.healthOver, v);
  return t(h.state === 'may' ? S.healthMay : S.healthNot, v);
}

function Answer(p: {
  day: DayResult;
  column: number;
  placeName: string;
  onLaw: (law: string) => void;
  onMeter: () => void;
}) {
  const t = useText();
  const lang = useLang();
  const { day, column } = p;
  const hour = day.hours[column] as HourInput;
  const { applied, may } = strongest(day, column);
  const home = day.laws.find((l) => l.law === day.place.homeLaw);
  const line = (law: LawResult, text: string) => (
    <p key={law.law}>
      <button type="button" class="line" onClick={() => p.onLaw(law.law)}>
        <span>{lawOf(law.law, law.name)[lang]}:</span> {tidy(text)}
      </button>
    </p>
  );
  const end = lang === 'hi' ? '।' : '.';
  const short = ({ clause, hour: h }: Found) => {
    const text = clause.duty.text[lang];
    const duty = clause.option ? t(S.ifPlan, { duty: text, plan: clause.option }) : text;
    if (h.state === 'applied') return duty;
    if (h.lean === 'under') return t(S.justUnder);
    return clause.duty.kind === 'stop' ? t(S.mayStop) : t(S.mayApply, { duty });
  };
  const homeFound = home ? found(home, column) : [];
  const homeText = homeFound.length
    ? homeFound.map(short).join('; ') + end
    : home?.hours[column]?.state === 'not'
      ? t(S.noDuty) + end
      : home && lawText(home, day.setting, column, hour, null, lang).replace(/^./, (c) => c.toLowerCase());
  const homeLine = home && homeText ? line(home, homeText) : <p class="plain">{t(S.noHome)}</p>;
  const twice = may && may.law === applied?.law ? may : undefined;
  const w = hour.wbgt;
  const metered = hour.readings.some((r) => r.from === 'meter');
  const air = hour.air ? ` ${hour.air.value.toFixed(1)} °C.` : '';
  const time = clockWords(hour.clock.hour, hour.clock.minute, lang);
  return (
    <section class="answer" id="answer">
      <div class="statement" aria-live="polite">
        <h1>
          {lang === 'hi' ? `${p.placeName} में ${time}।` : `${time} in ${p.placeName}.`}
          {tidy(air)}
        </h1>
        {/* The place's own law comes first. The others never applied there, and a picture of this block must say so. */}
        {homeLine}
        {(applied || may) && <p class="plain">{t(S.ifHere)}</p>}
        {applied && line(applied.law, [applied, ...(twice ? [twice] : [])].map(short).join('; ') + end)}
        {may && !twice && line(may.law, short(may) + end)}
        {!applied && !may && <p>{t(hasWeather(hour) ? S.noneApplied : S.noWeather)}</p>}
        {!applied && !may && hasWeather(hour) && (
          <p class="plain">{healthWords(day.health, hour, column, t)}</p>
        )}
      </div>
      <p class="advice">{t(NOT_ADVICE)}</p>
      <p class="small">
        {t(metered ? S.someMeter : ESTIMATED)}{' '}
        {w &&
          t(w.from === 'meter' ? S.wbgtMeter : w.value >= WBGT_HIGH_C ? S.wbgtHigh : S.wbgtLine, {
            v: `${w.value.toFixed(1)} °C`,
            lo: w.lo.toFixed(1),
            hi: `${w.hi.toFixed(1)} °C`,
          })}{' '}
        {[...homeFound, ...(may ? [may] : [])].slice(0, 1).map((f) => (
          <Agreed key={f.clause.id} outcome={f.hour} />
        ))}
      </p>
      {hour.problems
        .filter((x) => x.detail)
        .map((x) => (
          <p class="wrong" key={x.detail} lang="en">
            {x.detail}
          </p>
        ))}
      <p>
        <button type="button" class="main" onClick={p.onMeter}>
          {t(S.enterMeter)}
        </button>
      </p>
    </section>
  );
}

function LawRow(p: {
  name: string;
  under?: string;
  words: string[];
  cells: Cell[] | null;
  broken?: boolean;
  column: number;
  fresh?: number[];
  rule?: RuleVersion;
  open: boolean;
  onOpen: () => void;
}) {
  return (
    <button type="button" class="row" aria-expanded={p.open} aria-haspopup="dialog" onClick={p.onOpen}>
      <span class="said">
        <b>{p.name}</b> {p.under && <small>{p.under}</small>}
        {p.words.map((w) => (
          <span key={w}>{tidy(w)} </span>
        ))}
        {p.rule && <Stale rule={p.rule} />}
      </span>
      <Strip cells={p.cells} broken={p.broken} at={p.column} fresh={p.fresh} />
    </button>
  );
}

function Key() {
  const t = useText();
  const items: [typeof S.key, Cell[] | null, boolean?][] = [
    [S.keyApplied, [{ sure: 4, maybe: 0, lean: 'over' }]],
    [S.keyOver, [{ sure: 0, maybe: 4, lean: 'over' }]],
    [S.keyUnder, [{ sure: 0, maybe: 4, lean: 'under' }]],
    [S.keyUnknown, [{ sure: 0, maybe: 0, lean: 'over', unknown: true }]],
    [S.keyNot, [{ sure: 0, maybe: 0, lean: 'over' }]],
    [S.keyNotCovered, null, true],
  ];
  return (
    <section class="key">
      <h2>{t(S.key)}</h2>
      <p>{t(S.keyDepth)}</p>
      <ul>
        {items.map(([label, cells, broken]) => (
          <li key={label.en}>
            <Strip cells={cells} broken={broken} /> {t(label)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Main() {
  const t = useText();
  const lang = useLang();
  const { view, change, open, show, close } = useView();
  const [estimator, setEstimator] = useState<Estimator>();
  const [tries, setTries] = useState(0);
  const [meter, setMeter] = useState<Reading[]>(() => keptMeter(view.place));
  const [fresh, setFresh] = useState<number[]>([]);
  const weather = useWeather(view, tries);
  useEffect(() => {
    createEstimator().then(setEstimator);
  }, []);
  useEffect(() => setMeter(keptMeter(view.place)), [view.place.lat, view.place.lon]);

  const columns = useMemo(() => dayColumns(view.date, view.place.zone), [view.date, view.place.zone]);
  const column = Math.min(view.column, columns.length - 1);
  const here = columns[column] as (typeof columns)[number];
  const at = (here.startUtc + here.endUtc) / 2;
  const setColumn = (c: number) => change({ column: Math.max(0, Math.min(columns.length - 1, c)) });
  const setting = { ...DEFAULT_SETTING, ...view.setting };

  const ready = typeof weather === 'object' && estimator;
  const readings = useMemo(() => (ready ? [...weather.readings, ...meter] : []), [weather, meter, ready]);
  const day = useMemo(
    () =>
      ready
        ? evaluateDay({
            place: view.place,
            date: view.date,
            readings,
            setting: view.setting,
            rules: RULES,
            lawAsOf: view.law === 'today' ? today() : view.date,
            estimator,
          })
        : null,
    [ready, readings, view.place, view.date, view.setting, view.law],
  );
  const draftCells = useMemo(() => {
    if (!day || !view.draft) return null;
    const rule = draftRule(view.draft);
    const facts = dayFacts(day.hours);
    return day.hours.map((h) => cellOf(evaluateHour(rule, h, day.setting, facts), rule));
  }, [day, view.draft]);

  const placeName = view.city
    ? view.city.name[lang]
    : `${Math.abs(view.place.lat).toFixed(2)}° ${view.place.lat < 0 ? 'S' : 'N'}, ${Math.abs(view.place.lon).toFixed(2)}° ${view.place.lon < 0 ? 'W' : 'E'}`;
  const work =
    lang === 'hi'
      ? `${WHERE_WORDS[setting.where].hi} ${WORK_WORDS[setting.work].hi} ${SECTOR_WORDS[setting.sector].hi}, ${USED_WORDS[setting.usedToHeat ? 'yes' : 'no'].hi} लोग`
      : `${WORK_WORDS[setting.work].en} ${SECTOR_WORDS[setting.sector].en} ${WHERE_WORDS[setting.where].en}, ${USED_WORDS[setting.usedToHeat ? 'yes' : 'no'].en}`;

  const sun = sunPosition(at, view.place.lat, view.place.lon);
  const half = clockWords(here.hour, 30, lang);
  const long = PERSON_M / Math.tan((Math.max(sun.elevation, 0.5) * Math.PI) / 180);
  const metres =
    long < 1
      ? `${Math.round(long * 100)} ${lang === 'hi' ? 'सेमी' : 'cm'}`
      : `${long.toFixed(long < 10 ? 1 : 0)} ${lang === 'hi' ? 'मीटर' : 'm'}`;
  // The person stands in the middle of the hour. Where the weather is for another minute, the caption says which is drawn.
  const readAt = day?.hours[column]?.clock.minute ?? 0;
  const sunWords =
    sun.elevation > 0
      ? [
          t(readAt === 30 ? S.sunUp : S.sunUpMid, { el: Math.round(sun.elevation), time: half }),
          t(S.shadowLong, { m: metres }),
        ]
      : [t(readAt === 30 ? S.sunDown : S.sunDownMid, { time: half })];

  /** The range the weather data alone gives for the hour of a reading, to set a typed figure against. */
  function estimateAt(utc: number) {
    if (typeof weather !== 'object' || !estimator || setting.where === 'indoor') return undefined;
    const hourOf = (x: number) => Math.floor(x / 36e5);
    const near = weather.readings.filter((r) => hourOf(r.utc) === hourOf(utc));
    return estimator.hour(view.place, near, setting.where, localClock(utc, view.place.zone)).wbgt;
  }

  function addReadings(added: Reading[], date: string) {
    const taken = new Set(added.map((r) => r.utc));
    const next = [...meter.filter((r) => !taken.has(r.utc)), ...added];
    keepMeter(view.place, next);
    setMeter(next);
    const cols = dayColumns(date, view.place.zone);
    const hit = cols.flatMap((c, i) =>
      added.some((r) => r.utc >= c.startUtc && r.utc < c.endUtc) ? [i] : [],
    );
    setFresh(hit);
    change({ date, column: hit.includes(column) ? column : (hit[0] ?? column) });
    close();
  }
  const over = day ? overHealth(day.health, column) : null;
  const hour = day?.hours[column];
  const openLaw = open?.sheet === 'law' ? open.law : null;
  const law = day && [day.health, ...day.laws].find((l) => l.law === openLaw);

  const wordsOf = (l: LawResult): string[] => {
    if (!hour) return [];
    const rule = ruleOf(l);
    const out = [lawText(l, setting, column, hour, over, lang)];
    const h = l.hours[column];
    const possible = rule?.clauses.find((c) => c.id === h?.possible);
    const outcome = h?.clauses.find((c) => c.clauseId === h.possible);
    if (possible && outcome) out.push(clauseWords(outcome, possible.duty.text, hour, lang));
    if (l.status === 'noNumber' && rule?.clauses[0])
      out.push(t(S.itSays, { duty: rule.clauses[0].duty.text[lang] }));
    if (l.law === 'in') out.push(t(STATE_RULES));
    return out;
  };
  const startDraft = () => {
    if (!view.draft) change({ draft: DEFAULT_DRAFT });
    show({ sheet: 'draft' });
  };

  return (
    <div class={open ? 'desk beside' : 'desk'}>
      <main>
        <button type="button" class="where" onClick={() => show({ sheet: 'place' })}>
          <b>
            {placeName}, {weekday(view.date, lang)} {dateWords(view.date, lang)}
          </b>
          <span class="change">{t(S.change)}</span>
          <small>{work}</small>
        </button>
        <Shadow place={view.place} columns={columns} at={at} label={sunWords.join(' ')} onPick={setColumn}>
          <p class="sunwords" aria-hidden="true">
            {sunWords.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </p>
          <div
            class="hours"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerMove={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setColumn(column - 1)}
              disabled={column === 0}
              aria-label={t(S.previousHour)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M13 3L5 10l8 7" />
              </svg>
            </button>
            <input
              type="range"
              min={0}
              max={columns.length - 1}
              step={1}
              value={column}
              aria-label={t(S.hour)}
              aria-valuetext={clockWords(here.hour, hour?.clock.minute ?? 0, lang)}
              onInput={(e) => setColumn(Number(e.currentTarget.value))}
            />
            <button
              type="button"
              onClick={() => setColumn(column + 1)}
              disabled={column === columns.length - 1}
              aria-label={t(S.nextHour)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M7 3l8 7-8 7" />
              </svg>
            </button>
          </div>
        </Shadow>

        {day ? (
          <Answer
            day={day}
            column={column}
            placeName={placeName}
            onLaw={(l) => show({ sheet: 'law', law: l })}
            onMeter={() => show({ sheet: 'meter' })}
          />
        ) : (
          <section class="answer" id="answer" aria-live="polite">
            <h1>
              {weather === 'missing'
                ? t(S.needWeather)
                : weather === 'failed'
                  ? t(S.loadFailed)
                  : t(S.reading)}
            </h1>
            {/* Whoever opens a link to a day that is not bundled gets the answer from here, in one press. */}
            {weather === 'missing' && (
              <AskWeather
                requests={[{ span: { from: view.date, to: view.date }, label: t(S.getWeather) }]}
                place={() => view.place}
                onDone={() => setTries((n) => n + 1)}
              />
            )}
            {weather === 'failed' && (
              <button type="button" class="main" onClick={() => setTries(tries + 1)}>
                {t(S.tryAgain)}
              </button>
            )}
          </section>
        )}

        {estimator && !estimator.modelAvailable && <p class="wrong no-model">{t(S.noModel)}</p>}
        {day && (
          <>
            <Hatches />
            <section class="laws">
              <div class="heading">
                <h2>{view.city ? t(S.asIf, { place: placeName }) : t(S.asIfHere)}</h2>
                <fieldset>
                  <legend>{t(S.lawInForce)}</legend>
                  {(['day', 'today'] as const).map((which) => (
                    <label key={which}>
                      <input
                        type="radio"
                        name="law"
                        checked={view.law === which}
                        onChange={() => change({ law: which })}
                      />
                      <span>{t(which === 'day' ? S.onThatDay : S.today)}</span>
                    </label>
                  ))}
                </fieldset>
              </div>
              <div class="rows">
                <LawRow
                  name={t(S.healthRow)}
                  under={t(S.healthNote)}
                  words={hour ? [healthWords(day.health, hour, column, t)] : []}
                  cells={lawCells(day.health, ruleOf(day.health))}
                  column={column}
                  fresh={fresh}
                  open={openLaw === day.health.law}
                  onOpen={() => show({ sheet: 'law', law: day.health.law })}
                />
                {day.laws.map((l) => (
                  <div key={l.law} class={l.law === 'in' ? 'india' : undefined}>
                    <LawRow
                      name={l.name[lang]}
                      words={wordsOf(l)}
                      cells={lawCells(l, ruleOf(l))}
                      broken={l.status === 'outOfScope'}
                      column={column}
                      fresh={fresh}
                      rule={ruleOf(l)}
                      open={openLaw === l.law}
                      onOpen={() => show({ sheet: 'law', law: l.law })}
                    />
                    {l.law === 'in' && !view.draft && (
                      <p class="missing">
                        <button type="button" onClick={startDraft}>
                          {t(S.writeLine)}
                        </button>
                      </p>
                    )}
                    {l.law === 'in' && view.draft && (
                      <LawRow
                        name={t(S.yourDraft)}
                        words={[draftSentence(view.draft)[lang]]}
                        cells={draftCells}
                        column={column}
                        open={open?.sheet === 'draft'}
                        onOpen={startDraft}
                      />
                    )}
                  </div>
                ))}
              </div>
              <Key />
            </section>
            <p class="actions">
              <button type="button" onClick={() => window.print()}>
                {t(S.printRecord)}
              </button>
              <button
                type="button"
                onClick={() =>
                  download(
                    `heatclause-${view.city?.id ?? 'place'}-${view.date}.json`,
                    JSON.stringify(day, null, 2),
                  )
                }
              >
                {t(S.downloadDay)}
              </button>
            </p>
          </>
        )}
        <p class="ill">
          {t(S.ill)} {view.place.homeLaw === 'in' && <a href="https://112.gov.in/">{t(S.illIndia)}</a>}
        </p>
      </main>

      {open?.sheet === 'place' && (
        <Sheet title={t(S.placeTitle)} subject="place" onClose={close}>
          <PlaceSheet view={view} onView={change} onWeather={() => setTries((n) => n + 1)} onClose={close} />
        </Sheet>
      )}
      {open?.sheet === 'meter' && day && (
        <Sheet
          title={t(S.meterTitle, { time: clockWords(here.hour, hour?.clock.minute ?? 0, lang) })}
          subject="meter"
          onClose={close}
        >
          <MeterSheet
            date={view.date}
            zone={view.place.zone}
            utc={here.startUtc + (hour?.clock.minute ?? 0) * 6e4}
            count={meter.length}
            estimateAt={estimateAt}
            onReadings={addReadings}
            onRemove={() => {
              keepMeter(view.place, []);
              setMeter([]);
              setFresh([]);
              close();
            }}
          />
        </Sheet>
      )}
      {open?.sheet === 'draft' && view.draft && day && estimator && typeof weather === 'object' && (
        <Sheet title={t(S.draftTitle)} subject="draft" onClose={close}>
          <DraftSheet
            draft={view.draft}
            onDraft={(draft) => change({ draft })}
            onRemove={() => {
              change({ draft: null });
              close();
            }}
            cells={draftCells}
            column={column}
            place={view.place}
            placeName={placeName}
            weather={weather}
            city={view.city}
            date={view.date}
            onWeather={() => setTries((n) => n + 1)}
            setting={view.setting}
            estimator={estimator}
          />
        </Sheet>
      )}
      {law && day && (
        <Sheet
          title={law.law === 'niosh' ? t(S.healthRow) : law.name[lang]}
          subject={`${law.law}${law.version}`}
          onClose={close}
        >
          <LawSheet law={law} day={day} column={column} />
        </Sheet>
      )}
      {day && <Record day={day} columns={columns} column={column} placeName={placeName} work={`${work}.`} />}
    </div>
  );
}

mount('main', <Main />);
