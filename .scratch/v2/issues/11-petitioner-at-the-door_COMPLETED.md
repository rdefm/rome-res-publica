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

## Comments

**New prose for review** — all of `src/data/packages/petitioner-potter.json`: the cards "The cold kiln", "The potter returns", "Smoke from the kiln" and "Another man's door", with their choice labels and details. The petitioner, Numerius Afranius, is invented.

**Numbers, all placeholders:** `BALANCE.events` (a second event half the time; a block-choice event 60% of the time when one is eligible) and the package's costs, odds, effects and delays.

**Behaviour change:** a season used to deal exactly one random event. It now deals one or two, and follow-up cards that come due count toward that.

**Still to do (beyond this slice):** only events with a `dayChoice` condition come from the day's blocks; the rest are still the old weighted draw over one pool. Block-choice events have their own slot, one a season at most.
