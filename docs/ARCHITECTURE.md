# How it is put together

    data/rules/*.json    the law, as data: quote, place in the source, condition, duty
    data/cities/*.json   13 bundled seasons of hourly weather
    data/bands.json      how far estimates tend to be from instruments
          |
    src/core             pure: no page, no network, no clock. Everything is passed in.
          |
    +-----+------------------+
    src/cli (bin/cli.js)     src/web (the site)

    src/proof            the ground-truth checks, run by the tests, the command line and the Proof page

## One hour, from reading to answer

1. `clock.ts` splits a local day into clock-hour columns: 24, or 23 and 25 when the clocks change. A reading belongs
   to the column it falls in, so in India and Darwin an hour is read at half past. Weather is always requested in GMT
   and converted here.
2. `estimator.ts` turns a column's readings into quantities: air, heat index, Korean apparent temperature, WBGT, wet
   bulb, globe. Each has a value and a range `[lo, hi]`. A meter outranks an estimate quantity by quantity. A value
   outside the accepted range is dropped and named, never clipped. A room is never estimated from the weather.
3. `logic.ts` asks each clause's condition of those quantities. Four answers, in order:
   `not < unknown < may < applied`. "All" takes the lowest and "any" the highest, which is Kleene's three-valued logic
   with "may" added: an unknown input can never become "not", and never hides what another branch establishes. A limit
   met at `lo` is "applied"; met at `hi` only is "may", leaning over or under by the value itself.
4. Two caps turn "applied" into "may": an estimate above the level the error study supports (WBGT 28 °C, air
   100 °F), and a quantity other than the one the law names (China's forecast).
5. `evaluate.ts` sums the clauses into a law's hour: its answer is that of its surest required duty; `strongest`
   names the strongest duty at that level and `possible` a stronger one that may have applied. Where an employer may
   choose a plan, only the least demanding one is certainly required.

A law also has a status for the whole day: evaluated, no number to evaluate, not in force on that date, does not cover
this work, or needs an input only you have.

## The drawing

The picture looks towards the noon sun, so morning is always at the left. South of the equator it looks north and is
mirrored to keep it that way. The shadow is the figure's outline, turned to face the sun and laid on the ground from
the computed sun position (`core/sun.ts`, NOAA's equations without refraction); it is a diagram of the sun's height and
direction, not a rendering of a body (`src/web/figure.ts`).

## Choices, and what they cost

- **The heat model is the `lwbgt` package** (the Liljegren kernel in WebAssembly) and not a new port. It needs
  WebAssembly and Node 22; without WebAssembly the estimator still loads, says so (`modelAvailable`), and everything
  that does not need WBGT from weather works.
- **Rules are data** so that a lawyer can read one without reading code (`RULE-FORMAT.md`), and a test compares every
  quote and number.
- **The library never reads the clock.** "Today" is passed in, which keeps results repeatable.
- **Season counts run the same function as a day**, with the model's result for each reading remembered. A five-month
  season takes about 0.1 s on a laptop the first time, and a day about 3 ms (Node).

## Using it as a library

    npm install github:AnupKumarJha/heatclause

    import { createEstimator, evaluateDay, RULES } from 'heatclause';

`src/core/index.ts` lists everything exported. All rules as one JSON document: `heatclause rules --json`.
