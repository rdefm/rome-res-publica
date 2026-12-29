# 10 — Season plan: four blocks and one button

**What to build:** Each season the player sets how the *pater familias* spent morning, midday, afternoon and evening, one choice each, with last season's plan pre-filled. One main button moves from planning to ending the season, and the season summary says what each choice led to. First options: receive clients (morning), accounts, teach a son or rest (afternoon), and an evening that may be left empty. Existing actions elsewhere in the tabs stay as they are until it is decided which of them cost a block.

**Blocked by:** 08 — v2 new game: two starts and four tabs.

**Relevant files:** `src/engine/turnSequencer.ts`, `src/components/shared/EndSeasonButton.tsx`, `src/components/shared/SeasonOverlay.tsx`, `src/components/shared/WelcomeBackModal.tsx`, `src/models/ledger.ts`, `src/state/gameStore.ts`, `src/state/saveLoad.ts`, `plans/v2/mockups/02-season-plan.html`

**Status:** ready-for-agent

- [ ] One choice per block, changeable until the season ends
- [ ] Last season's choices are pre-filled; one that is no longer available is cleared and says so
- [ ] Each option shows what it gains, costs and risks
- [ ] Block results appear in the season ledger
- [ ] Gains and costs are constants marked as placeholders
