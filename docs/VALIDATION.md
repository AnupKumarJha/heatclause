# How we know what we know

What was checked, against what, and where it fails. Every figure here is printed by a command in this repository or
links to its source. No lawyer, occupational hygienist or meteorologist has reviewed any of it.

## 1. The ground-truth checks

`npm run proof` (after `npm ci`) runs them; the Proof page runs the same list in your browser; the test suite runs
them too. Each states a published value, where it is printed, and a tolerance with its reason.

| Group                                                                          | Checks | Match  | Differ |
| ------------------------------------------------------------------------------ | ------ | ------ | ------ |
| Qatar, China, Singapore, South Korea, Japan, the three US states, Spain, India | 43     | 43     | 0      |
| Against the ILO's table of national limits                                     | 3      | 1      | 2      |
| NIOSH health limit                                                             | 3      | 1      | 2      |
| WBGT from weather data                                                         | 5      | 4      | 1      |
| Korean apparent temperature and Stull's wet bulb                               | 5      | 5      | 0      |
| Heat index                                                                     | 5      | 3      | 2      |
| Sun position                                                                   | 2      | 2      | 0      |
| US limits against an independent rule set                                      | 1      | 1      | 0      |
| **Total**                                                                      | **67** | **60** | **7**  |

The seven that differ, and why:

| Check                                               | Published          | Here           | Why                                                                                                  |
| --------------------------------------------------- | ------------------ | -------------- | ---------------------------------------------------------------------------------------------------- |
| I2, Qatar's operator                                | ILO: at least 32.1 | more than 32.1 | The Arabic says "exceeds" (يزيد على).                                                                |
| I3, China's operator                                | ILO: more than 40  | at least 40    | Article 24 of the measure says the number named is included.                                         |
| H2, NIOSH's example, used to the heat               | 27.8 °C            | 27.46 °C       | The example was read off a chart; the equation on page 93 is used here.                              |
| H3, the same, new to the heat                       | 25 °C              | 24.05 °C       | As above.                                                                                            |
| X4, all 135 cells of the NWS heat index chart       | 135 agree          | 125 agree      | Eight cells omit the Weather Service's own high-humidity adjustment; two differ by 0.51 and 0.92 °F. |
| X5, 80 °F at 100 %                                  | 87 °F              | 89.29 °F       | The chart omits that adjustment.                                                                     |
| A2, a band made from Japan alone holds in Singapore | about 90 %         | 81.1 %         | It does not. See section 3.                                                                          |

## 2. The central calculations, a second way

**Every rule, worked out again.** `scripts/study/crosscheck.py` derives each law's answer from the words of the texts,
in Python, without reading the library or the rule files, for 20,000 random meter readings, dates, hours and kinds of
work.

    node scripts/study/crosscheck.mjs | python3 -I scripts/study/crosscheck.py
    20000 random cases, 224959 law answers compared, 0 differ

It did not start at zero. The first run disagreed 10,979 times. Every disagreement was traced to the second
derivation: it had not limited Spain's rule and Oregon's shade to outdoor work, had left out how often water is asked
for, and had treated a China tier with an upper number as settled on a day with hours missing. One is a fault of the
specification the project was built from, which did not say that Spain's clause is about outdoor work; the text does.
Both derivations were written by the same AI model, so a shared misreading of a law would not show here. One did not:
both took Spain's warning as enough by itself, though the text sets a second condition. A review found it, and both were
corrected.

**WBGT against the original program.**

    node scripts/study/crosscheck-wbgt.mjs wbgt.c
    100000 random hours: 98470 compared, 1530 where neither converges, 0 where only one does
    gap in WBGT, °C: median 0.00003, 99.9th percentile 0.00027, largest 0.02465
    largest where the humidity could occur on Earth: 0.00709

The Argonne program stops iterating when two steps differ by less than 0.02 K, which is the size of the largest gap.
All three gaps over 0.01 °C are at inputs that cannot happen (about 50 °C at over 75 % humidity, high above sea
level). The library uses the `lwbgt` package's port of that program; this compares the two, not the method with the
world.

## 3. The estimate against real meters

