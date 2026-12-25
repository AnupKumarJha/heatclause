import type { Bi, Clause, HourInput, LawHour, LawResult, Outcome, ReasonCode, RuleVersion } from './types.ts';

export type Lang = keyof Bi;

/** One sentence for each reason, in both languages. The Hindi is machine-drafted and awaits a native reviewer. */
export const REASONS: Record<ReasonCode, Bi> = {
  NO_WEATHER: { en: 'there is no weather for this hour', hi: 'इस घंटे का मौसम का आँकड़ा नहीं है' },
  NO_HUMIDITY: { en: 'there is no humidity for this hour', hi: 'इस घंटे की नमी का आँकड़ा नहीं है' },
  NO_WBGT: { en: 'there is no WBGT for this hour', hi: 'इस घंटे का WBGT नहीं है' },
  NO_WET_BULB: {
    en: 'this rule needs a wet-bulb reading in the room',
    hi: 'इस नियम के लिए कमरे की वेट-बल्ब रीडिंग चाहिए',
  },
  NO_GLOBE: {
    en: 'a globe reading in the room could lower the limit',
    hi: 'कमरे की ग्लोब रीडिंग से सीमा घट सकती है',
  },
  NO_OUTSIDE_WET_BULB: {
    en: 'a wet-bulb reading outside in the shade could raise the limit',
    hi: 'बाहर छाया की वेट-बल्ब रीडिंग से सीमा बढ़ सकती है',
  },
  INDOOR_NO_READING: {
    en: 'a room cannot be estimated from the weather, so a meter reading is needed',
    hi: 'कमरे का अनुमान मौसम से नहीं लगता, इसलिए मीटर की रीडिंग चाहिए',
  },
  NEEDS_OFFICIAL_WARNING: {
    en: 'the rule turns on that day’s official heat warning',
    hi: 'यह नियम उस दिन की सरकारी गर्मी चेतावनी पर टिका है',
  },
  NEEDS_OFFICIAL_FORECAST: {
    en: 'the rule turns on that day’s official forecast',
    hi: 'यह नियम उस दिन के सरकारी पूर्वानुमान पर टिका है',
  },
  NO_MODEL: {
    en: 'this device cannot run the heat model, so WBGT cannot be estimated here',
    hi: 'यह उपकरण ताप मॉडल नहीं चला सकता, इसलिए यहाँ WBGT का अनुमान नहीं बन सकता',
  },
  MODEL_NOT_CONVERGED: {
    en: 'the heat model found no answer for this hour',
    hi: 'गर्मी का मॉडल इस घंटे का उत्तर नहीं निकाल सका',
  },
  OUT_OF_RANGE: { en: 'a value is outside the accepted range', hi: 'कोई मान मान्य सीमा से बाहर है' },
  OUT_OF_SCHEDULE: {
    en: 'the room is hotter than the rule’s table goes',
    hi: 'कमरा नियम की तालिका से भी ज़्यादा गर्म है',
  },
  CONTRADICTION: { en: 'the readings contradict each other', hi: 'रीडिंग आपस में मेल नहीं खातीं' },
  SECTOR_UNCLEAR: {
    en: 'the rule lists some trades and not others',
    hi: 'नियम में कुछ काम गिनाए गए हैं, सब नहीं',
  },
  KMA_SEASON: {
    en: 'the Korean agency publishes this measure for May to September',
    hi: 'कोरियाई एजेंसी यह माप मई से सितंबर तक जारी करती है',
  },
  EST_CAP: {
    en: 'above this limit our estimates were wrong too often to say more',
    hi: 'इस सीमा से ऊपर हमारे अनुमान इतनी बार ग़लत निकले कि इससे ज़्यादा नहीं कहा जा सकता',
  },
  OTHER_MEASURES: {
    en: 'it applied only if other measures did not protect the workers, and the hours the warning covered are not known here',
    hi: 'यह तभी लागू था जब दूसरे उपाय कामगारों को न बचा पाए हों, और चेतावनी किन घंटों की थी यह यहाँ मालूम नहीं',
  },
  PROXY: {
    en: 'the rule names the official forecast, and this is the day’s own temperature',
    hi: 'नियम सरकारी पूर्वानुमान की बात करता है, और यह उस दिन का अपना तापमान है',
  },
};

