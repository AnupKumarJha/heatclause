// Cuts the Chinese, Japanese, Korean and Arabic fonts down to the characters that the quoted laws use.
// The full files are over 4 MB together, and the service worker keeps every built file for offline use.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import subsetFont from 'subset-font';

const root = join(import.meta.dirname, '..');
const require = createRequire(import.meta.url);

const FONTS = {
  ja: 'noto-serif-jp/files/noto-serif-jp-japanese-400-normal.woff2',
  zh: 'noto-serif-sc/files/noto-serif-sc-chinese-simplified-400-normal.woff2',
  ko: 'noto-serif-kr/files/noto-serif-kr-korean-400-normal.woff2',
  ar: 'noto-naskh-arabic/files/noto-naskh-arabic-arabic-400-normal.woff2',
};

/** Small enough to ship whole. Copied here so that only the modern format is built, without the older fallback. */
const WHOLE = {
  'anek-latin-500': 'anek-devanagari/files/anek-devanagari-latin-500-normal.woff2',
  'anek-latin-800': 'anek-devanagari/files/anek-devanagari-latin-800-normal.woff2',
  'anek-hindi-500': 'anek-devanagari/files/anek-devanagari-devanagari-500-normal.woff2',
  'anek-hindi-800': 'anek-devanagari/files/anek-devanagari-devanagari-800-normal.woff2',
  'noto-latin': 'noto-serif/files/noto-serif-latin-400-normal.woff2',
  'noto-hindi': 'noto-serif-devanagari/files/noto-serif-devanagari-devanagari-400-normal.woff2',
};

/** Article numbers such as 第六百十二条の二 stand outside the quotes, so each language gets its names too. */
const used = Object.fromEntries(Object.keys(FONTS).map((lang) => [lang, new Set()]));
const take = (lang, text) => {
  for (const c of text) used[lang]?.add(c);
};
const walk = (node) => {
  if (Array.isArray(node)) node.forEach(walk);
  else if (node && typeof node === 'object') {
    if (node.quote) {
      take(node.quote.lang, node.quote.text);
      take(node.quote.lang, node.article);
    }
    Object.values(node).forEach(walk);
  }
};
for (const f of readdirSync(join(root, 'data/rules')))
  walk(JSON.parse(readFileSync(join(root, 'data/rules', f), 'utf8')));

const out = join(root, 'src/web/fonts');
mkdirSync(out, { recursive: true });
for (const [name, file] of Object.entries(WHOLE))
  copyFileSync(require.resolve(`@fontsource/${file}`), join(out, `${name}.woff2`));
for (const [lang, file] of Object.entries(FONTS)) {
  const font = readFileSync(require.resolve(`@fontsource/${file}`));
  // Letters and digits below U+0250 come from Noto Serif, so that numbers look the same in every statute.
  const text = [...used[lang]].filter((c) => c.codePointAt(0) > 0x24f).join('');
  const small = await subsetFont(font, text, { targetFormat: 'woff2' });
  writeFileSync(join(out, `${lang}.woff2`), small);
  console.log(`${lang}: ${[...text].length} characters, ${Math.round(small.length / 1024)} KB`);
}
