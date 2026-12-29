# 13 — Strain

**What to build:** A busy season builds strain, shown on the *pater familias*; rest lowers it. The player is warned before it becomes dangerous. High strain can bring illness, poorer judgement in checks, or early death.

**Blocked by:** 10 — Season plan: four blocks and one button.

**Relevant files:** `src/engine/turnSequencer.ts`, `src/models/character.ts`, `src/data/balance.ts`, `src/engine/inheritanceEngine.ts`, `src/data/glossaryTerms.ts`

**Status:** ready-for-agent

- [ ] Strain changes by block choice and is visible before the season ends
- [ ] A warning appears before any consequence can happen
- [ ] Judgement penalty shows in the displayed odds once checks exist
- [ ] Death by strain goes through normal succession
- [ ] All numbers are constants marked as placeholders

## Comments

**From ticket 12:**
- A summons or visitor can take a block (`summonsFor` in `engine/dayEngine.ts`). An attended one is not in `seasonPlan` or `carriedOut`, so strain must count it separately or deliberately not at all.
- The `seasonPlan` entry under a forced block is the stored habit, not what the *pater* will do. A pre-season strain preview must skip it.
