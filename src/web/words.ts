import type { Bi, Setting } from '../core/index.ts';

/** Everything the interface says, in both languages. The Hindi is machine-drafted and awaits a native reviewer. */
export const S = {
  tagline: {
    en: 'Same heat, different law',
    hi: 'गर्मी वही, कानून अलग',
  },
  otherLanguage: { en: 'हिन्दी', hi: 'English' },
  main: { en: 'The day', hi: 'दिन' },
  rules: { en: 'Rules', hi: 'नियम' },
  proof: { en: 'Proof', hi: 'जाँच' },
  sources: { en: 'Sources', hi: 'स्रोत' },
  skip: { en: 'Skip to the answer', hi: 'सीधे उत्तर पर जाएँ' },
  pages: { en: 'Pages', hi: 'पन्ने' },

  change: { en: 'Change', hi: 'बदलें' },
  previousHour: { en: 'Previous hour', hi: 'पिछला घंटा' },
  nextHour: { en: 'Next hour', hi: 'अगला घंटा' },
  hour: { en: 'Hour of the day', hi: 'दिन का घंटा' },
  reading: { en: 'Reading the rules', hi: 'नियम पढ़े जा रहे हैं' },

  noneApplied: {
    en: 'None of these laws clearly applied at this hour.',
    hi: 'इस घंटे इनमें से कोई कानून साफ़ तौर पर लागू नहीं था।',
  },
  mayStop: { en: 'work may have had to stop', hi: 'काम रोकना पड़ सकता था' },
  justUnder: {
    en: 'may have applied, though the estimate is just under',
    hi: 'लागू हो सकता था, हालाँकि अनुमान सीमा से थोड़ा नीचे है',
  },
  noNumberHere: { en: 'No number for this work.', hi: 'इस काम के लिए कोई संख्या नहीं।' },
  noDuty: { en: 'no duty found at this hour', hi: 'इस घंटे कोई कर्तव्य नहीं मिला' },
  mayApply: { en: 'may have applied: {duty}', hi: 'लागू हो सकता था: {duty}' },
  ifHere: { en: 'If these laws applied here:', hi: 'अगर ये कानून यहाँ लागू होते:' },
  ifPlan: { en: '{duty}, if the employer chose {plan}', hi: '{duty}, अगर नियोक्ता ने {plan} चुनी हो' },
  noHome: {
    en: 'No heat rule for this place is encoded here.',
    hi: 'इस जगह का कोई गर्मी नियम यहाँ शामिल नहीं है।',
  },
  wbgtLine: {
    en: 'WBGT {v}, probably {lo} to {hi}. WBGT is one number for heat, humidity, sun and wind.',
    hi: 'WBGT {v}, शायद {lo} से {hi}। WBGT गर्मी, नमी, धूप और हवा का एक साझा अंक है।',
  },
  wbgtHigh: {
    en: 'WBGT {v}, though a meter could have read anything from {lo} to {hi}. WBGT is one number for heat, humidity, sun and wind.',
    hi: 'WBGT {v}, पर मीटर {lo} से {hi} के बीच कुछ भी दिखा सकता था। WBGT गर्मी, नमी, धूप और हवा का एक साझा अंक है।',
  },
  wbgtMeter: {
    en: 'WBGT {v}, read on a meter. WBGT is one number for heat, humidity, sun and wind.',
    hi: 'WBGT {v}, मीटर से पढ़ा गया। WBGT गर्मी, नमी, धूप और हवा का एक साझा अंक है।',
  },
  someMeter: {
    en: 'This hour uses your meter reading. The other hours are estimated from weather data.',
    hi: 'इस घंटे में आपकी मीटर रीडिंग ली गई है। बाकी घंटे मौसम के आँकड़ों से अनुमान हैं।',
  },
  meterMostly: {
    en: 'Of {b} estimates of {limit} °C or more tried against meters in Japan and Singapore, the meter reached {limit} °C too in {a}.',
    hi: 'जापान और सिंगापुर में {limit} °C या ज़्यादा के {b} अनुमान मीटर से मिलाए गए। {a} में मीटर भी {limit} °C तक पहुँचा।',
  },
  meterRarely: {
    en: 'An estimate this high usually reads too hot. Of {b} estimates of {limit} °C or more tried against meters in Japan and Singapore, the meter reached {limit} °C in only {a}, and half were at least {gap} °C too hot.',
    hi: 'इतना ऊँचा अनुमान अक्सर असल से ज़्यादा होता है। जापान और सिंगापुर में {limit} °C या ज़्यादा के {b} अनुमान मीटर से मिलाए गए: मीटर सिर्फ़ {a} में {limit} °C तक पहुँचा, और आधे अनुमान कम से कम {gap} °C ज़्यादा थे।',
  },
  noWeather: { en: 'No weather for this hour.', hi: 'इस घंटे का मौसम का आँकड़ा नहीं है।' },

  enterMeter: { en: 'Enter a meter reading', hi: 'मीटर की रीडिंग डालें' },
  printRecord: { en: 'Print one-page record', hi: 'एक पन्ने का रिकॉर्ड छापें' },
  downloadDay: { en: 'Download this day (JSON)', hi: 'यह दिन डाउनलोड करें (JSON)' },
  asIf: { en: 'As if each law applied in {place}', hi: 'मानो हर कानून {place} में लागू होता' },
  asIfHere: { en: 'As if each law applied here', hi: 'मानो हर कानून यहाँ लागू होता' },
  lawInForce: { en: 'Law in force', hi: 'कानून' },
  onThatDay: { en: 'on that day', hi: 'उस दिन का' },
  today: { en: 'today', hi: 'आज का' },
  healthRow: { en: 'Health limit', hi: 'स्वास्थ्य सीमा' },
  healthNote: { en: 'NIOSH, not a law', hi: 'NIOSH, कानून नहीं' },
  healthOver: {
    en: 'Over the health limit. WBGT {v} against {limit}.',
    hi: 'स्वास्थ्य सीमा से ऊपर। WBGT {v}, सीमा {limit}।',
  },
  healthMay: {
    en: 'May have been over the health limit. WBGT {v} against {limit}.',
    hi: 'स्वास्थ्य सीमा से ऊपर हो सकता था। WBGT {v}, सीमा {limit}।',
  },
  healthNot: {
    en: 'WBGT {v} against {limit}: under the limit for this work. People can still fall ill.',
    hi: 'WBGT {v}, सीमा {limit}: इस काम की सीमा से नीचे। लोग फिर भी बीमार पड़ सकते हैं।',
  },
  healthUnknown: {
    en: 'Cannot say without a WBGT for this hour.',
    hi: 'इस घंटे के WBGT के बिना कह नहीं सकते।',
  },
  itSays: { en: 'It says: {duty}.', hi: 'इसमें लिखा है: {duty}।' },
  recommended: { en: 'Recommended, not required: {duty}.', hi: 'सलाह है, ज़रूरी नहीं: {duty}।' },
  stale: {
    en: 'Read {n} days ago. The text may have changed. Check the source.',
    hi: '{n} दिन पहले पढ़ा गया। पाठ बदल गया हो सकता है। स्रोत देखें।',
  },
  key: { en: 'How to read the rows', hi: 'पंक्तियाँ कैसे पढ़ें' },
  keyDepth: {
    en: 'A law that applied casts shade down from its line. The deeper the shade, the more it changed the work: stopping it, then rest, then procedures, then shade and water. A silent law is a bare line in full sun.',
    hi: 'जो कानून लागू था, उसकी रेखा से छाया नीचे लटकती है। छाया जितनी गहरी, काम में उतना बड़ा बदलाव: काम रोकना, फिर आराम, फिर प्रक्रियाएँ, फिर छाया और पानी। चुप कानून तेज़ धूप में एक नंगी रेखा है।',
  },
  keyApplied: { en: 'Applied', hi: 'लागू था' },
  keyOver: {
    en: 'May have applied, the estimate is over the limit or a condition cannot be checked',
    hi: 'लागू हो सकता था, अनुमान सीमा से ऊपर है या कोई शर्त जाँची नहीं जा सकती',
  },
  keyUnder: {
    en: 'May have applied, estimate just under',
    hi: 'लागू हो सकता था, अनुमान सीमा से थोड़ा नीचे',
  },
  keyUnknown: {
    en: 'Cannot say, for want of a reading or of the law of that day',
    hi: 'कह नहीं सकते, क्योंकि रीडिंग या उस दिन का कानून हमारे पास नहीं है',
  },
  keyNot: { en: 'No duty found', hi: 'कोई कर्तव्य नहीं मिला' },
  keyNotCovered: { en: 'Not for this kind of work', hi: 'इस तरह के काम के लिए नहीं' },
  ill: {
    en: 'Someone ill from heat now? Move them to shade, cool them with water, call emergency services.',
    hi: 'कोई अभी गर्मी से बीमार है? उसे छाया में ले जाएँ, पानी से ठंडा करें, आपात सेवा को बुलाएँ।',
  },
  illIndia: { en: 'In India: 112.', hi: 'भारत में: 112.' },
  weatherBy: { en: 'Weather data by Open-Meteo.com (ECMWF)', hi: 'मौसम के आँकड़े: Open-Meteo.com (ECMWF)' },
  sunUp: { en: 'The sun is {el}° up at {time}.', hi: '{time} पर सूरज {el}° ऊपर है।' },
  sunDown: { en: 'The sun is down at {time}.', hi: '{time} पर सूरज डूबा हुआ है।' },
  sunUpMid: {
    en: 'Drawn for {time}, the middle of the hour, with the sun {el}° up.',
    hi: 'चित्र {time} का है, यानी घंटे के बीच का। सूरज {el}° ऊपर है।',
  },
  sunDownMid: {
    en: 'Drawn for {time}, the middle of the hour. The sun is down.',
    hi: 'चित्र {time} का है, यानी घंटे के बीच का। सूरज डूबा हुआ है।',
  },
  shadowLong: {
    en: 'A person 1.6 m tall casts a shadow {m} long.',
    hi: '1.6 मीटर लंबे व्यक्ति की छाया {m} लंबी है।',
  },
  noModel: {
    en: 'This browser cannot run the heat model. Laws that use air temperature still work.',
    hi: 'यह ब्राउज़र गर्मी का मॉडल नहीं चला सकता। हवा के तापमान वाले कानून फिर भी चलते हैं।',
  },
  needWeather: {
    en: 'The weather for this place and day is not on this device yet.',
    hi: 'इस जगह और दिन का मौसम अभी इस फ़ोन पर नहीं है।',
  },
  loadFailed: {
    en: 'The weather file did not load. Check the connection and try again.',
    hi: 'मौसम की फ़ाइल नहीं खुली। कनेक्शन देखें और फिर कोशिश करें।',
  },
  tryAgain: { en: 'Try again', hi: 'फिर कोशिश करें' },

  close: { en: 'Close', hi: 'बंद करें' },
  howClose: { en: 'How close', hi: 'कितना पास' },
  limit: { en: 'Limit: {limit}.', hi: 'सीमा: {limit}।' },
  estimateIs: { en: 'Estimate {v}, probably {lo} to {hi}.', hi: 'अनुमान {v}, शायद {lo} से {hi}।' },
  estimateHigh: {
    en: 'Estimate {v}, though a meter could have read anything from {lo} to {hi}.',
    hi: 'अनुमान {v}, पर मीटर {lo} से {hi} के बीच कुछ भी दिखा सकता था।',
  },
  readingIs: { en: 'Reading {v}.', hi: 'रीडिंग {v}।' },
  readingWithin: { en: 'Reading {v}, within {lo} to {hi}.', hi: 'रीडिंग {v}, {lo} से {hi} के बीच।' },
  pickOne: {
    en: 'The employer had to pick one of these plans',
    hi: 'नियोक्ता को इनमें से एक योजना चुननी थी',
  },
  pickOneNote: {
    en: 'We do not know which plan was chosen, so none of them is certain. For each we show what it asked at this hour.',
    hi: 'हमें नहीं पता कि कौन-सी योजना चुनी गई, इसलिए कोई भी पक्की नहीं है। हर एक के नीचे लिखा है कि उसने इस घंटे क्या माँगा।',
  },
  planAsked: { en: 'If this plan was chosen: {duty}.', hi: 'अगर यह योजना चुनी गई हो: {duty}।' },
  planMay: {
    en: 'If this plan was chosen, it may have asked for {duty}.',
    hi: 'अगर यह योजना चुनी गई हो, तो इसकी माँग यह हो सकती थी: {duty}।',
  },
  planNothing: {
    en: 'This plan asked for nothing at this hour.',
    hi: 'इस योजना ने इस घंटे कुछ नहीं माँगा।',
  },
  planUnknown: { en: 'Cannot say what this plan asked.', hi: 'इस योजना ने क्या माँगा, कह नहीं सकते।' },
  planNotWorked: {
    en: 'Not worked out here. The notes below say why.',
    hi: 'यहाँ नहीं आँकी गई। वजह नीचे टिप्पणियों में है।',
  },
  planText: { en: 'All rows of {plan}, as written', hi: '{plan} की सारी पंक्तियाँ, जैसी लिखी हैं' },
  noTest: {
    en: 'The text gives no number to compare an hour with, so it is quoted and not evaluated.',
    hi: 'पाठ में ऐसी कोई संख्या नहीं जिससे किसी घंटे की तुलना हो, इसलिए इसे उद्धृत किया गया है, जाँचा नहीं गया।',
  },
  translation: {
    en: 'Machine-drafted translation. The original governs.',
    hi: 'मशीन से किया अनुवाद। मूल पाठ ही मान्य है।',
  },
  usedHere: { en: 'What we used for this hour', hi: 'इस घंटे के लिए हमने क्या लिया' },
  lawMeasures: { en: 'What the law measures', hi: 'कानून क्या नापता है' },
  exceptions: { en: 'Exceptions', hi: 'अपवाद' },
  alsoRead: { en: 'Also read', hi: 'यह भी पढ़ा' },
  whoCovered: { en: 'Who it covers', hi: 'किस पर लागू' },
  inForce: { en: 'In force', hi: 'लागू अवधि' },
  inForceFrom: { en: 'from {a}', hi: '{a} से' },
  inForceTo: { en: '{a} to {b}', hi: '{a} से {b} तक' },
  dateUnknown: {
    en: 'We do not know from which date, or whether the text we read is current.',
    hi: 'हमें नहीं पता कि यह कब से लागू है, या हमारा पढ़ा पाठ आज का है या नहीं।',
  },
  otherVersions: { en: 'Other versions we hold', hi: 'दूसरे संस्करण जो हमारे पास हैं' },
  source: { en: 'Source', hi: 'स्रोत' },
  openSource: { en: 'Open the text we read', hi: 'जो पाठ हमने पढ़ा उसे खोलें' },
  readOnHash: { en: 'Read on {date}. File hash {hash}.', hi: '{date} को पढ़ा। फ़ाइल का हैश {hash}।' },
  notes: { en: 'Notes', hi: 'टिप्पणियाँ (अंग्रेज़ी में)' },
  noDate: { en: 'date not known', hi: 'तारीख़ मालूम नहीं' },

  air: { en: 'Air', hi: 'हवा' },
  humidity: { en: 'Humidity', hi: 'नमी' },
  wind: { en: 'Wind', hi: 'हवा की गति' },
  sunlight: { en: 'Sunlight', hi: 'धूप' },
  heatIndex: { en: 'Heat index', hi: 'हीट इंडेक्स' },
  apparent: { en: 'Korean apparent temperature', hi: 'कोरियाई अनुभूत तापमान' },
  wetBulb: { en: 'Wet bulb', hi: 'वेट बल्ब' },
  globe: { en: 'Globe', hi: 'ग्लोब' },
  dayMax: { en: 'Highest air temperature of the day', hi: 'दिन का सबसे ऊँचा तापमान' },
  fromMeter: { en: 'meter', hi: 'मीटर' },
  fromEstimate: { en: 'estimate', hi: 'अनुमान' },
  fromTyped: { en: 'typed', hi: 'आपने लिखा' },
  fromWeather: { en: 'weather data', hi: 'मौसम के आँकड़े' },

  placeTitle: { en: 'Place, day and work', hi: 'जगह, दिन और काम' },
  place: { en: 'Place', hi: 'जगह' },
  elsewhere: { en: 'Another place (latitude, longitude)', hi: 'कोई और जगह (अक्षांश, देशांतर)' },
  latitude: { en: 'Latitude, -66 to 66', hi: 'अक्षांश, -66 से 66' },
  longitude: { en: 'Longitude, -180 to 180', hi: 'देशांतर, -180 से 180' },
  homeLaw: { en: 'Law to list first', hi: 'सबसे पहले किसका कानून दिखे' },
  noneOfThese: { en: 'None of these', hi: 'इनमें से कोई नहीं' },
  day: { en: 'Day', hi: 'दिन' },
  held: { en: 'Held on this site: {a} to {b}.', hi: 'इस साइट पर मौजूद: {a} से {b}।' },
  hottest: { en: 'Go to the hottest day held', hi: 'सबसे गर्म दिन पर जाएँ' },
  getWeather: { en: 'Get this day from Open-Meteo', hi: 'Open-Meteo से इस दिन का मौसम लाएँ' },
  getting: { en: 'Asking Open-Meteo', hi: 'Open-Meteo से पूछा जा रहा है' },
  sends: {
    en: 'This sends the place, rounded to about 1 km, and the dates to archive-api.open-meteo.com. Nothing else leaves your phone.',
    hi: 'इससे जगह (लगभग 1 किमी तक गोल की हुई) और तारीख़ archive-api.open-meteo.com को जाती है। फ़ोन से और कुछ बाहर नहीं जाता।',
  },
  getMonth: { en: 'Get all of {month}', hi: '{month} का पूरा महीना लाएँ' },
  getSpan: { en: 'Get {a} to {b}', hi: '{a} से {b} तक का मौसम लाएँ' },
  oneDay: {
    en: 'One day cannot say how often. Get more weather from Open-Meteo to count a month or a season.',
    hi: 'एक दिन से यह पता नहीं चलता कि कितनी बार। महीना या पूरा मौसम गिनने के लिए Open-Meteo से और आँकड़े लाएँ।',
  },
  offline: {
    en: 'You are offline. The 13 cities still work.',
    hi: 'आप ऑफ़लाइन हैं। 13 शहर फिर भी चलते हैं।',
  },
  notNumber: { en: 'Type a number, such as 25.61.', hi: 'कोई संख्या लिखें, जैसे 25.61.' },
  work: { en: 'How hard the work is', hi: 'काम कितना भारी है' },
  where: { en: 'Where', hi: 'कहाँ' },
  sector: { en: 'Kind of work', hi: 'किस तरह का काम' },
  used: { en: 'Workers are', hi: 'कामगार' },
  warning: { en: 'Official heat warning that day (Spain)', hi: 'उस दिन की सरकारी गर्मी चेतावनी (स्पेन)' },
  warnUnset: { en: 'not known', hi: 'मालूम नहीं' },
  forecast: {
    en: 'High officially forecast for the day, °C (China)',
    hi: 'दिन का सरकारी पूर्वानुमान, अधिकतम °C (चीन)',
  },
  done: { en: 'Show the day', hi: 'दिन दिखाएँ' },

  meterTitle: { en: 'Meter reading for {time}', hi: '{time} की मीटर रीडिंग' },
  meterIntro: {
    en: 'A reading taken where people work outranks the estimate. It stays in this tab and is gone when you close it.',
    hi: 'जहाँ लोग काम करते हैं वहाँ ली गई रीडिंग अनुमान से ऊपर मानी जाती है। यह इसी टैब में रहती है और बंद करने पर मिट जाती है।',
  },
  unit: { en: 'Unit on the display', hi: 'मीटर की इकाई' },
  wbgtField: { en: 'WBGT', hi: 'WBGT' },
  orParts: {
    en: 'No WBGT on the display? Enter the parts',
    hi: 'मीटर पर WBGT नहीं है? अलग-अलग हिस्से डालें',
  },
  wetField: { en: 'Wet bulb (natural)', hi: 'वेट बल्ब (प्राकृतिक)' },
  globeField: { en: 'Globe', hi: 'ग्लोब' },
  airField: { en: 'Air (dry bulb)', hi: 'हवा (ड्राई बल्ब)' },
  rhField: { en: 'Humidity, %', hi: 'नमी, %' },
  accuracyField: { en: 'Accuracy of the meter, ± (if known)', hi: 'मीटर की सटीकता, ± (अगर पता हो)' },
  useReading: { en: 'Use this reading', hi: 'यह रीडिंग लें' },
  removeReadings: { en: 'Remove all my readings', hi: 'मेरी सारी रीडिंग हटाएँ' },
  meterEmpty: {
    en: 'Enter the WBGT, or the air temperature, or the wet bulb and globe.',
    hi: 'WBGT डालें, या हवा का तापमान, या वेट बल्ब और ग्लोब।',
  },
  outOf: {
    en: '{name} must be from {a} to {b}. You typed {v}.',
    hi: '{name} {a} से {b} के बीच हो। आपने {v} लिखा।',
  },
  notANumber: { en: '{name}: "{v}" is not a number.', hi: '{name}: "{v}" कोई संख्या नहीं है।' },
  fileTitle: { en: 'Or a whole file', hi: 'या पूरी फ़ाइल' },
  fileIntro: {
    en: 'A CSV with a time column and any of wbgt_c, air_c, rh, globe_c, wet_bulb_c. Fahrenheit columns end in _f. No names are needed.',
    hi: 'CSV जिसमें time कॉलम हो और इनमें से कोई: wbgt_c, air_c, rh, globe_c, wet_bulb_c. फ़ारेनहाइट कॉलम _f से ख़त्म होते हैं। नामों की ज़रूरत नहीं।',
  },
  chooseFile: { en: 'Choose a CSV file', hi: 'CSV फ़ाइल चुनें' },
  orPaste: { en: 'Or paste the rows here', hi: 'या पंक्तियाँ यहाँ चिपकाएँ' },
  row: { en: 'Row {n}: ', hi: 'पंक्ति {n}: ' },
  time: { en: 'Time', hi: 'समय' },
  moreRows: { en: 'and {n} more', hi: 'और {n} पंक्तियाँ' },
  useMany: { en: 'Use {n} readings', hi: '{n} रीडिंग लें' },
  useOne: { en: 'Use 1 reading', hi: '1 रीडिंग लें' },
  farOne: {
    en: 'The weather data puts WBGT between {lo} and {hi} at this hour, and this reading is {v}. Check the figure and the unit.',
    hi: 'मौसम के आँकड़ों से इस घंटे का WBGT {lo} से {hi} के बीच है, और यह रीडिंग {v} है। अंक और इकाई जाँच लें।',
  },
  farAnyway: { en: 'The reading is right, use it', hi: 'रीडिंग सही है, इसे लें' },
  farMany: {
    en: '{n} of these WBGT readings are far outside what the weather data gives for their hour, the first at {time}. Check the column and the unit before you use them.',
    hi: 'इनमें से {n} WBGT रीडिंग अपने घंटे के मौसम के आँकड़ों से बहुत दूर हैं, पहली {time} की। लेने से पहले कॉलम और इकाई जाँच लें।',
  },
  otherDays: {
    en: 'None of these readings are from {date}. Using them opens {first}.',
    hi: 'इनमें से कोई रीडिंग {date} की नहीं है। इन्हें लेने पर {first} खुलेगा।',
  },

  writeLine: { en: 'Write the missing line', hi: 'खाली पंक्ति भरें' },
  yourDraft: { en: 'Your draft. Not a law.', hi: 'आपका मसौदा। यह कानून नहीं है।' },
  draftTitle: { en: 'The missing line', hi: 'खाली पंक्ति' },
  draftIntro: {
    en: 'India’s central rules give no number for work in the sun. Write one, and see which hours it would have reached.',
    hi: 'भारत के केंद्रीय नियमों में धूप में काम के लिए कोई संख्या नहीं है। एक लिखें, और देखें कि वह किन घंटों तक पहुँचती।',
  },
  measure: { en: 'What is measured', hi: 'क्या नापा जाए' },
  reaches: { en: 'reaches', hi: 'तक पहुँचे' },
  above: { en: 'goes above', hi: 'से ऊपर जाए' },
  comparison: { en: 'Reaches or goes above', hi: 'पहुँचे या ऊपर जाए' },
  limitField: { en: 'Limit', hi: 'सीमा' },
  unitField: { en: 'Unit', hi: 'इकाई' },
  fromHour: { en: 'From', hi: 'कब से' },
  toHour: { en: 'To', hi: 'कब तक' },
  firstDay: { en: 'First day', hi: 'पहला दिन' },
  lastDay: { en: 'Last day', hi: 'आख़िरी दिन' },
  duty: { en: 'The employer shall', hi: 'नियोक्ता क्या करेगा' },
  dutyRest: { en: 'give rest', hi: 'आराम देगा' },
  dutyStop: { en: 'stop the work', hi: 'काम रोकेगा' },
  dutyShade: { en: 'provide shade close by', hi: 'पास में छाया देगा' },
  dutyWater: { en: 'provide cool water, free', hi: 'ठंडा पानी बिना पैसे देगा' },
  minutes: { en: 'Minutes of rest', hi: 'आराम के मिनट' },
  every: { en: 'Every', hi: 'हर' },
  everyHour: { en: 'hour', hi: 'घंटे' },
  every2: { en: '2 hours', hi: '2 घंटे' },
  often: {
    en: 'How often it would have reached {place}, {a} to {b}',
    hi: '{place} में यह कितनी बार पहुँचती, {a} से {b}',
  },
  oftenDay: {
    en: 'Hours it would have reached in {place} on {a}',
    hi: '{place} में {a} को यह कितने घंटों तक पहुँचती',
  },
  hoursCount: {
    en: '{h} hours on {d} days had weather to test.',
    hi: '{d} दिनों के {h} घंटों का मौसम जाँचा गया।',
  },
  hoursOne: { en: '{h} hours had weather to test.', hi: '{h} घंटों का मौसम जाँचा गया।' },
  colLine: { en: 'Line', hi: 'पंक्ति' },
  colApplied: { en: 'Applied, hours', hi: 'लागू, घंटे' },
  colOver: { en: 'May have, hours', hi: 'शायद लागू, घंटे' },
  colDays: { en: 'Days with either', hi: 'दोनों में से कोई, दिन' },
  colNote: {
    en: '“May have” counts hours when the estimate was over the limit but only a meter could settle it. At 32 °C WBGT a meter agreed in only {a} of {b} such hours. Each encoded line is counted as if it applied here, on today’s text.',
    hi: '“शायद लागू” वे घंटे हैं जब अनुमान सीमा से ऊपर था पर पक्का मीटर से ही होता। 32 °C WBGT पर मीटर ऐसे {b} में से केवल {a} घंटों में सहमत था। हर कानूनी पंक्ति आज के पाठ से गिनी गई है, मानो वह यहाँ लागू होती।',
  },
  yourLine: { en: 'Your line', hi: 'आपकी पंक्ति' },
  counting: { en: 'Counting the season', hi: 'पूरा मौसम गिना जा रहा है' },
  downloadDraft: { en: 'Download as a rule file', hi: 'नियम फ़ाइल के रूप में डाउनलोड करें' },
  copyLink: { en: 'Copy a link to this draft', hi: 'इस मसौदे का लिंक कॉपी करें' },
  copied: { en: 'Link copied', hi: 'लिंक कॉपी हो गया' },
  copyFailed: {
    en: 'Copying was refused. The address bar holds the same link.',
    hi: 'कॉपी नहीं हो सका। यही लिंक ऊपर पते में है।',
  },
  removeDraft: { en: 'Remove my line', hi: 'मेरी पंक्ति हटाएँ' },
  editDraft: { en: 'Change my line', hi: 'मेरी पंक्ति बदलें' },
} satisfies Record<string, Bi>;

