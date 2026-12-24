# Against the Digital Public Goods Standard

Our own assessment, December 2026. The project has not been submitted to or reviewed by the Digital Public Goods
Alliance.

| Indicator                                         | Where it stands                                                                                                                                                                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Relevance to the Sustainable Development Goals | Goal 8, target 8.8: labour rights and working conditions. Also 3.9 and 13.1, less directly.                                                                                                                                     |
| 2. Open licences                                  | Code under Apache-2.0, rule files and documents under CC BY 4.0.                                                                                                                                                                |
| 3. Clear ownership                                | Copyright Anup Kumar Jha. The quoted laws belong to their publishers.                                                                                                                                                           |
| 4. Platform independence                          | A static site, a Node command line and a library. No closed component is needed. Open-Meteo is optional: 13 cities and all meter readings work without it, and any other source of hourly weather can be passed to the library. |
| 5. Documentation                                  | README, architecture, rule format, validation, limits.                                                                                                                                                                          |
| 6. Extracting data                                | Every day, drafted line and the full rule set can be downloaded as JSON.                                                                                                                                                        |
| 7. Privacy and applicable laws                    | No accounts, cookies or counting of visitors. No personal data is collected. Meter readings stay in the browser tab.                                                                                                            |
| 8. Standards and good practice                    | WCAG 2.2 AA was the aim and an automated audit is clean; nobody who relies on a screen reader has tested it. ISO dates, IANA time zones, SHA-256.                                                                               |
| 9. Do no harm                                     | The health limit is always shown above the laws, estimates are capped, and the page never says that an hour was all right to work. Names are not asked for and are dropped from imported files. See [LIMITS.md](LIMITS.md).     |

**What is missing for a serious application:** review by a lawyer and by native readers, evidence of use, and more than
one maintainer.
