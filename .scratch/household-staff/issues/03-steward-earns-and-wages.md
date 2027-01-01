# 03 — The steward earns, and wages are paid

**What to build:** The steward raises income from the house, its shops and investments, by an amount that depends on his skill and loyalty. Every member of staff is paid a wage at the season's end. Both are shown before and after.

**Blocked by:** 02 (Search for and hire a steward)

**Relevant files:** `src/engine/{resourceEngine,turnSequencer,staffEngine,dayEngine}.ts`, `src/models/ledger.ts`, `src/components/shared/{ResourceBar,SeasonOverlay,LedgerBlock,WelcomeBackModal}.tsx`, `src/data/{balance,dayBlocks}.ts`, `src/data/packages/dom-steward-request.json`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Letters to "your steward" stay as they are; with a steward hired, his name is used. The event in which Nicanor, steward for eleven years, asks for himself must not contradict the steward hired, or the lack of one. Several other events mention "your steward" in passing: check them and change only those that contradict a hired one.

- [ ] The steward's gain is its own named line in the forecast and the season report, and matches what is received
- [ ] Wages are their own line in the forecast and the season report
- [ ] A Wavering steward brings less than a Loyal one from the same seed
- [ ] Dismissing or replacing him changes the forecast at once
- [ ] Letters use his name when there is one, and the steward's request event fits either case
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

**Settled with the mockup** (`plans/v2/mockups/15-household.html`, approved 2027-01-01):

- Tapping Asses in the top bar opens "Next season", where the steward's gain and wages are their own lines.