WBGT computed from Open-Meteo weather was put beside 34,541 measured hours: Japan's Ministry of the Environment, 11
stations, July and August 2025 (16,368 hours); Singapore's National Environment Agency, 27 stations, 30 days from
April to July 2026 (18,173 hours).

    python3 -I scripts/study/fetch-measured.py OBS wbgt_point_master.csv
    node scripts/study/pair.mjs OBS
    node scripts/study/wbgt-study.mjs OBS/pairs.json

**Error bands.** `error = estimate − meter`; the meter's value is placed between `estimate − p95` and
`estimate − p05`. Each percentile is the outer of the two countries', rounded to 0.01 and then outward to 0.1, and a
band always holds zero. `data/bands.json`:

| Wind at 10 m, m/s | ≤ 200 W/m²  | ≤ 500       | ≤ 750       | > 750       |
| ----------------- | ----------- | ----------- | ----------- | ----------- |
| under 1.5         | −1.6 / +2.4 | −0.8 / +5.4 | 0.0 / +6.8  | 0.0 / +8.8  |
| under 2.5         | −1.7 / +1.7 | −1.9 / +3.3 | −1.0 / +5.3 | −0.7 / +4.8 |
| under 4           | −2.1 / +1.4 | −2.1 / +2.7 | −1.5 / +4.0 | −1.5 / +2.9 |
| 4 or more         | −1.7 / +1.5 | −1.8 / +2.5 | −1.7 / +2.5 | −1.7 / +2.2 |

Sun down: −1.8 / +0.9. With wind under 1.5 m/s and strong sun, one estimate in twenty is more than 5 to 9 °C too hot.

**The lower end also depends on the estimate.** Wind and sun alone were not enough: of the 136 hours with an estimate of
35 °C or more, 29 % of the meters read under the range they gave. From about 32 °C up the meters stop following the
estimate. Whether it says 32 or 38, half of them read under 31. So the lower end may not lie above the 5th percentile
of what meters read when the estimate was 32 or more, the lower of the two countries, by wind: **26.1 °C** under 1.5 m/s,
**27.6** under 2.5, **28.8** from 2.5 up. Meters under the range, Japan / Singapore:

| Estimate, °C | Hours | With wind and sun alone | As drawn now |
| ------------ | ----- | ----------------------- | ------------ |
| 28 to 30     | 4,996 | 3.5 / 5.5 %             | 3.2 / 5.4 %  |
| 30 to 32     | 5,255 | 2.7 / 3.3 %             | 2.3 / 3.3 %  |
| 32 to 33     | 1,273 | 2.8 / 5.2 %             | 1.1 / 4.4 %  |
| 33 to 34     | 465   | 2.1 / 5.8 %             | 0.0 / 1.7 %  |
| 34 to 35     | 174   | 1.9 / 13.2 %            | 0.9 / 0.0 %  |
| 35 or more   | 136   | 28.2 / 29.3 %           | 0.0 / 6.9 %  |

With wind of 2.5 m/s or more the highest estimate tried was 34.0 °C. The opening example, 35.4 °C in Patna in such a
wind, is beyond anything tested; its range of 28.8 to 36.9 °C is an extension, not a result.

**These bands were made from the data they are then tried on.** 93.4 % of the Japanese hours and 92.9 % of the
Singaporean fall inside them, and 90.4 % of the 7,578 Singapore daytime hours the Proof page holds. That is not an
independent test. The nearer thing to one: a band made from Japan alone, percentiles as they fall and without the lower
end above, holds only 81.1 % of those Singapore daytime hours (88.3 % of all Singapore hours). Expect worse in a climate
neither country has.

**What the states were worth**, had the meter been the truth:

| WBGT limit | "Applied", and the meter was under | "May, estimate over", and the meter met it | Half of those were too hot by | "Not", and the meter met it |
| ---------- | ---------------------------------- | ------------------------------------------ | ----------------------------- | --------------------------- |
| 28 °C      | 13 of 953 (1.4 %)                  | 8,369 of 11,346 (74 %)                     | 1.1 °C or more                | 65 of 16,778 (0.4 %)        |
| 29 °C      | never said                         | 6,637 of 9,878 (67 %)                      | 1.2 °C or more                | 64 of 20,643 (0.3 %)        |
| 30 °C      | never said                         | 3,933 of 7,303 (54 %)                      | 1.4 °C or more                | 51 of 22,992 (0.2 %)        |
| 31 °C      | never said                         | 1,523 of 4,464 (34 %)                      | 1.7 °C or more                | 80 of 25,977 (0.3 %)        |
| 32 °C      | never said                         | 246 of 2,048 (12 %)                        | 2.5 °C or more                | 73 of 29,428 (0.25 %)       |

So "may have, estimate over" at Singapore's and Qatar's numbers means that a meter on site would more often than not
have read under them, and the page says so in words beside every such answer.

**Air temperature, heat index and Korean apparent temperature** were put beside airport reports for the bundled
cities' seasons (`python3 -I scripts/study/air-study.py OUT`):

| Quantity                        | p05 / p95 of model − airport       | Airports, hours          | "Applied" found wrong                     |
| ------------------------------- | ---------------------------------- | ------------------------ | ----------------------------------------- |
| Air temperature, °C             | −2.6 / +2.9                        | 13; 21,823 at 28 or more | 0.5 to 2.9 % up to 100 °F; 8.2 % at 40 °C |
| Heat index, °F                  | −7.94 / +6.24, used as −8.0 / +6.3 | 12; 23,246 at 80 or more | 1.0 to 2.2 %                              |
| Korean apparent temperature, °C | −1.99 / +1.52, used as −2.0 / +1.6 | 12; 21,310 at 28 or more | 0.7 to 1.5 %                              |

So an estimate may not say "applied" for an air limit above 100 °F. Patna's airport is left out of the two measures
that use humidity: its reported dew point (32 to 33 °C on 30 May 2024) stood 9 to 12 °C above Gaya's at the same
daytime hours, so its humidity sensor is doubtful. Its temperature is kept; it ran 1.6 °C hotter than the model on
average.

## 4. The opening day and the season counts

`tests/golden-day.test.ts` holds Patna, 30 May 2024, hour by hour as a separate prototype answered it; the library
matches every cell. The lower end of its WBGT ranges has since been held down as section 3 describes; no answer of that
day changed. For Patna from 1 March to 31 July 2024 (3,672 hours), `heatclause count --city patna` gives:

| Line                                     | Applied | May, estimate over | Days, over or applied |
| ---------------------------------------- | ------- | ------------------ | --------------------- |
| `--measure wbgt --value 32`              | 0 h     | 436 h              | 84                    |
| `--measure wbgt --op above --value 32.1` | 0 h     | 425 h              | 82                    |
| `--measure air --value 35`               | 299 h   | 359 h              | 88                    |
| `--measure air --value 37`               | 132 h   | 266 h              | 62                    |
| `--measure heat-index --value 100`       | 585 h   | 505 h              | 96                    |
| `--measure apparent --value 33`          | 472 h   | 480 h              | 101                   |

The prototype, on unrounded weather, gave 437 and 423 hours for the two WBGT lines. The bundled seasons are rounded.

## 5. The texts

`scripts/study/check-quotes.py` looks for all 64 quoted passages in the downloaded files and compares each file's
SHA-256: 0 problems on 24 December 2026. Each rule was read twice; `DISAGREEMENTS.md` lists where the readings
differed. Both readers were the same AI model.

## 6. Where the evidence is thin

- No measured WBGT from India, the Gulf, Africa or the Americas was found and used. The WBGT band comes from two
  humid coastal countries. **Hot dry places are untested.**
- Japan's figures use a measured globe and a computed wet bulb.
- Airports are not building sites. Concrete, scaffolds and still air can be hotter.
- Twelve cells of the Korean table are in the checks. All 143 were tried with `scripts/study/check-kma-table.mjs` and
  agree to the decimal printed, but the table has no open licence, so it is not passed on.
- China's text was read in Hong Kong's official reproduction, India's 1998 rules at Indian Kanoon, India's 2026
  rules at PRS, NIOSH through the Internet Archive.
- Rules were read by one AI model twice. No lawyer has reviewed them.
- Hindi is machine-drafted and awaits a native reader.
