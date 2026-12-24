import type { ComponentChildren } from 'preact';
import type { Bi } from '../core/index.ts';
import { mount, REPO, useLang, useText } from './parts/shell.tsx';

interface Part {
  title: Bi;
  body: Bi[];
  links?: { href: string; label: Bi }[];
}

const PARTS: Part[] = [
  {
    title: { en: 'What it must not be used for', hi: 'इसे किस काम में नहीं लेना है' },
    body: [
      {
        en: 'Not for deciding whether people can work now. It looks back at days that have passed and says what a text asked for.',
        hi: 'यह तय करने के लिए नहीं कि लोग अभी काम कर सकते हैं या नहीं। यह बीते दिनों को देखता है और बताता है कि पाठ क्या माँगता था।',
      },
      {
        en: 'Not as proof that an employer kept or broke a law. Most hours here rest on an estimate, no lawyer has reviewed the rules, and exceptions depend on facts this page does not know.',
        hi: 'इस सबूत के तौर पर नहीं कि किसी नियोक्ता ने कानून माना या तोड़ा। यहाँ के ज़्यादातर घंटे अनुमान पर टिके हैं, नियम किसी वकील ने नहीं जाँचे, और अपवाद ऐसी बातों पर निर्भर हैं जो यह पन्ना नहीं जानता।',
      },
      {
        en: 'A silent law says nothing about health. That is why the health limit stands above the laws in every hour.',
        hi: 'चुप कानून सेहत के बारे में कुछ नहीं कहता। इसीलिए हर घंटे में स्वास्थ्य सीमा कानूनों के ऊपर रहती है।',
      },
    ],
    links: [
      { href: `${REPO}/blob/main/docs/LIMITS.md`, label: { en: 'All known limits', hi: 'सारी ज्ञात सीमाएँ' } },
      {
        href: 'https://112.gov.in',
        label: { en: 'Emergency help in India: 112', hi: 'भारत में आपात मदद: 112' },
      },
    ],
  },
  {
    title: { en: 'The laws', hi: 'कानून' },
    body: [
      {
        en: 'Each rule is quoted from the government’s own page or gazette, except India’s 1998 rules, which we read at Indian Kanoon. Every quote carries its article, its address, the day we read it and a hash of the file.',
        hi: 'हर नियम सरकार के अपने पन्ने या राजपत्र से उद्धृत है, सिवाय भारत के 1998 के नियमों के, जो हमने Indian Kanoon पर पढ़े। हर उद्धरण के साथ अनुच्छेद, पता, पढ़ने का दिन और फ़ाइल का हैश है।',
      },
    ],
    links: [{ href: './rules', label: { en: 'Read the rules', hi: 'नियम पढ़ें' } }],
  },
  {
    title: { en: 'The weather', hi: 'मौसम' },
    body: [
      {
        en: 'Hourly weather comes from Open-Meteo’s archive of ECMWF model data, licensed CC BY 4.0. One hot season for each of 13 cities is part of this site. For any other place or day the page asks archive-api.open-meteo.com, and only when you press the button that says so.',
        hi: 'हर घंटे का मौसम Open-Meteo के संग्रह से है, जो ECMWF मॉडल के आँकड़े हैं, लाइसेंस CC BY 4.0. 13 शहरों का एक-एक गर्म मौसम इसी साइट में है। किसी और जगह या दिन के लिए पन्ना archive-api.open-meteo.com से पूछता है, और तभी जब आप वह बटन दबाएँ।',
      },
      {
        en: 'It describes a square of about 9 km, not a building site. Concrete, walls, machines and still air can make a site hotter.',
        hi: 'यह लगभग 9 किमी के चौकोर का हाल बताता है, किसी निर्माण स्थल का नहीं। कंक्रीट, दीवारें, मशीनें और रुकी हवा जगह को और गर्म कर सकती हैं।',
      },
    ],
    links: [{ href: 'https://open-meteo.com/', label: { en: 'Open-Meteo.com', hi: 'Open-Meteo.com' } }],
  },
  {
    title: { en: 'From weather to WBGT', hi: 'मौसम से WBGT तक' },
    body: [
      {
        en: 'WBGT is worked out with the method of Liljegren and others (2008), then given the range of error we found against 34,541 measured hours in Japan and Singapore. Above 28 °C an estimate was too often over a limit that the meter was under, so from there on the page says “may have applied” and only a meter reading can say “applied”.',
        hi: 'WBGT, Liljegren और साथियों (2008) के तरीके से निकाला जाता है, फिर उसे ग़लती की वह सीमा दी जाती है जो हमें जापान और सिंगापुर के 34,541 नापे गए घंटों से मिली। 28 °C से ऊपर अनुमान कई बार सीमा से ऊपर था जबकि मीटर नीचे, इसलिए वहाँ से पन्ना “लागू हो सकता था” कहता है, और “लागू था” केवल मीटर की रीडिंग कह सकती है।',
      },
    ],
    links: [
      {
        href: `${REPO}/blob/main/docs/VALIDATION.md`,
        label: { en: 'The study, with the misses', hi: 'पूरी जाँच, ग़लतियों समेत' },
      },
      {
        href: 'https://doi.org/10.1080/15459620802310770',
        label: { en: 'Liljegren and others, 2008', hi: 'Liljegren और साथी, 2008' },
      },
      {
        href: 'https://www.cdc.gov/niosh/docs/2016-106/',
        label: { en: 'The health limit: NIOSH 2016-106', hi: 'स्वास्थ्य सीमा: NIOSH 2016-106' },
      },
    ],
  },
  {
    title: { en: 'What stays with you', hi: 'क्या आपके पास रहता है' },
    body: [
      {
        en: 'Meter readings stay in the browser tab. Weather you looked up and your choice of language stay on the device. There are no accounts, no cookies and no counting of visitors. No name of a worker or an employer is ever asked for.',
        hi: 'मीटर की रीडिंग ब्राउज़र के टैब में रहती है। लाया हुआ मौसम और चुनी हुई भाषा इसी उपकरण पर रहते हैं। न खाते हैं, न कुकी, न आने वालों की गिनती। किसी कामगार या नियोक्ता का नाम कभी नहीं पूछा जाता।',
      },
    ],
  },
  {
    title: { en: 'Who made it, and what nobody has checked', hi: 'किसने बनाया, और क्या किसी ने नहीं जाँचा' },
    body: [
      {
        en: 'The code and both readings of the laws were written by Claude, an AI model made by Anthropic, under the direction of Anup Kumar Jha in December 2026. No lawyer, occupational physician or native reader of the original languages has reviewed it. The Hindi is machine-drafted too.',
        hi: 'कोड और कानूनों के दोनों पाठ Anthropic के AI मॉडल Claude ने दिसंबर 2026 में अनूप कुमार झा के निर्देशन में लिखे। किसी वकील, श्रम चिकित्सक या मूल भाषाओं के मातृभाषी पाठक ने इसकी जाँच नहीं की है। हिंदी भी मशीन से लिखी गई है।',
      },
      {
        en: 'The code is free to use under Apache-2.0, and the rule files and texts under CC BY 4.0. The typefaces are Anek Devanagari and the Noto serif family, under the SIL Open Font License.',
        hi: 'कोड Apache-2.0 के तहत मुफ़्त है, नियम फ़ाइलें और पाठ CC BY 4.0 के तहत। अक्षर Anek Devanagari और Noto serif परिवार के हैं, SIL Open Font License के तहत।',
      },
    ],
    links: [
      { href: `${REPO}/blob/main/docs/PROVENANCE.md`, label: { en: 'How it was made', hi: 'यह कैसे बना' } },
      { href: REPO, label: { en: 'Code and rule files on GitHub', hi: 'GitHub पर कोड और नियम फ़ाइलें' } },
    ],
  },
];

function Sources(): ComponentChildren {
  const t = useText();
  const lang = useLang();
  return (
    <main class="text">
      <h1>
        {t({ en: 'Where this comes from, and where it stops', hi: 'यह कहाँ से आता है, और कहाँ रुक जाता है' })}
      </h1>
      {PARTS.map((p) => (
        <section key={p.title.en}>
          <h2>{t(p.title)}</h2>
          {p.body.map((b) => (
            <p key={b.en}>{b[lang]}</p>
          ))}
          {p.links && (
            <ul>
              {p.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{l.label[lang]}</a>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </main>
  );
}

mount('sources', <Sources />);