export const NOT_ADVICE: Bi = {
  en: 'Not legal advice. No lawyer has reviewed these rules.',
  hi: 'यह कानूनी सलाह नहीं है। किसी वकील ने इन नियमों की जाँच नहीं की है।',
};
export const ESTIMATED: Bi = {
  en: 'Estimated from weather data, not measured on site.',
  hi: 'मौसम के आँकड़ों से अनुमान, मौके पर नापा नहीं गया।',
};
export const MACHINE_HINDI = 'मशीन से अनूदित। मातृभाषी समीक्षा बाकी है।';
/** Said wherever India's empty row is shown, because the row speaks for the central government's rules alone. */
export const STATE_RULES: Bi = {
  en: 'State rules have not been read, Bihar’s included. The one exception is Goa’s, for factories.',
  hi: 'राज्यों के नियम नहीं पढ़े गए, बिहार के भी नहीं। अकेला अपवाद गोवा का कारखानों वाला नियम है।',
};
export const STILL_OVER_HEALTH: Bi = {
  en: 'No duty found in this law. The heat was still over the health limit.',
  hi: 'इस कानून में कोई कर्तव्य नहीं मिला। गर्मी फिर भी स्वास्थ्य सीमा से ऊपर थी।',
};
/** The same for an estimate that is over the health limit by less than its own error. */
const MAYBE_OVER_HEALTH: Bi = {
  en: 'No duty found in this law. The heat may still have been over the health limit.',
  hi: 'इस कानून में कोई कर्तव्य नहीं मिला। गर्मी फिर भी स्वास्थ्य सीमा से ऊपर हो सकती थी।',
};

const MONTHS_HI = 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर'.split(' ');
const MONTHS_EN =
  'January February March April May June July August September October November December'.split(' ');

/** "17 July 2025". Written out here because phones disagree on how Hindi dates look. */
export function dateWords(date: string, lang: Lang): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return `${d} ${(lang === 'hi' ? MONTHS_HI : MONTHS_EN)[m - 1]} ${y}`;
}

/** The size of a margin without its sign, "3.3 °C". */
export function marginWords(m: { value: number; unit: 'C' | 'F' }, lang: Lang): string {
  const x = Math.abs(m.value);
  if (x < 0.05) return lang === 'hi' ? `0.1 °${m.unit} से कम` : `less than 0.1 °${m.unit}`;
  return `${x.toFixed(1)} °${m.unit}`;
}

const MEASURED = {
  wbgt_c: 'wbgt',
  air_c: 'air',
  heat_index_f: 'heatIndexF',
  kma_apparent_c: 'kmaC',
  wet_bulb_c: 'wetBulb',
  globe_c: 'globe',
} as const;

const rest = (codes: ReasonCode[], lang: Lang) => codes.map((c) => REASONS[c][lang]).join('; ');

const capital = (text: string) => text.replace(/^./, (c) => c.toUpperCase());

/** What would turn a "may" into a yes or a no. */
function settledBy(o: Outcome, lang: Lang): string {
  if (o.reasons.includes('PROXY'))
    return lang === 'hi'
      ? 'उस दिन का सरकारी पूर्वानुमान डालने से पक्का होगा।'
      : 'That day’s official forecast would settle it.';
  if (o.reasons.includes('NO_OUTSIDE_WET_BULB'))
    return lang === 'hi'
      ? 'बाहर छाया की वेट-बल्ब रीडिंग से पक्का होगा।'
      : 'A wet-bulb reading outside in the shade would settle it.';
  return lang === 'hi' ? 'मीटर की रीडिंग से पक्का होगा।' : 'A meter would settle it.';
}

/** One clause's answer for one hour as a sentence. `duty` is the clause's short text. */
export function clauseWords(o: Outcome, duty: Bi, hour: HourInput, lang: Lang): string {
  const hi = lang === 'hi';
  const m = o.margin;
  if (o.state === 'applied') {
    const part = o.part
      ? hi
        ? ` (${o.part.from} से ${o.part.to})`
        : ` (${o.part.from} to ${o.part.to})`
      : '';
    return `${hi ? 'लागू था' : 'Applied'}: ${duty[lang]}${part}${hi ? '।' : '.'}`;
  }
  if (o.state === 'unknown')
    return `${hi ? 'कह नहीं सकते' : 'Cannot say'}: ${rest(o.reasons, lang)}${hi ? '।' : '.'}`;
  if (o.state === 'not') {
    if (!m) return hi ? 'इस घंटे कोई कर्तव्य नहीं मिला।' : 'No duty found at this hour.';
    if (m.value >= -1e-9)
      return hi
        ? 'इस घंटे कोई कर्तव्य नहीं मिला। ठीक सीमा पर, उससे ऊपर नहीं।'
        : 'No duty found at this hour. Exactly at the limit, not over it.';
    return hi
      ? `इस घंटे कोई कर्तव्य नहीं मिला। सीमा से ${marginWords(m, lang)} नीचे।`
      : `No duty found at this hour. ${marginWords(m, lang)} under the limit.`;
  }
  const head = `${hi ? 'लागू हो सकता था' : 'May have applied'}: ${duty[lang]}${hi ? '।' : '.'}`;
  // A condition nothing here can settle, such as whether other measures worked.
  if (!m) return o.reasons.length ? `${head} ${capital(rest(o.reasons, lang))}${hi ? '।' : '.'}` : head;
  const key = MEASURED[m.measure as keyof typeof MEASURED];
  const meter = key ? hour[key]?.from === 'meter' : false;
  const what = hi ? (meter ? 'रीडिंग' : 'अनुमान') : meter ? 'The reading' : 'The estimate';
  const size = marginWords(m, lang);
  if (o.lean === 'over')
    return hi
      ? `${head} ${what} सीमा से ${size} ऊपर है। ${settledBy(o, lang)}`
      : `${head} ${what} is ${size} over the limit. ${settledBy(o, lang)}`;
  return hi
    ? `${head} ${what} सीमा से ${size} नीचे है, पर गलती की गुंजाइश में।`
    : `${head} ${what} is ${size} under the limit, within its error.`;
}

