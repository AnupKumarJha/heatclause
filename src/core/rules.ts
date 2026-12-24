import cn2012 from '../../data/rules/cn-2012.json' with { type: 'json' };
import es2023 from '../../data/rules/es-2023.json' with { type: 'json' };
import in1998 from '../../data/rules/in-1998.json' with { type: 'json' };
import in2026 from '../../data/rules/in-2026.json' with { type: 'json' };
import inGa from '../../data/rules/in-ga-factories.json' with { type: 'json' };
import jp2025 from '../../data/rules/jp-2025.json' with { type: 'json' };
import jp2026 from '../../data/rules/jp-2026.json' with { type: 'json' };
import kr2025 from '../../data/rules/kr-2025.json' with { type: 'json' };
import niosh from '../../data/rules/niosh-2016.json' with { type: 'json' };
import qa2021 from '../../data/rules/qa-2021.json' with { type: 'json' };
import sg2023 from '../../data/rules/sg-2023.json' with { type: 'json' };
import sg2024 from '../../data/rules/sg-2024.json' with { type: 'json' };
import sg2026 from '../../data/rules/sg-2026.json' with { type: 'json' };
import usCa from '../../data/rules/us-ca-2015.json' with { type: 'json' };
import usOr from '../../data/rules/us-or-2022.json' with { type: 'json' };
import usWa from '../../data/rules/us-wa-2023.json' with { type: 'json' };
import type { Bi, RuleVersion } from './types.ts';

/** Changes whenever a rule file changes. It is printed on every record. */
export const RULES_VERSION = '2026-12-25.1';

// JSON imports are typed by their contents, where every string is just a string. The test suite runs validateRule
// over each file, which is what makes this cast true.
/** Every encoded version of every law, and the NIOSH health limit. */
export const RULES = [
  in1998,
  in2026,
  inGa,
  qa2021,
  cn2012,
  sg2023,
  sg2024,
  sg2026,
  kr2025,
  jp2025,
  jp2026,
  es2023,
  usCa,
  usWa,
  usOr,
  niosh,
] as unknown as RuleVersion[];

/** The occupational health limit that runs beside the laws. */
export const NIOSH = niosh as unknown as RuleVersion;

/** Heat rules we know of or have been asked about and have not encoded, with the reason. */
export const NOT_ENCODED: { place: Bi; reason: Bi }[] = [
  {
    place: { en: 'United Arab Emirates', hi: 'संयुक्त अरब अमीरात' },
    reason: {
      en: 'A midday break is widely reported. The official text could not be opened from here, on four government addresses.',
      hi: 'दोपहर के विराम की ख़बरें आम हैं। सरकारी पाठ यहाँ से नहीं खुला, चार सरकारी पतों पर कोशिश की गई।',
    },
  },
  {
    place: { en: 'Kerala, India', hi: 'केरल, भारत' },
    reason: {
      en: 'News reports disagree on the section and the dates. We have not read the order.',
      hi: 'ख़बरें धारा और तारीख़ों पर एकमत नहीं हैं। हमने आदेश नहीं पढ़ा।',
    },
  },
  {
    place: {
      en: 'Tamil Nadu and Rajasthan, India (factory rules)',
      hi: 'तमिलनाडु और राजस्थान, भारत (कारखाना नियम)',
    },
    reason: {
      en: 'Listed by the ILO or found by search. We have not read the text.',
      hi: 'ILO की सूची में या खोज में मिले। हमने पाठ नहीं पढ़ा।',
    },
  },
  {
    place: { en: 'Other Indian state construction rules', hi: 'भारत के दूसरे राज्यों के निर्माण नियम' },
    reason: { en: 'We have not read them.', hi: 'हमने इन्हें नहीं पढ़ा।' },
  },
  {
    place: {
      en: 'Saudi Arabia, Greece, Thailand, Viet Nam, Brazil, Chile, Costa Rica, Belgium, Hungary, South Africa, Mozambique',
      hi: 'सऊदी अरब, ग्रीस, थाईलैंड, वियतनाम, ब्राज़ील, चिली, कोस्टा रिका, बेल्जियम, हंगरी, दक्षिण अफ़्रीका, मोज़ाम्बिक',
    },
    reason: {
      en: "Thresholds are listed in the ILO's 2026 report. We have not read the laws themselves.",
      hi: 'ILO की 2026 की रिपोर्ट में सीमाएँ दी हैं। हमने कानून ख़ुद नहीं पढ़े।',
    },
  },
  {
    place: {
      en: 'California indoor work, Washington and Oregon farm work',
      hi: 'कैलिफ़ोर्निया में अंदर का काम, वॉशिंगटन और ओरेगन में खेती',
    },
    reason: {
      en: 'These have sections of their own, not encoded yet.',
      hi: 'इनकी अपनी धाराएँ हैं, जो अभी शामिल नहीं।',
    },
  },
  {
    place: {
      en: 'Other states of the United States, and the federal proposal',
      hi: 'संयुक्त राज्य अमेरिका के दूसरे राज्य, और संघीय प्रस्ताव',
    },
    reason: {
      en: 'Outside the first release. The open blackglobe rule set covers several of them.',
      hi: 'पहले संस्करण के बाहर। इनमें से कई blackglobe नाम के खुले नियम संग्रह में हैं।',
    },
  },
];

/** Texts change. After this many days without a fresh reading, say so beside the rule. */
export const STALE_AFTER_DAYS = 90;

/** The oldest day on which any text behind a rule was read, or null for a draft. */
export function readOn(rule: RuleVersion): string | null {
  const days = rule.clauses
    .flatMap((c) => [c, ...(c.support ?? [])])
    .flatMap((q) => q.source?.readOn ?? [])
    .sort();
  return days[0] ?? null;
}
