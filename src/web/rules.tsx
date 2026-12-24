import { useEffect } from 'preact/hooks';
import { type Bi, dateWords, NOT_ADVICE, NOT_ENCODED, RULES, RULES_VERSION, readOn } from '../core/index.ts';
import { testWords } from './limits.ts';
import { inForceWords, RuleFacts, Stale } from './parts/law-sheet.tsx';
import { download, mount, REPO, Statute, useLang, useText } from './parts/shell.tsx';
import { S, sentence } from './words.ts';

const R = {
  title: { en: 'Every rule here, and the words it rests on', hi: 'यहाँ का हर नियम, और जिन शब्दों पर वह टिका है' },
  intro: {
    en: '{n} versions of rules, each quoted from a text we opened. Every one was turned into numbers twice, the second time from the text alone, and the two readings were compared.',
    hi: 'नियमों के {n} संस्करण, हर एक उस पाठ से उद्धृत जिसे हमने खोला। हर नियम दो बार अंकों में बदला गया, दूसरी बार केवल पाठ देखकर, और दोनों का मिलान किया गया।',
  },
  both: {
    en: 'Both readings were made by an AI model (Claude), not by a lawyer.',
    hi: 'दोनों बार पढ़ने का काम एक AI मॉडल (Claude) ने किया, किसी वकील ने नहीं।',
  },
  all: { en: 'Download all rules (JSON)', hi: 'सारे नियम डाउनलोड करें (JSON)' },
  format: { en: 'How a rule file is written', hi: 'नियम फ़ाइल कैसे लिखी जाती है' },
  second: { en: 'Where the two readings disagreed', hi: 'दोनों पाठ कहाँ अलग निकले' },
  read: { en: 'read {date}', hi: '{date} को पढ़ा' },
  missing: { en: 'Not encoded, and why', hi: 'जो शामिल नहीं, और क्यों' },
  missingIntro: {
    en: 'A law missing here may still exist. This list is what we know we have left out.',
    hi: 'जो कानून यहाँ नहीं है, वह फिर भी हो सकता है। यह सूची वह है जो हमें पता है कि छूटा है।',
  },
  fix: { en: 'How to correct a rule', hi: 'नियम कैसे सुधारें' },
  fixText: {
    en: 'Open an issue with the clause, a link to the official text, and what it should say. The quote, the source and the date read are changed together, and the old version stays for the days it was in force.',
    hi: 'एक इश्यू खोलें जिसमें धारा, सरकारी पाठ का लिंक, और सही बात हो। उद्धरण, स्रोत और पढ़ने की तारीख़ साथ बदलते हैं, और पुराना संस्करण उन दिनों के लिए रहता है जब वह लागू था।',
  },
  open: { en: 'Report a wrong rule on GitHub', hi: 'GitHub पर ग़लत नियम बताएँ' },
} satisfies Record<string, Bi>;

function Rules() {
  const t = useText();
  const lang = useLang();
  useEffect(() => {
    const go = () => {
      const el = document.getElementById(location.hash.slice(1));
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView();
      }
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, []);
  return (
    <main class="text">
      <h1>{t(R.title)}</h1>
      <p>{t(R.intro, { n: RULES.length })}</p>
      <p>
        {t(R.both)} {t(NOT_ADVICE)}
      </p>
      <p class="actions">
        <button
          type="button"
          onClick={() =>
            download(
              'heatclause-rules.json',
              JSON.stringify({ rulesVersion: RULES_VERSION, rules: RULES, notEncoded: NOT_ENCODED }, null, 2),
            )
          }
        >
          {t(R.all)}
        </button>
      </p>
      <p>
        <a href={`${REPO}/blob/main/docs/RULE-FORMAT.md`}>{t(R.format)}</a>
        <br />
        <a href={`${REPO}/blob/main/docs/DISAGREEMENTS.md`}>{t(R.second)}</a>
      </p>
      <div class="gazette">
        {RULES.map((r) => (
          <details class="rule" id={r.id} key={r.id}>
            <summary>
              <b>{r.name[lang]}</b>
              {inForceWords(r, lang, t)}
              <small lang="en">{r.instrument}</small>
              <small>{t(R.read, { date: dateWords(readOn(r) ?? '2026-12-24', lang) })}</small>
              <Stale rule={r} />
            </summary>
            <div>
              {r.clauses.map((c) => (
                <section class="clause" key={c.id}>
                  <p class="article">{c.article}</p>
                  <Statute lang={c.quote.lang} text={c.quote.text} />
                  {c.quote.lang !== lang && (
                    <div class="translation">
                      <p class="statute" lang={lang}>
                        {c.translation[lang]}
                      </p>
                      <p class="note">{t(S.translation)}</p>
                    </div>
                  )}
                  <div class="verdict">
                    <p class="says">
                      {c.duty.strength === 'recommended'
                        ? t(S.recommended, { duty: c.duty.text[lang] })
                        : sentence(c.duty.text[lang])}
                    </p>
                    <p>{c.when ? t(S.limit, { limit: testWords(c.when, lang) }) : t(S.noTest)}</p>
                  </div>
                </section>
              ))}
              <RuleFacts rule={r} />
            </div>
          </details>
        ))}
      </div>
      <section>
        <h2>{t(R.missing)}</h2>
        <p>{t(R.missingIntro)}</p>
        <ul class="not-encoded gazette">
          {NOT_ENCODED.map((x) => (
            <li key={x.place.en}>
              <b>{x.place[lang]}</b>
              {x.reason[lang]}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>{t(R.fix)}</h2>
        <p>{t(R.fixText)}</p>
        <p>
          <a href={`${REPO}/issues/new?template=wrong-result.yml`}>{t(R.open)}</a>
        </p>
      </section>
    </main>
  );
}

mount('rules', <Rules />);
