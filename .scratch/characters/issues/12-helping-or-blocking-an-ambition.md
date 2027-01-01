# 12 — Helping or blocking an ambition

**What to build:** What the player does for or against a relative's ambition changes that relative's loyalty. An ambition that is fulfilled or can no longer happen is replaced in time by a new one, which starts unknown.

**Blocked by:** 10

**Relevant files:** `src/engine/{ambitionEngine,turnSequencer,relationshipEngine,electionEngine,commandEngine}.ts`, `src/data/balance.ts`, `src/models/ledger.ts`, `src/state/gameStore.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Works whether or not the player knows the ambition. If it is unknown, the cause shown must not give it away.
- For leaders, ambitions only complete and change. Effects on regard are not in this spec.

- [ ] Helping an ambition raises that relative's loyalty, and blocking it lowers it
- [ ] The cause appears in the character view without revealing an unknown ambition
- [ ] A completed or impossible ambition is replaced over time, starting unknown, for relatives and leaders
- [ ] Nobody else's loyalty changes
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors


## Comments

- From ticket 10: what helps and hurts each ambition is in `src/data/personalAmbitions.ts` (`helps`, `hurts`, `completes`, `impossible`), a first guess the design lead has yet to check. See the roster in ticket 10.