export const WORK_WORDS: Record<Setting['work'], Bi> = {
  light: { en: 'Light', hi: 'हल्का' },
  moderate: { en: 'Moderate', hi: 'मध्यम' },
  heavy: { en: 'Heavy', hi: 'भारी' },
  'very-heavy': { en: 'Very heavy', hi: 'बहुत भारी' },
};
export const WHERE_WORDS: Record<Setting['where'], Bi> = {
  'outdoor-sun': { en: 'in the sun', hi: 'धूप में' },
  indoor: { en: 'indoors', hi: 'अंदर' },
};
export const SECTOR_WORDS: Record<Setting['sector'], Bi> = {
  construction: { en: 'building work', hi: 'निर्माण का काम' },
  agriculture: { en: 'farm work', hi: 'खेती का काम' },
  other: { en: 'other work', hi: 'दूसरा काम' },
};
export const USED_WORDS: Record<'yes' | 'no', Bi> = {
  yes: { en: 'used to the heat', hi: 'गर्मी के आदी' },
  no: { en: 'new to the heat', hi: 'गर्मी के लिए नए' },
};
export const WARNING_WORDS = {
  none: { en: 'none', hi: 'कोई नहीं' },
  yellow: { en: 'yellow', hi: 'पीली' },
  orange: { en: 'orange', hi: 'नारंगी' },
  red: { en: 'red', hi: 'लाल' },
} satisfies Record<string, Bi>;

