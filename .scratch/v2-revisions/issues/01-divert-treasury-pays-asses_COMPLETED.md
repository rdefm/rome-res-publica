# 01 — Divert Treasury Access pays Asses

**What to build:** When the Quaestor diverts treasury access, the house gains Asses and the acting man gains corruption, instead of gaining Fides.

**Blocked by:** None — can start immediately

**Relevant files:** `src/data/offices.ts`, `src/engine/officeActionEngine.ts`, `src/engine/actionImpactText.ts`, `__tests__/actionImpactText.test.ts`, `__tests__/officeActionEngine.test.ts`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Grants +25 Asses and +4 corruption to the acting man, and no Fides
- [ ] Can be used once per season
- [ ] The action text states both effects before it is taken
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
