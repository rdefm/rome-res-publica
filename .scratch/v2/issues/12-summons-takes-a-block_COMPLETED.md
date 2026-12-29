# 12 — Summons: an event takes over a block

**What to build:** The world disrupts the plan. A summons or a visitor overrides a block, says why, and staying away (where allowed) has a consequence.

**Blocked by:** 07 — Cast and follow-ups; 10 — Season plan: four blocks and one button.

**Relevant files:** `src/engine/turnSequencer.ts`, `src/engine/agendaEngine.ts`, `src/components/shared/AgendaTablet.tsx`, `plans/v2/mockups/02-season-plan.html`

**Status:** ready-for-agent

- [x] A forced block is marked and explained
- [x] Last season's habit returns the season after
- [x] A refusable summons states what refusing costs
- [x] Two events cannot claim the same block in one season

## Comments

**For review — new content, all invented for this slice** (`src/data/summonses.ts`):
- "The Senate sits" (midday, refusable): reason from the mockup; summary line "You took your place among the fathers."
- "A guest-friend arrives" (afternoon, cannot be refused): "A man your father swore hospitality with is at the door. He cannot be turned away." / "You gave your guest-friend the afternoon."
- The "Summons" glossary entry.

**Numbers, all placeholders:** Senate 25% a season, 3 Dignitas to stay away; guest-friend 10% a season.

**Choices made that you may want to change:**
- A summons is dealt at season end for the coming season, so it is seen while planning.
- Neither has a condition yet: the Senate summons comes to any pater in Rome, offices held or not.
- Attending gains nothing; it only avoids the cost.
- Midday has no options of its own yet, so staying away from the Senate frees nothing to do.
- A choice made after declining becomes the new habit.