/**
 * The rule files write a plain apostrophe. On the page it is a proper one, except inside a quoted text, and a number
 * keeps its unit on the same line.
 */
export const tidy = (text: string): string =>
  text.replaceAll("'", '’').replace(/(\d) (?=[°%±])/g, '$1\u00a0');

/** A duty's short text begins in lower case, to follow "Applied:". On its own it is a sentence. */
export const sentence = (text: string): string => tidy(text.replace(/^./, (c) => c.toUpperCase()));

/**
 * How often a meter met a WBGT limit in hours when the estimate was over it but could not say "applied".
 * `gap` is how much hotter than the meter the middle one was. From data/study.json, which a test compares.
 */
export const METER_AGREED: Record<number, { met: number; of: number; gap: number }> = {
  28: { met: 8369, of: 11346, gap: 1.1 },
  29: { met: 6637, of: 9878, gap: 1.2 },
  30: { met: 3933, of: 7303, gap: 1.4 },
  31: { met: 1523, of: 4464, gap: 1.7 },
  32: { met: 246, of: 2048, gap: 2.5 },
};

/** What an estimate at or over a WBGT limit was worth when it was tried against meters, as a sentence and its values. */
export function agreedWords(limitC: number): { text: Bi; values: Record<string, string | number> } | null {
  const limit = Math.min(32, Math.floor(limitC));
  const m = METER_AGREED[limit];
  if (!m) return null;
  const values = { limit, a: m.met.toLocaleString('en'), b: m.of.toLocaleString('en'), gap: m.gap };
  return { text: m.met * 2 < m.of ? S.meterRarely : S.meterMostly, values };
}

