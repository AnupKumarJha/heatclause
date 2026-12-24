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

/** The characters a font can draw, read from its character map (formats 4 and 12, which are all these fonts use). */
function drawn(font) {
  const u16 = (o) => font.readUInt16BE(o);
  const u32 = (o) => font.readUInt32BE(o);
  const found = new Set();
  const tables = Array.from({ length: u16(4) }, (_, i) => 12 + i * 16);
  const cmap = u32(tables.find((o) => font.toString('latin1', o, o + 4) === 'cmap') + 8);
  for (let i = 0; i < u16(cmap + 2); i++) {
    const at = cmap + u32(cmap + 4 + i * 8 + 4);
    if (u16(at) === 12)
      for (let g = at + 16; g < at + 16 + u32(at + 12) * 12; g += 12)
        for (let c = u32(g); c <= u32(g + 4); c++) found.add(c);
    if (u16(at) === 4) {
      const n = u16(at + 6);
      for (let s = 0; s < n; s += 2)
        for (let c = u16(at + 16 + n + s); c <= u16(at + 14 + s) && c < 0xffff; c++) found.add(c);
    }
  }
  return found;
}

// The Chinese law writes ℃ as one character, which the main file leaves to another. It becomes a file of its own.
used.zh.delete('℃');
used.celsius = new Set('℃');
FONTS.celsius = 'noto-serif-sc/files/noto-serif-sc-107-400-normal.woff2';

const out = join(root, 'src/web/fonts');
mkdirSync(out, { recursive: true });
for (const [name, file] of Object.entries(WHOLE))
  copyFileSync(require.resolve(`@fontsource/${file}`), join(out, `${name}.woff2`));
for (const [lang, file] of Object.entries(FONTS)) {
  const font = readFileSync(require.resolve(`@fontsource/${file}`));
  // Letters and digits below U+0250 come from Noto Serif, so that numbers look the same in every statute.
  const text = [...used[lang]].filter((c) => c.codePointAt(0) > 0x24f).join('');
  const can = drawn(await subsetFont(font, text, { targetFormat: 'truetype' }));
  const missing = [...text].filter((c) => !can.has(c.codePointAt(0)));
  if (missing.length) throw new Error(`The ${lang} font cannot draw: ${missing.join(' ')}`);
  const small = await subsetFont(font, text, { targetFormat: 'woff2' });
  writeFileSync(join(out, `${lang}.woff2`), small);
  console.log(`${lang}: ${[...text].length} characters, ${Math.round(small.length / 1024)} KB`);
}
