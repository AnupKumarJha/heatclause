# HeatClause

Pick a place, a day and an hour, and see what each country's heat-at-work rule asked for in that hour, how close it
was, and the clause in its own language. It is for people who hold a complaint about work in the heat (case workers,
organisers, labour inspectors, journalists) and for people drafting a heat rule.

**Live: https://heatclause.vercel.app** (English and Hindi, works on a phone and without a connection)

![Patna, 30 May 2024, 1:30 pm. A drawing of the day as a shadow, with the answers below: Oregon's law, 15 minutes' rest every hour. Qatar's law, work may have had to stop. India's rules, no number for work in the sun.](docs/screenshot.png)

It opens on Patna on 30 May 2024, at 40.1 °C. Oregon's table gives fifteen minutes' rest an hour, Qatar's limit may
have stopped the work, and India's central rules have no number for work in the sun.

This is not legal advice. No lawyer has reviewed these rules. The code and both readings of every law were written by
an AI model, Claude, under the maintainer's direction: see [docs/PROVENANCE.md](docs/PROVENANCE.md).

## Try it in 60 seconds

**On the site.** Move the sun along the day and every law answers for that hour. Tap a law to read the clause. Under
India's empty row, "Write the missing line" lets you draft a limit and counts how often it would have been reached in a
whole season.

**On the command line** (Node 22 or newer; the package is not on npm, so it comes from GitHub):

```sh
npx github:AnupKumarJha/heatclause day --city patna --date 2024-05-30 --hour 13
npx github:AnupKumarJha/heatclause clause qa-4-9
npx github:AnupKumarJha/heatclause count --city patna --measure wbgt --value 32
npx github:AnupKumarJha/heatclause meter readings.csv --lat 25.29 --lon 51.53 --zone Asia/Qatar --law qa
```

**As a library**, after `npm install github:AnupKumarJha/heatclause`:

```js
import { createEstimator, evaluateDay, RULES } from 'heatclause';

const estimator = await createEstimator();
const day = evaluateDay({
  place: { lat: 25.29, lon: 51.53, zone: 'Asia/Qatar' },
  date: '2026-07-14',
  readings: [{ utc: Date.parse('2026-07-14T09:00+03:00'), wbgtC: 33, from: 'meter' }],
  rules: RULES,
  estimator,
});
const qatar = day.laws.find((law) => law.law === 'qa');
console.log(qatar.hours[9].state, qatar.hours[9].strongest); // applied qa-4-9
```

The rules are plain JSON in [`data/rules`](data/rules), described in [docs/RULE-FORMAT.md](docs/RULE-FORMAT.md).

## The four answers

| Answer            | Meaning                                                                             |
| ----------------- | ----------------------------------------------------------------------------------- |
| applied           | On these inputs the clause asked for this in this hour.                             |
| may have applied  | The value and its range of error straddle the limit, or the evidence cannot settle it. |
| cannot say        | Something the clause needs is missing, and the row says what.                       |
| no duty found     | The limit was not reached. This is about the text, not about anybody's health.      |

The health limit of the US institute NIOSH stands above the laws in every hour, because a silent law says nothing
about health.

## How we know it is right

`npm run proof` prints this, and the [Proof page](https://heatclause.vercel.app/proof) runs the same 66 checks in your
browser:

| Set against                                                       | Checks | Match | Differ, explained |
| ----------------------------------------------------------------- | -----: | ----: | ----------------: |
| The laws' own words, tables and answers (ten jurisdictions) |   43 |    43 |                 0 |
| The ILO's 2026 table of national limits                           |      3 |     1 |                 2 |
| NIOSH's health limit                                              |      3 |     1 |                 2 |
| WBGT: the Argonne program and Singapore's meters                  |      4 |     3 |                 1 |
| Korean apparent temperature and wet bulb                          |      5 |     5 |                 0 |
| US National Weather Service heat index                            |      5 |     3 |                 2 |
| Sun position                                                      |      2 |     2 |                 0 |
| An independent rule set for the US limits                         |      1 |     1 |                 0 |
| **Total**                                                         | **66** | **59** |             **7** |

**The weak point is the estimate, not the rules.** When there is no meter, WBGT is worked out from a 9 km weather
model. Against 34,541 measured hours in Japan and Singapore, estimates over 32 °C were confirmed by the meter in only
246 of 2,047 hours. So above 28 °C an estimate never says "applied", only "may have applied", and the page says how
often a meter agreed. Hot dry places, India and the Gulf are untested. The whole study, with its misses, is in
[docs/VALIDATION.md](docs/VALIDATION.md).

## Limits and misuse

- **Not for deciding whether people can work now.** It looks at past days only. Someone ill from heat needs shade,
  water on the body and emergency help. In India: 112.
- **Not proof that an employer kept or broke a law.** It does not know what was done on a site, and it prints
  exceptions without judging them.
- **"No duty found" is not permission.** The law may be silent while the heat is over the health limit.
- **Oregon's law does not reach Patna.** The rows answer "as if each law applied here".
- **It covers ten jurisdictions, and only the clauses listed.** The [Rules page](https://heatclause.vercel.app/rules)
  names what was left out, such as the United Arab Emirates, whose official text could not be opened.
- China turns on the day's official forecast and Spain on the official warning. Without them the answer stays open.

More in [docs/LIMITS.md](docs/LIMITS.md).

## How it works in brief

1. Each rule version is a dated JSON file: the quoted clause, its source with a hash, a test, and the duty. Every rule
   was read twice, once from the law's text before any rule file existed
   ([where the two disagreed](docs/DISAGREEMENTS.md)).
2. Weather for an hour becomes air temperature, heat index, WBGT and Korean apparent temperature, each with the error
   range measured against stations. A meter reading replaces them.
3. Each clause is compared with the whole range, and gives one of the four answers.
4. The page is a thin layer over that library. The shadow in the drawing is computed from the real position of the
   sun for that place and day.

Nothing you type leaves your device. For a day that is not bundled, the page asks Open-Meteo, only when you press the
button that says so, and sends the place rounded to about 1 km and the date. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Roadmap and contributing

[ROADMAP.md](ROADMAP.md) says what comes next. The most useful help is a lawyer, or a native reader of Arabic, Chinese,
Japanese, Korean, Spanish or Hindi, telling us which clause is wrong: [CONTRIBUTING.md](CONTRIBUTING.md).

```sh
git clone https://github.com/AnupKumarJha/heatclause && cd heatclause
npm ci
npm run verify   # lint, types, tests, build and proof
```

## Licence and citation

Code: Apache-2.0. Rule files and documents: CC BY 4.0. Quoted laws belong to their publishers. Weather data by
[Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Every third-party file is listed in
[data/SOURCES.md](data/SOURCES.md). To cite, use [CITATION.cff](CITATION.cff).
