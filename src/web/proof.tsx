import { useMemo, useRef, useState } from 'preact/hooks';
import { type Bi, CITIES, dayColumns, type Place } from '../core/index.ts';
import { groups } from '../proof/checks.ts';
import { type Check, type Result, runCheck, summarise } from '../proof/harness.ts';
import { Shadow } from './parts/shadow.tsx';
import { mount, REPO, useLang, useText } from './parts/shell.tsx';

const P = {
  title: {
    en: 'What was printed, and what this tool answers',
    hi: 'जो छपा है, और यह औज़ार जो उत्तर देता है',
  },
  intro: {
    en: '{n} checks set the tool against the laws’ own words, official tables, other people’s programs and measured heat. They run on your device, with the same code that answers on the first page.',
    hi: '{n} जाँचें इस औज़ार को कानूनों के अपने शब्दों, सरकारी तालिकाओं, दूसरों के प्रोग्रामों और नापी गई गर्मी के सामने रखती हैं। ये आपके फ़ोन पर चलती हैं, उसी कोड से जो पहले पन्ने पर उत्तर देता है।',
  },
  english: { en: '', hi: 'जाँचों का पाठ अंग्रेज़ी में है, जैसा स्रोतों में छपा है।' },
  run: { en: 'Run the {n} checks', hi: '{n} जाँचें चलाएँ' },
  again: { en: 'Run them again', hi: 'फिर से चलाएँ' },
  running: { en: 'Checking {i} of {n}', hi: '{n} में से {i} की जाँच' },
  match: { en: 'match', hi: 'मेल खाती हैं' },
  differs: { en: 'differ, each explained below', hi: 'अलग हैं, हर एक की वजह नीचे है' },
  fail: { en: 'failed', hi: 'नाकाम' },
  published: { en: 'Published', hi: 'छपा हुआ' },
  ours: { en: 'This tool', hi: 'यह औज़ार' },
  notRun: { en: 'not run yet', hi: 'अभी नहीं चली' },
  within: { en: 'Counts as a match within {tol}: {why}', hi: '{tol} तक का फ़र्क़ मेल माना जाता है: {why}' },
  why: { en: 'Differs: {why}', hi: 'अलग है: {why}' },
  failed: { en: 'Failed.', hi: 'नाकाम।' },
  time: {
    en: 'The checks took {ms} ms of computing. The page slows them down so that you can watch.',
    hi: 'जाँचों की गणना में {ms} मिलीसेकंड लगे। पन्ना इन्हें धीमा चलाता है ताकि आप देख सकें।',
  },
  notSaid: {
    en: 'What this does not show: that the laws were read as a lawyer would read them, or that an estimate from weather equals a meter on site.',
    hi: 'इससे यह साबित नहीं होता कि कानून वैसे पढ़े गए जैसे कोई वकील पढ़ता, या कि मौसम से लगाया अनुमान मौके के मीटर के बराबर है।',
  },
  study: {
    en: 'How the estimates were tested, with the misses',
    hi: 'अनुमानों की जाँच कैसे हुई, ग़लतियों समेत',
  },
} satisfies Record<string, Bi>;

const PATNA = CITIES.find((c) => c.id === 'patna')?.place as Place;
const COLUMNS = dayColumns('2024-05-30', PATNA.zone);
/** The checks run from half past five to noon: the shadow is gone when the last one lands. */
const [DAWN, NOON] = [(COLUMNS[5]?.startUtc ?? 0) + 18e5, (COLUMNS[11]?.startUtc ?? 0) + 28e5];
const ALL = groups.flatMap((g) => g.checks);

const show = (x: Check['expected'] | undefined, unit = '') =>
  typeof x === 'boolean'
    ? x
      ? 'yes'
      : 'no'
    : typeof x === 'number'
      ? `${Number(x.toFixed(3))}${unit && ` ${unit}`}`
      : `${x ?? ''}${unit && ` ${unit}`}`;