export const clauseOf = (rule: RuleVersion, id: string): Clause | undefined =>
  rule.clauses.find((c) => c.id === id);

/** Where the employer picks one plan of several, an answer from one of them must say so. */
function planWords(rule: RuleVersion, clauseId: string, lang: Lang): string {
  const plan = clauseOf(rule, clauseId)?.option;
  if (!plan) return '';
  const n = new Set(rule.clauses.flatMap((c) => c.option ?? [])).size;
  return lang === 'hi'
    ? ` नियोक्ता को ${n} में से एक योजना चुननी थी। यह ${plan} की माँग है, जो यहाँ आँकी गई योजनाओं में सबसे कम है।`
    : ` The employer had to pick one of ${n} plans. This is what ${plan} asks, the least of those worked out here.`;
}

/** For a day before the earliest version held. An older rule may have applied, so it must not read as "no law". */
export const notReadWords = (startsOn: string, lang: Lang): string =>
  lang === 'hi'
    ? `कह नहीं सकते। हमने जो संस्करण पढ़ा वह ${dateWords(startsOn, lang)} से लागू है। उससे पहले क्या लागू था, हमने नहीं पढ़ा।`
    : `Cannot say. The version we read began on ${dateWords(startsOn, lang)}. We have not read what applied before.`;

/** The clause whose margin best explains a quiet hour: the one that came nearest to applying. */
export function nearest(hour: LawHour): LawHour['clauses'][number] | undefined {
  const same = hour.clauses.filter((c) => c.state === hour.state);
  return (
    same.filter((c) => c.margin).sort((a, b) => (b.margin?.value ?? 0) - (a.margin?.value ?? 0))[0] ?? same[0]
  );
}

export type OverHealth = 'over' | 'may' | null;

/** Whether the hour was over the health limit, or may have been because the estimate is, within its error. */
export function overHealth(health: LawResult, column: number): OverHealth {
  const h = health.hours[column];
  if (h?.state === 'applied') return 'over';
  return h?.state === 'may' && h.lean === 'over' ? 'may' : null;
}

/**
 * A law's answer for one column, as a sentence.
 * @param health how the hour stood against the health limit. A silent law must not read as an all-clear.
 */
export function lawWords(
  law: LawResult,
  rule: RuleVersion | undefined,
  column: number,
  hour: HourInput,
  health: OverHealth,
  lang: Lang,
): string {
  const hi = lang === 'hi';
  switch (law.status) {
    case 'notRead':
      return notReadWords(law.startsOn as string, lang);
    case 'noNumber':
      return hi ? 'धूप में काम के लिए कोई संख्या नहीं।' : 'No number for work in the sun.';
    case 'outOfScope':
      return `${hi ? 'यह काम इसके दायरे में नहीं' : 'Does not cover this work'}: ${law.reason?.[lang]}`;
  }
  const h = law.hours[column];
  if (!h || !rule)
    return `${hi ? 'कह नहीं सकते' : 'Cannot say'}: ${rest(['NO_WEATHER'], lang)}${hi ? '।' : '.'}`;
  if (h.state === 'not' && health) return (health === 'over' ? STILL_OVER_HEALTH : MAYBE_OVER_HEALTH)[lang];
  const shown = h.clauses.find((c) => c.clauseId === h.strongest) ?? nearest(h);
  const duty = shown && clauseOf(rule, shown.clauseId)?.duty.text;
  if (!shown || !duty) return '';
  const words = `${clauseWords(shown, duty, hour, lang)}${planWords(rule, shown.clauseId, lang)}`;
  // China's tiers exclude one another: when the top one is only possible, the tier under it is the other possibility.
  const under =
    shown.reasons.includes('PROXY') && h.clauses.find((c) => c !== shown && c.state === 'may' && c.lean);
  const lower = under && clauseOf(rule, under.clauseId)?.duty.text[lang];
  if (!lower) return words;
  return hi ? `${words} पूर्वानुमान कम रहा हो तो: ${lower}।` : `${words} If the forecast was lower: ${lower}.`;
}
