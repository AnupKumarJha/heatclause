# Reading a rule file

Each file in `data/rules/` is one version of one law. You can check one against its source without reading any code.

## The version

| Field                     | Meaning                                                                                                                                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `law`               | the version, such as `sg-2024`, and the law it is a version of, `sg`                                                                                                              |
| `instrument`, `authority` | the text's title and who made it                                                                                                                                                  |
| `kind`                    | `binding`; `regulator` (set by the regulator under a general duty); `state-unconfirmed` (read, but whether it still stands is not confirmed); `guidance` (health advice, not law) |
| `inForce`                 | first and last day, both included. `null` means unknown (start) or still running (end)                                                                                            |
| `scope`, `legalMeasure`   | who it reaches, and what the law itself says must be measured                                                                                                                     |
| `covers`                  | kinds of work the law reaches at all; outside them the answer is "does not cover this work"                                                                                       |
| `notes`                   | the encoder's judgement calls. **Read these first**                                                                                                                               |

## A clause

| Field         | Meaning                                                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `article`     | where in the instrument                                                                                                                                     |
| `quote`       | the operative words, in the original language, copied from the file read                                                                                    |
| `translation` | English and Hindi, machine-drafted                                                                                                                          |
| `source`      | address, date read, and SHA-256 of the file read                                                                                                            |
| `when`        | the condition, below. `null`: quoted only, not evaluated                                                                                                    |
| `duty`        | what is asked for: kind, whether required or recommended, minutes, how often, paid, and a short text                                                        |
| `exceptions`  | printed with the clause. The tool does not apply them                                                                                                       |
| `option`      | clauses with different `option` values are alternatives the employer may choose between. The first `support` passage is the law's own words for that choice |
| `support`     | other passages the reading rests on: definitions, provisos, guidance                                                                                        |

## The condition

`{"all": [...]}` means every part; `{"any": [...]}` means at least one.

| Part                                                                                   | Reads as                                                      |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `{"measure": "wbgt_c", "op": "gte", "value": 32, "unit": "C", "averaging": "instant"}` | WBGT of 32 °C or more                                         |
| `{"season": {"from": "06-01", "to": "09-15"}}`                                         | from 1 June to 15 September, both days included               |
| `{"clock": {"from": "10:00", "to": "15:30"}}`                                          | from 10:00 up to, not including, 15:30 local time             |
| `{"setting": {"work": ["heavy"], "where": ["outdoor-sun"]}}`                           | only for that kind of work                                    |
| `{"given": "official_warning", "in": ["orange", "red"]}`                               | only when the official warning is one of these                |
| `{"cannotCheck": "OTHER_MEASURES"}`                                                    | a condition nothing here can settle. Caps the answer at "may" |
| `{"nioshLimit": "REL"}`                                                                | over the NIOSH limit for the work rate                        |
| `{"schedule": [...], "shadeAbove": 27}`                                                | a table of the highest wet bulb for each dry bulb band        |

`op` is where most mistakes hide. `gt` is **more than** (at exactly the number, nothing applies); `gte` is **at
least**; `lt` is less than; `lte` is at most. Measures: `wbgt_c`, `air_c`, `heat_index_f`, `kma_apparent_c`,
`day_max_air_c` (the whole day's highest), `wet_bulb_c`, `globe_c`. `proxy` on a comparison says the law names a
different quantity than the one held, so the answer can be at most "may".

## Changing a rule

Add a new version file with its own dates rather than editing an old one, copy the quote from the file you read,
record its SHA-256, and have a second person encode the numbers in `data/second-reading/` before looking at the first.
`npm test` checks the form, the dates, both readings and every threshold. Then update `RULES_VERSION` in
`src/core/rules.ts`.
