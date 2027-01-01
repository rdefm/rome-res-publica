# 19 — Omens leave a mark

**What to build:** How a person treats omens shapes them. Repeatedly ignoring ill omens leads towards Impious, and heeding them towards Pious. An ignored omen sometimes comes back in a later event. Clan leaders meet omens of their own.

**Blocked by:** 08, 17

**Relevant files:** `src/engine/{omenEngine,turnSequencer,electionEngine,campaignAi,eventEngine,packageLint}.ts`, `src/data/packages/` and its `index.ts`, `src/models/{character,clan,ledger}.ts`, `src/data/balance.ts`, `src/state/saveLoad.ts`, `tools/event-tool/`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Use the behaviour counter from ticket 08: warning first, then the trait, for relatives, the pater and leaders.
- Pious leaders and commanders put off their own action on an ill omen more often, Impious ones less. *Aggressive* and *cautious* shift this slightly.
- Ticket 18 is not required; anything it adds should be counted too.

- [ ] Repeatedly ignoring ill omens warns, then gives Impious; repeatedly heeding warns, then gives Pious
- [ ] Holds for the pater, a relative and a clan leader
- [ ] An ignored ill omen can bring a later event that refers to it
- [ ] Leaders sometimes put off a candidacy or battle because of an omen, and the player can read about it
- [ ] The same seed and commands give the same state after a save and reload
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
