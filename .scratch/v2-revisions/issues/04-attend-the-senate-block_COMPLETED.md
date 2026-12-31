# 04 — Attend the Senate is a time block

**What to build:** Acting on bills requires spending the midday block on "Attend the Senate". One block covers every bill that season.

**Blocked by:** None — can start immediately

**Relevant files:** `src/data/dayBlocks.ts`, `src/models/day.ts`, `src/engine/dayEngine.ts`, `src/data/balance.ts` (day strain), `src/state/gameStore.ts` (`voteBill`, `speechBill`, `filibusterBill`, `setQuestionSide`), `src/state/saveLoad.ts`, `src/components/curia/`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Midday offers "Attend the Senate"
- [ ] Vote, speech, filibuster and backing yes or no are only possible in a season it is chosen; the controls say why when disabled
- [ ] Fides costs are unchanged
- [ ] Proposing a bill and the Tribune veto do not need the block
- [ ] Without the block, bills resolve without player input
- [ ] Not offered while the paterfamilias is away from Rome
- [ ] Glossary and save schema updated as needed
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
