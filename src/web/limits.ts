import { type Bi, dateWords, type Lang, type Measure, type Test } from '../core/index.ts';
import { SECTOR_WORDS, WARNING_WORDS, WHERE_WORDS, WORK_WORDS } from './words.ts';

export const MEASURE_WORDS: Record<Measure, Bi> = {
  wbgt_c: { en: 'WBGT', hi: 'WBGT' },
  air_c: { en: 'air temperature', hi: 'हवा का तापमान' },
  heat_index_f: { en: 'heat index', hi: 'हीट इंडेक्स' },
  kma_apparent_c: { en: 'Korean apparent temperature', hi: 'कोरियाई अनुभूत तापमान' },
  day_max_air_c: { en: 'the day’s high', hi: 'दिन का अधिकतम तापमान' },
  wet_bulb_c: { en: 'wet bulb', hi: 'वेट बल्ब' },
  globe_c: { en: 'globe', hi: 'ग्लोब' },
};

/** "1 June": the year is cut off a full date so that months are spelt in one place only. */
export const dayMonth = (monthDay: string, lang: Lang) =>
  dateWords(`2000-${monthDay}`, lang).replace(/ \d{4}$/, '');

const list = (xs: string[], lang: Lang) => xs.join(lang === 'hi' ? ' या ' : ' or ').toLowerCase();

/** The condition of a clause as a phrase, such as "WBGT more than 32.1 °C". */
export function testWords(t: Test, lang: Lang): string {
  const hi = lang === 'hi';
  if ('all' in t)
    return t.all
      .map((x) => testWords(x, lang))
      .filter(Boolean)
      .join(', ');
  if ('any' in t) return t.any.map((x) => testWords(x, lang)).join(hi ? ', या ' : ', or ');
  if ('measure' in t) {
    const name = MEASURE_WORDS[t.measure][lang];
    const v = `${t.value} °${t.unit}`;
    if (hi) return `${name} ${v} ${{ gt: 'से ज़्यादा', gte: 'या ज़्यादा', lt: 'से कम', lte: 'या कम' }[t.op]}`;
    return `${name} ${{ gt: 'more than', gte: 'at least', lt: 'less than', lte: 'at most' }[t.op]} ${v}`;
  }
  if ('season' in t) {
    const [a, b] = [dayMonth(t.season.from, lang), dayMonth(t.season.to, lang)];
    return hi ? `${a} से ${b} तक` : `${a} to ${b}`;
  }
  if ('clock' in t) return hi ? `${t.clock.from} से ${t.clock.to}` : `${t.clock.from} to ${t.clock.to}`;
  if ('setting' in t) {
    const s = t.setting;
    return [
      s.work &&
        (hi
          ? `${list(
              s.work.map((w) => WORK_WORDS[w].hi),
              lang,
            )} काम`
          : `${list(
              s.work.map((w) => WORK_WORDS[w].en),
              lang,
            )} work`),
      s.where &&
        list(
          s.where.map((w) => WHERE_WORDS[w][lang]),
          lang,
        ),
      s.sector &&
        list(
          s.sector.map((w) => SECTOR_WORDS[w][lang]),
          lang,
        ),
      s.longWork && (hi ? 'लंबे समय का काम' : 'prolonged work'),
      s.usedToHeat === true && (hi ? 'गर्मी के आदी लोग' : 'people used to the heat'),
      s.usedToHeat === false && (hi ? 'गर्मी के लिए नए लोग' : 'people new to the heat'),
    ]
      .filter(Boolean)
      .join(', ');
  }
  if ('given' in t) {
    const levels = list(
      t.in.map((l) => WARNING_WORDS[l][lang]),
      lang,
    );
    return hi ? `${levels} सरकारी चेतावनी` : `an official ${levels} warning`;
  }
  if ('cannotCheck' in t)
    return hi ? 'जब दूसरे उपाय कामगारों को न बचाएँ' : 'if other measures did not protect the workers';
  if ('nioshLimit' in t)
    return hi ? 'WBGT इस काम की स्वास्थ्य सीमा से ज़्यादा' : 'WBGT over the health limit for this work';
  return hi
    ? 'वेट बल्ब, ड्राई बल्ब के लिए नियम की तालिका से ज़्यादा'
    : 'wet bulb over the rule’s table for the dry bulb';
}
