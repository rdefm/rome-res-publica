# 03 — Active bills show what passing and failing do

**What to build:** Each active bill states, in plain words, what happens to the game if it passes and if it fails, on the bill card and in its detail view.

**Blocked by:** None — can start immediately

**Relevant files:** `src/components/curia/BillCard.tsx`, `src/components/curia/BillDetailModal.tsx`, `src/engine/actionImpactText.ts`, `src/engine/effectRegistry.ts`, `src/data/billTemplates.ts`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [x] Every bill shows "If it passes" and "If it fails"
- [x] Ongoing per-season effects and duration are included
- [x] No raw effect strings are shown to the player
- [x] The wording comes from one shared describer that event cards can reuse (ticket 13)
- [x] Player-proposed and repeal bills are covered
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors
