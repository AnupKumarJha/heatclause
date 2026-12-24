# Where readings disagreed, and how each was settled

Each rule was encoded twice: the rule files, and `data/second-reading/`, written from the law texts before any rule
file existed. **Both readings were made by the same AI model, the second reader had a summary table of the rules in the
same project, and no lawyer has reviewed any rule.** Two readings by one reader catch slips, not shared
misunderstandings.

`node scripts/compare-readings.ts` prints every difference between the two readings and how it was settled (16
versions, 42 clauses, 8 differences, 0 open).

## Against earlier readings and published summaries

| #   | Earlier reading                                                                     | After re-reading the text                                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Singapore's 15 minutes at WBGT 33 is a duty                                         | Recommended. The requirement mark is on the 10-minute line only                                                                                                                                                                                   |
| D2  | Qatar: "at least 32.1" (ILO table 1)                                                | يزيد … على: **more than** 32.1                                                                                                                                                                                                                    |
| D3  | China: "more than 40" (ILO table 1)                                                 | Article 24: 以上 includes the number, so **40 or more**                                                                                                                                                                                           |
| D4  | Qatar decision dated 24 May 2020 with an Article 11 (an unofficial English version) | 2021, ten articles (official Arabic)                                                                                                                                                                                                              |
| D5  | India had no text on heat                                                           | 1998 rule 165 (tunnels, 29 °C); 2026 rule 31(vii), without a number                                                                                                                                                                               |
| D6  | Japan has one text                                                                  | Two: the wording changed on 1 April 2026                                                                                                                                                                                                          |
| D7  | The weather source is ERA5                                                          | Open-Meteo's best match for Patna is ECMWF IFS, 9 km                                                                                                                                                                                              |
| D8  | Singapore has two versions, changing on 1 December 2026                             | Three: a release of 6 September 2024 revised the 2023 measures and first gave hourly drinking a WBGT value (31)                                                                                                                                   |
| D9  | Spain's clause reaches any work once a warning is out                               | It is about work outdoors, and places that by their nature cannot be closed                                                                                                                                                                       |
| D10 | Spain's duty applies once an orange or red warning is out                           | Two conditions: the warning, and other measures not protecting the workers. The second reading had both; the comparison looked only at the first, so it was missed until a review. The second cannot be checked, so the answer is at most \"may\" |
