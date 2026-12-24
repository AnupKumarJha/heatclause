import { type ComponentChildren, createContext, render } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import { type Bi, type Lang, MACHINE_HINDI } from '../../core/index.ts';
import '../style.css';
import { fill, S, tidy } from '../words.ts';

const STORED = 'heatclause.lang';

/** The address wins, then the last choice made here, then what the browser asks for. */
function firstLang(): Lang {
  const asked = new URLSearchParams(location.search).get('lang');
  if (asked === 'hi' || asked === 'en') return asked;
  try {
    const kept = localStorage.getItem(STORED);
    if (kept === 'hi' || kept === 'en') return kept;
  } catch {
    // Storage can be switched off. The page works without it.
  }
  return navigator.language.toLowerCase().startsWith('hi') ? 'hi' : 'en';
}

const Language = createContext<{ lang: Lang; set: (l: Lang) => void }>({ lang: 'en', set: () => {} });

export const useLang = (): Lang => useContext(Language).lang;

/** Returns a function that picks the current language and fills the gaps. */
export function useText(): (b: Bi, values?: Record<string, string | number>) => string {
  const lang = useLang();
  return (b, values) => tidy(values ? fill(b[lang], values) : b[lang]);
}

type PageName = 'main' | 'rules' | 'proof' | 'sources';
export const REPO = 'https://github.com/AnupKumarJha/heatclause';

function Bar({ page }: { page: PageName }) {
  const t = useText();
  const { lang, set } = useContext(Language);
  const link = (name: PageName, href: string) => (
    <a href={href} aria-current={page === name ? 'page' : undefined}>
      {t(S[name])}
    </a>
  );
  return (
    <header class="bar">
      <a class="brand" href="./" aria-current={page === 'main' ? 'page' : undefined}>
        HeatClause
      </a>
      <nav aria-label={t(S.pages)}>
        {link('rules', './rules')}
        {link('proof', './proof')}
        <button
          type="button"
          lang={lang === 'en' ? 'hi' : 'en'}
          onClick={() => set(lang === 'en' ? 'hi' : 'en')}
        >
          {S.otherLanguage[lang]}
        </button>
      </nav>
    </header>
  );
}

function Foot({ page }: { page: PageName }) {
  const t = useText();
  const lang = useLang();
  return (
    <footer class="foot">
      {/* The first page knows the place, and says this itself with the number for it. */}
      {page !== 'main' && (
        <p class="ill">
          {t(S.ill)} {t(S.illIndia)}
        </p>
      )}
      <p>
        <a href="./sources">{t(S.sources)}</a>
        <a href={REPO}>GitHub</a>
        <a href="https://open-meteo.com/">{t(S.weatherBy)}</a>
      </p>
      {lang === 'hi' && <p>{MACHINE_HINDI}</p>}
    </footer>
  );
}

function Shell({ page, children }: { page: PageName; children: ComponentChildren }) {
  const [lang, setLang] = useState(firstLang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const set = (l: Lang) => {
    setLang(l);
    try {
      localStorage.setItem(STORED, l);
    } catch {
      // As above: the choice then lasts until the page is closed.
    }
  };
  return (
    <Language.Provider value={{ lang, set }}>
      <Bar page={page} />
      {children}
      <Foot page={page} />
    </Language.Provider>
  );
}

export function mount(page: PageName, content: ComponentChildren): void {
  render(<Shell page={page}>{content}</Shell>, document.getElementById('app') as HTMLElement);
}

/** Saves text as a file without sending it anywhere. */
export function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Quoted words keep their own language, direction and typeface wherever they appear. */
export function Statute({ lang, text }: { lang: string; text: string }) {
  return (
    <blockquote class="statute" lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {text}
    </blockquote>
  );
}