/** Puts values into "{name}" gaps. */
export const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));

/** "Oregon's law", but "India's central rules" and "Singapore's rule", because not all of them are statutes. */
export function lawOf(law: string, name: Bi): Bi {
  if (law === 'in') return { en: 'India’s central rules', hi: 'भारत के केंद्रीय नियम' };
  const noun = /^(us|qa)/.test(law) ? 'law' : 'rule';
  const plain = name.en.replace(' State', '');
  return { en: `${plain}’s ${noun}`, hi: `${name.hi} का नियम` };
}

/** "Thu 30 May 2024". Written out here because phones disagree on how Hindi dates look. */
export function weekday(date: string, lang: keyof Bi): string {
  const day = new Date(`${date}T00:00Z`).getUTCDay();
  const names = { en: 'Sun Mon Tue Wed Thu Fri Sat', hi: 'रवि सोम मंगल बुध गुरु शुक्र शनि' };
  return names[lang].split(' ')[day] as string;
}

/** "1:30 pm" or "दोपहर 1:30 बजे". */
export function clockWords(hour: number, minute: number, lang: keyof Bi): string {
  const h = `${hour % 12 || 12}:${String(minute).padStart(2, '0')}`;
  if (lang === 'en') return `${h} ${hour < 12 ? 'am' : 'pm'}`;
  const part = hour < 4 || hour > 19 ? 'रात' : hour < 12 ? 'सुबह' : hour < 16 ? 'दोपहर' : 'शाम';
  return `${part} ${h} बजे`;
}