function Row({ check, result }: { check: Check; result?: Result }) {
  const t = useText();
  const verdict = result?.verdict;
  const bad = verdict === 'fail' || verdict === 'error';
  return (
    <li class={result ? 'check landed' : 'check'} id={check.id}>
      <div lang="en">
        <p>
          <span class={`mark ${verdict ?? ''}`} aria-hidden="true" />
          {check.claim}
        </p>
        <p class="note">
          <a href={check.source.url}>{check.source.title}</a>, {check.source.where}
        </p>
      </div>
      <dl class="values">
        <div>
          <dt>{t(P.published)}</dt>
          <dd lang="en">{show(check.expected, check.unit)}</dd>
        </div>
        <div>
          <dt>{t(P.ours)}</dt>
          {result ? (
            <dd lang="en">{result.error ?? show(result.actual, check.unit)}</dd>
          ) : (
            <dd class="waiting">{t(P.notRun)}</dd>
          )}
        </div>
      </dl>
      {verdict === 'differs' ? (
        <p class="why">{t(P.why, { why: check.knownDifference ?? '' })}</p>
      ) : bad ? (
        <p class="wrong">{t(P.failed)}</p>
      ) : (
        check.tolerance && (
          <p class="why note">
            {t(P.within, {
              tol: `${check.tolerance}${check.unit ? ` ${check.unit}` : ''}`,
              why: check.toleranceReason ?? '',
            })}
          </p>
        )
      )}
    </li>
  );
}

function Proof() {
  const t = useText();
  const lang = useLang();
  const [results, setResults] = useState<Map<string, Result>>(new Map());
  const [state, setState] = useState<'idle' | 'running' | 'done'>('idle');
  const busy = useRef(false);
  const n = ALL.length;
  const landed = [...results.values()];
  const sum = summarise(landed);
  const last = landed.at(-1);

  async function run() {
    if (busy.current) return;
    busy.current = true;
    setState('running');
    setResults(new Map());
    delete document.documentElement.dataset.proof;
    const pause = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 130;
    const seen = new Map<string, Result>();
    for (const check of ALL) {
      seen.set(check.id, await runCheck(check));
      setResults(new Map(seen));
      await new Promise((next) => setTimeout(next, pause));
    }
    setState('done');
    const { total, match, differs, fail, error } = summarise([...seen.values()]);
    // For a script that checks the live site: the same totals the page shows.
    document.documentElement.dataset.proof = JSON.stringify({ total, match, differs, fail: fail + error });
    busy.current = false;
  }
  const at = DAWN + ((NOON - DAWN) * landed.length) / n;
  const list = useMemo(
    () =>
      groups.map((g) => (
        <section key={g.id}>
          <h2 lang="en">{g.title}</h2>
          <p lang="en">{g.about}</p>
          <ul class="gazette checks">
            {g.checks.map((c) => (
              <Row key={c.id} check={c} result={results.get(c.id)} />
            ))}
          </ul>
        </section>
      )),
    [results, lang],
  );

  return (
    <main>
      <div class="text">
        <h1>{t(P.title)}</h1>
        <p>
          {t(P.intro, { n })} {t(P.english)}
        </p>
        <p class="actions">
          <button type="button" class="main" onClick={run} disabled={state === 'running'}>
            {state === 'running'
              ? t(P.running, { i: landed.length, n })
              : t(state === 'done' ? P.again : P.run, { n })}
          </button>
        </p>
      </div>
      <div class="stage">
        <Shadow full place={PATNA} columns={COLUMNS} at={at} label="" />
        <div class="slats" aria-hidden="true">
          {ALL.map((c) => {
            const v = results.get(c.id)?.verdict;
            return <i key={c.id} class={v === 'fail' || v === 'error' ? 'bad' : v} />;
          })}
        </div>
      </div>
      <div class="text">
        <p class="tally" role="status">
          <span>
            <b>{sum.match}</b> {t(P.match)}
          </span>
          <span>
            <b>{sum.differs}</b> {t(P.differs)}
          </span>
          <span>
            <b>{sum.fail + sum.error}</b> {t(P.fail)}
          </span>
        </p>
        <p class="latest" lang="en" aria-hidden="true">
          {state === 'running' && last && (
            <>
              {last.check.claim}
              <b>
                {P.published.en}: {show(last.check.expected, last.check.unit)}. {P.ours.en}:{' '}
                {last.error ?? show(last.actual, last.check.unit)}.
              </b>
            </>
          )}
        </p>
        {state === 'done' && (
          <p class="note">{t(P.time, { ms: Math.round(landed.reduce((ms, r) => ms + r.ms, 0)) })}</p>
        )}
        <p class="limits">
          {t(P.notSaid)} <a href={`${REPO}/blob/main/docs/VALIDATION.md`}>{t(P.study)}</a>
        </p>
        {list}
      </div>
    </main>
  );
}

mount('proof', <Proof />);
