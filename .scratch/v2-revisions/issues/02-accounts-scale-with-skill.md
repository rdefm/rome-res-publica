# 02 — Go over the accounts scales with skill

**What to build:** Spending a block on the accounts raises that season's Asses income by a share set by the paterfamilias's Rhetoric and Intrigus, replacing the flat gain.

**Blocked by:** None — can start immediately

**Relevant files:** `src/engine/dayEngine.ts`, `src/engine/resourceEngine.ts`, `src/engine/turnSequencer.ts`, `src/data/balance.ts`, `__tests__/dayEngine.test.ts`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Bonus is 10% + 1.5% per point of Rhetoric + 1.5% per point of Intrigus (10% to 40%) of the season's Asses income
- [ ] Instructing the steward by letter, away from Rome, works the same way
- [ ] The season plan shows the bonus before the choice is made
- [ ] The season summary shows what was gained
- [ ] A negative or zero income is never made worse by the bonus
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
