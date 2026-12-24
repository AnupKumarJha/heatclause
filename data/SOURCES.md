# Sources

Every third-party file in this folder, and every document a rule was read from: where it came from, on what terms,
when, its SHA-256, and what was changed. `tests/sources.test.ts` fails if a file here is missing from this page or
its checksum is wrong.

## Weather: `cities/`

- From: the Open-Meteo historical weather archive, <https://archive-api.open-meteo.com/v1/archive>, which uses ECMWF
  models. "Weather data by Open-Meteo.com".
- Licence: CC BY 4.0, <https://open-meteo.com/en/licence>. Their free service is for non-commercial use.
- Fetched: 24 December 2026.
- Changed: five variables kept (temperature at 2 m, relative humidity, surface pressure, wind at 10 m, shortwave
  radiation), rounded (0.1 °C, 1 %, 1 hPa, 0.1 m/s, 1 W/m²), cut to the local days listed in `cities/index.json`
  and stored as hour-to-hour differences. Made by `scripts/study/pack-cities.mjs`.

| File | SHA-256 |
|---|---|
| `cities/chongqing.json` | `37be6285ee5e551fb0c1a36d2bef622a62680054c8722aefd637646ed7757b63` |
| `cities/cuiaba.json` | `2d1e69950e406ae224edf59360a428e44106ec4b3b26f1c96e21c32ab4447879` |
| `cities/darwin.json` | `ce1209b2e89261a9716a2cc982100d0d25baf7d7e99a3fbab68596a9ea129e8e` |
| `cities/doha.json` | `a84831bd5bf0e1cbcc84f5dc589f6f6aa85bd2b22848400a30aab34bd84955e0` |
| `cities/fresno.json` | `e9688c79fbd49c4167b3699975b1db1b8979a025001c61c6bddea8816f8e8fe5` |
| `cities/niamey.json` | `1ef1a989631e10808a2716b36faf5fc86b5a10e083c02cd6db4623f73c30eb21` |
| `cities/patna.json` | `a45adb4eb5effe49236fd9b3377c70fb0d117bba6a91123e9030b677ba6c509d` |
| `cities/portland.json` | `ea5f0346163ec657fa69296a947e9645a6a3a866e354b9ba699d584d111c2e01` |
| `cities/seoul.json` | `6ce28528c135390892a1f34feee1846d55588ef99fea291cb42160a16c22fc17` |
| `cities/seville.json` | `1d6e5b53e5f95b98251a19d30314b08338afd942dcf83c72cbd51af3871d1e90` |
| `cities/singapore.json` | `981070904d5a667e568c975ed36ef36d48b74abab001bc9c16f757d92f33cc3c` |
| `cities/tokyo.json` | `03b3928a0f18f6586d4df7518b749dcd9df47ffd15728e37dfc1ef25d979cf8e` |
| `cities/yakima.json` | `5f835f83a3e8eefea66ce87c0fa56b3d5915000bd7fde8f1224c2a7c871c9aea` |

## Reference data for the checks: `proof/`

### `proof/singapore-measured-wbgt.csv`

