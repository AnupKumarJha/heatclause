# Study scripts

Where the numbers in the code and the documents come from. Run everything from the repository's root. Downloads go to
a folder outside the repository: most of them may not be passed on, or are large.

| Command                                                                       | What it gives                                                                                                                    |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `python3 -I scripts/study/fetch-weather.py OUT`                               | weather for the 13 bundled cities and reports from the nearest airports                                                          |
| `node scripts/study/pack-cities.mjs OUT`                                      | `data/cities/*.json`                                                                                                             |
| `python3 -I scripts/study/air-study.py OUT`                                   | error bands for air temperature, heat index and Korean apparent temperature, and how often the states agree with airport reports |
| `python3 -I scripts/study/fetch-measured.py OBS STATIONS.csv`                 | measured WBGT from Singapore and Japan, with model weather for the same places                                                   |
| `node scripts/study/pair.mjs OBS [--proof FILE]`                              | `OBS/pairs.json`, and the Singapore file the Proof page uses                                                                     |
| `node scripts/study/wbgt-study.mjs OBS/pairs.json [--write]`                  | checks `data/bands.json`, scores the states, writes `data/study.json`                                                            |
| `node scripts/study/crosscheck.mjs \| python3 -I scripts/study/crosscheck.py` | every rule worked out a second time from its words, on 20,000 random cases                                                       |
| `node scripts/study/crosscheck-wbgt.mjs wbgt.c`                               | the library's WBGT against the Argonne C program on 100,000 random hours (needs a C compiler)                                    |
| `node scripts/study/check-kma-table.mjs FILE`                                 | the apparent temperature formula against all 143 cells of the ministry's table, from your own copy of it                         |
| `python3 -I scripts/study/check-quotes.py DIR ...`                            | that every quoted passage occurs in the file that was read, with its recorded hash                                               |

A weather service may revise its past data, so a fresh download need not give the committed files byte for byte.
