# 12 — Helping or blocking an ambition

**What to build:** What the player does for or against a relative's ambition changes that relative's loyalty. An ambition that is fulfilled or can no longer happen is replaced in time by a new one, which starts unknown.

**Blocked by:** 10

**Relevant files:** `src/engine/{ambitionEngine,turnSequencer,relationshipEngine,electionEngine,commandEngine}.ts`, `src/data/balance.ts`, `src/models/ledger.ts`, `src/state/gameStore.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Works whether or not the player knows the ambition. If it is unknown, the cause shown must not give it away.
- For leaders, ambitions only complete and change. Effects on regard are not in this spec.

- [x] Helping an ambition raises that relative's loyalty, and blocking it lowers it
- [x] The cause appears in the character view without revealing an unknown ambition
- [x] A completed or impossible ambition is replaced over time, starting unknown, for relatives and leaders
- [x] Nobody else's loyalty changes
- [x] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors


## Comments

- From ticket 10: what helps and hurts each ambition is in `src/data/personalAmbitions.ts` (`helps`, `hurts`, `completes`, `impossible`), a first guess the design lead has yet to check. See the roster in ticket 10.

### Done (2027-01-01)

For the design lead to check:

- Helping is +5 loyalty and hurting -8 (`BALANCE.loyalty`). A new ambition comes 4 seasons after one ends (`BALANCE.ambitions.replaceAfter`). All placeholders.
- The cause names the act ("Welcomed the office", "Resented a soldier’s duty"), not the want. With only three relative ambitions, an attentive player can still work it out.
- "New man consul" counts only for a plebeian house.
- A lapsed ambition is drawn again only if nothing else is open.
- Reassigning an army, or swapping officer volunteers, applies the change again. No cap was added.
- Marriage has no effect until ticket 15 names the relative.