Contains information from WBGT readings accessed on 24 December 2026 from data.gov.sg
(<https://api-open.data.gov.sg/v2/real-time/api/weather?api=wbgt>), made available under the terms of the Singapore
Open Data Licence version 1.0 (<https://data.gov.sg/open-data-licence>). Changed: daytime hours of every fourth day,
April to July 2026, each put beside Open-Meteo's values (CC BY 4.0) for the same hour. Made by
`scripts/study/pair.mjs`.

### `proof/reference-wbgt.csv`

Our own output from Argonne National Laboratory's `wbgt.c` version 1.1
(<https://raw.githubusercontent.com/mdljts/wbgt/master/src/wbgt.c.original>), compiled and run on 24 December 2026:
24 hours in Patna (weather from Open-Meteo, CC BY 4.0) and 400 random inputs. The program's notice is in `../NOTICE`.

### The Korean apparent temperature table, not included

Printed in a notice of the Korean Ministry of Employment and Labor, Jeonju office
(<https://www.moel.go.kr/local/jeonju/news/notice/noticeView.do?bbs_seq=20250701161>), read 24 December 2026. The page
carries no open licence mark, and the ministry's copyright page asks to be consulted before unmarked material is used,
so the table is not in this repository or its history. Twelve of its 143 numbers are quoted, with credit, as published
values in `src/proof/data.ts`. `scripts/study/check-kma-table.mjs` tries every cell of a copy you make yourself.

### `proof/nws-chart.csv`

The heat index chart of the US National Weather Service (<https://www.weather.gov/ama/heatindex>), a United States
government work in the public domain. 135 numbers transcribed by eye on 24 December 2026.

### `proof/thermofeel-*.csv`

Three files copied unchanged, apart from their names, from the tests of ECMWF's thermofeel
(<https://github.com/ecmwf/thermofeel/tree/main/tests>), Apache-2.0, fetched 24 December 2026. See
`proof/NOTICE-thermofeel.txt`.

### `proof/us-thresholds.json`

Eleven values and their comparisons read from blackglobe (<https://github.com/RaYYeR220/blackglobe>), commit
`8d1806d`, on 24 December 2026. Repository licence MIT, package licence Apache-2.0. See `proof/NOTICE-blackglobe.txt`.

| File | SHA-256 |
|---|---|
| `proof/NOTICE-blackglobe.txt` | `17c6a7f5f42379b753ce89a56325af22e3db9711dc5a5708099a449318927f7e` |
| `proof/NOTICE-thermofeel.txt` | `ac46e8e1a104b616620bca716dd80068a925d80529f4ec4a68145facd2282f56` |
| `proof/nws-chart.csv` | `2348f5865619abba148ac3be51ab5e1e7f42d6c39bd40a35bd783fd308f1c43a` |
| `proof/reference-wbgt.csv` | `81f65b4f1d4f03167659fc1cf7cd44e340653ea129c6edafe3794eeea96dffd4` |
| `proof/singapore-measured-wbgt.csv` | `33c1e11954f5643dec462343e4d124f287cec5aba76ce32d266e3550f90fdd53` |
| `proof/thermofeel-rh.csv` | `ca852cb52db4625351841881181d51081588355fd72a20d572ea7985d4ba396c` |
| `proof/thermofeel-testcases.csv` | `25628c4771b2a6ee80e2b9a15cfed9e3628cdf13a6d8ec52a6c52bb243bd4b0b` |
| `proof/thermofeel-wbt.csv` | `768d7afc9e27ee4797c6ef2fe197892ea8901b86bf45022000563727873c2625` |
| `proof/us-thresholds.json` | `d585f72dd3d9114ae0d68190451e7f9cec73e26eca413644df94b5630d990883` |

## Our own data

`bands.json` and `study.json` are statistics from the study described in `../docs/VALIDATION.md`; the Japanese
readings behind them may not be passed on and are not here. `clauses.json`, `rules/` and `second-reading/` are this
project's encoding (CC BY 4.0); the words quoted inside them belong to the texts below.

## The texts the rules were read from

Not copied into this repository: many are large, and some may not be redistributed. Only short operative passages are
quoted. `scripts/study/check-quotes.py` checks each passage against the downloaded file.

Notes on how some were read: China's measure in the Hong Kong Trade and Industry Department's reproduction; India's
1998 rules at Indian Kanoon; India's 2026 rules at PRS Legislative Research; NIOSH 2016-106 through the Internet
Archive, because cdc.gov refuses automated requests.

| Address | Read on | SHA-256 of the file read | Clauses |
|---|---|---|---|
| <https://almeezan.qa/legislations/ministerial-decision/2021/17/general> | 2026-12-24 | `cd7f4f3e170676615d3c9f229450d1ec3f5e0519ca71a3837b869c369dc2eb85` | qa-4-9, qa-2, qa-8 |
| <https://www.tid.gov.hk/archive/english/aboutus/tradecircular/cic/asia/2012/files/ci2012520a.pdf> | 2026-12-24 | `1dd39d78f31030726c71095432cf0aae67d926830c75f40478d090e9e26cb722` | cn-8-0, cn-8-1, cn-8-2, cn-8-3, cn-24 |
| <https://www.mom.gov.sg/newsroom/press-releases/2023/1024-enhanced-measures-to-reduce-heat-stress-for-outdoor-workers> | 2026-12-24 | `ee10f03e2e0d467df97110fdf3e48c18ebd2d683e2dfaa9e5c8feea745185e6e` | sg-2023-10, sg-2023-15, sg-2023-drink |
| <https://www.mom.gov.sg/newsroom/press-releases/2024/0906-revised-framework-to-guide-employers-and-protect-outdoor-workers-against-heat-stress> | 2026-12-24 | `e4d7871a76390e7d332afdbab1edfc24d7ab0e786381316d0b8eb8a311952a9a` | sg-2024-10, sg-2024-15, sg-2024-drink, sg-2024-bold |
| <https://www.mom.gov.sg/heat-stress-measures-for-outdoor-work> | 2026-12-24 | `3102cbfb39bbfa0546edaa4f87750fea2b174f3dba00fdd59473ebb95ec61ddb` | sg-2026-10, sg-2026-15, sg-2026-drink |
| <https://www.mom.gov.sg/heat-stress-measures-for-outdoor-work/faqs-on-heat-stress-measures-for-outdoor-work> | 2026-12-24 | `1e5c3f5efccf421e12b7407da947c2a421112e1b032ad941b5d5570580725bd4` | sg-faq-split, sg-faq-combine, sg-faq-tea, sg-faq-paid |
| <https://www.law.go.kr/법령/산업안전보건기준에관한규칙/제559조> | 2026-12-24 | `2f834cb31fc12e16265167f822001362fbc6efce913844197058daefff0994fd` | kr-559-4 |
| <https://www.law.go.kr/법령/산업안전보건기준에관한규칙/제560조> | 2026-12-24 | `2f834cb31fc12e16265167f822001362fbc6efce913844197058daefff0994fd` | kr-560-2, kr-560-3, kr-560-3-but |
| <https://laws.e-gov.go.jp/law/347M50002000032#Mp-Pa_3-Ch_5-At_612_2> | 2026-12-24 | `c4960e4991bf719a90b807d26224e159a06269c55850f76503a4fa7da9069cd6` | jp-612-2-2025, jp-612-2-2025-b |
| <https://laws.e-gov.go.jp/law/347M50002000032#Mp-Pa_3-Ch_5-At_612_2> | 2026-12-24 | `07c50e4080f0aecd9fd02bc763838a57874aa1a37b5c4230417a5e32d94f1066` | jp-612-2-2026, jp-612-2-2026-b |
| <https://www.mhlw.go.jp/content/001490909.pdf> | 2026-12-24 | `73f5bd365128cf6a033293b6d2e64bbbd469bf38bed1a3e0e73a2a9d3d688615` | jp-circular-place, jp-circular-long |
| <https://www.boe.es/buscar/act.php?id=BOE-A-1997-8669> | 2026-12-24 | `bdd2ac9f82265bdd9c528b676f756028f4c42e5f37b934550d845a4a1bb8c9e9` | es-da-3 |
| <https://www.dir.ca.gov/title8/3395.html> | 2026-12-24 | `6d9b3a5fcfd3ec407ff5ce3716804a369834938433cf1007f9080d3057890f59` | ca-d-1, ca-e, ca-e-6, ca-a-list |
| <https://app.leg.wa.gov/wac/default.aspx?cite=296-62-09530> | 2026-12-24 | `a0f46893ab58d2331c25139c52e2d6389bf070ba91629911caad2e416f0d77ee` | wa-09530, wa-t1-80 |
| <https://app.leg.wa.gov/wac/default.aspx?cite=296-62-09547> | 2026-12-24 | `a57116d4ff73c451f585a8395b0d79386f9cc567543cc6928de5d7a827dbb00b` | wa-09547, wa-t2-90, wa-t2-100 |
| <https://app.leg.wa.gov/wac/default.aspx?cite=296-62-09510> | 2026-12-24 | `afa336047b470bd74921be265e80ae3fc13097642a01182db374a1e098979a05` | wa-09510 |
| <https://osha.oregon.gov/OSHARules/div2/div2J.pdf> | 2026-12-24 | `221767dec3a3d69ef17e20866b6a2589848d19da23c3ccd8ad5dfd34947d9c84` | or-1, or-1-b-A, or-3, or-4, or-5e, or-t1-90, or-t1-100, or-t2-90, or-t2-95, or-t2-100, or-t2-105, or-b |
| <https://indiankanoon.org/doc/49335675/> | 2026-12-24 | `8905b46019b4dbcc34b6d81e0c1c5c53d34d59aeff1e3d384ac7fffe16f09960` | in-1998-165 |
| <https://prsindia.org/files/bills_acts/bills_parliament/2026/Occupational_Safety_Rules,%202026.pdf> | 2026-12-24 | `708fc0fb3f70c9037ee38b756c0c1b80c73a486b7d55c5f6543894c04bcbf77f` | in-31-vii, in-31-iv |
| <https://ifbgoa.goa.gov.in/sites/default/files/Goa%20Factories%20Rules%201985%20updated%20upto%2016th%20Amendment.pdf> | 2026-12-24 | `bcf515e6b908d32c4b2dc255e43e6bd9c3320470268ee85e054f5e8c53f46e8f` | ga-24, ga-24-schedule, ga-24-globe, ga-24-shade |
| <https://www.cdc.gov/niosh/docs/2016-106/pdfs/2016-106.pdf> | 2026-12-24 | `db50cd0d8c9ac921e6eacad550ba9ed34629891ace4035ccbeffc44fd8ba5ea3` | niosh-rel, niosh-ral |

## Fonts (in `../src/web/fonts/`)

Anek Devanagari, Noto Serif, Noto Serif Devanagari, Noto Naskh Arabic and Noto Serif JP, SC and KR, from the
`@fontsource` packages, under the SIL Open Font License 1.1. The Chinese, Japanese, Korean and Arabic files are cut
to the characters the quoted texts use (`../scripts/subset-fonts.mjs`).
