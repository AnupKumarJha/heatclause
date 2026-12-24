# How this was made

The code, the tests, the documents and both readings of every law were written by Claude, an AI model made by
Anthropic, under the direction of Anup Kumar Jha, in December 2026.

## What a machine checked

- All quoted passages were looked for, character by character, in the files that were downloaded, and each file's
  SHA-256 is kept beside the quote (`scripts/study/check-quotes.py`).
- Each rule was encoded twice. The second encoding was made from the law's text before any rule file existed, and
  `scripts/compare-readings.ts` compares the two. The disagreements and how each was settled are in
  [DISAGREEMENTS.md](DISAGREEMENTS.md).
- 67 checks compare the library with published values, and the test suite, the command line and the Proof page run the
  same list.
- WBGT estimates were compared with 34,541 measured hours, and the rule evaluation with a second derivation of its own
  ([VALIDATION.md](VALIDATION.md)).

## What nobody has checked

- **No lawyer** has reviewed the reading of any law, the scope, the exceptions or the dates.
- **No occupational health specialist** has reviewed the health limit or the way it is shown.
- **No native reader** has reviewed the translations from Arabic, Chinese, Japanese, Korean and Spanish, or the Hindi.
- Both readings of each law came from the same AI model. They catch slips, and not a misunderstanding that both share.
- Nobody has used this in a real case. There are no users, partners or pilots to report.

## Who answers for it

The maintainer decides what is published and corrects what is wrong. Report a wrong rule on
[GitHub](https://github.com/AnupKumarJha/heatclause/issues).
