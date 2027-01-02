# 13 — Strain

**What to build:** A busy season builds strain, shown on the *pater familias*; rest lowers it. The player is warned before it becomes dangerous. High strain can bring illness, poorer judgement in checks, or early death.

**Blocked by:** 10 — Season plan: four blocks and one button.

**Relevant files:** `src/engine/turnSequencer.ts`, `src/models/character.ts`, `src/data/balance.ts`, `src/engine/inheritanceEngine.ts`, `src/data/glossaryTerms.ts`

**Status:** ready-for-agent

- [x] Strain changes by block choice and is visible before the season ends
- [x] A warning appears before any consequence can happen
- [x] Judgement penalty shows in the displayed odds once checks exist
- [x] Death by strain goes through normal succession
- [x] All numbers are constants marked as placeholders

## Comments

**From ticket 12:**
- A summons or visitor can take a block (`summonsFor` in `engine/dayEngine.ts`). An attended one is not in `seasonPlan` or `carriedOut`, so strain must count it separately or deliberately not at all.
- The `seasonPlan` entry under a forced block is the stored habit, not what the *pater* will do. A pre-season strain preview must skip it.

**Done:**
- Chosen by the design lead: illness takes points off check odds for a few seasons; empty blocks ease strain. All numbers are placeholders in `BALANCE.strain`.
- Only package-card checks show and apply the strain and illness penalties. The older threshold checks (`resolveEventChoice`), office action rolls, city events and trials ignore them.
- Open: a pater away from home neither gains nor sheds strain and cannot be harmed by it, but keeps the odds penalty if he left in danger. Settle with camp days.
