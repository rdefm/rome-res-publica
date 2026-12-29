# 11 — A petitioner at the door

**What to build:** The first playable v2 slice. Choosing to receive clients in the morning can bring a petitioner: a named visitor with a need, a card with a visible check, and a consequence that returns seasons later. About one or two events fire a season, chosen from the block choices plus conditions.

**Blocked by:** 07 — Cast and follow-ups; 10 — Season plan: four blocks and one button.

**Relevant files:** `src/engine/eventEngine.ts`, `src/engine/turnSequencer.ts`, `src/data/`, `rome-event-writing-guide.md` under `plans/`, `plans/v2/mockups/10-event-card.html`

**Status:** ready-for-agent

- [ ] Block choice is a trigger condition
- [ ] The scheduler aims for one or two events a season, as a placeholder constant
- [ ] At least one petitioner event with a delayed follow-up
- [ ] Driven end to end through the store with a fixed seed
- [ ] New prose is flagged for review under Comments
