# 19 — Omens leave a mark

**What to build:** How a person treats omens shapes them. Repeatedly ignoring ill omens leads towards Impious, and heeding them towards Pious. An ignored omen sometimes comes back in a later event. Clan leaders meet omens of their own.

**Blocked by:** 08, 17

**Relevant files:** `src/engine/{omenEngine,turnSequencer,electionEngine,campaignAi,eventEngine,packageLint}.ts`, `src/data/packages/` and its `index.ts`, `src/models/{character,clan,ledger}.ts`, `src/data/balance.ts`, `src/state/saveLoad.ts`, `tools/event-tool/`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Use the behaviour counter from ticket 08: warning first, then the trait, for relatives, the pater and leaders.
- Pious leaders and commanders put off their own action on an ill omen more often, Impious ones less. *Aggressive* and *cautious* shift this slightly.
- Ticket 18 is not required; anything it adds should be counted too.

- [x] Repeatedly ignoring ill omens warns, then gives Impious; repeatedly heeding warns, then gives Pious
- [x] Holds for the pater, a relative and a clan leader
- [x] An ignored ill omen can bring a later event that refers to it
- [x] Leaders sometimes put off a candidacy or battle because of an omen, and the player can read about it
- [x] The same seed and commands give the same state after a save and reload
- [x] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

## Comments

Decided by the design lead on 2027-01-01: the Pious and Impious counts never fade with time; only an answer of the other kind takes one off.

For the design lead (all numbers are placeholders in `BALANCE.omens` and `BALANCE.behaviour`):

- **Numbers:** warned at 2, trait at 3. A leader heeds an ill omen half the time; Pious +35, Impious -35, aggressive -10, cautious +10. An ignored omen of the house is brought up 2 seasons later, 35% of the time.
- **Who is shaped:** the pater, who chooses, and the person whose undertaking it is (candidate, commander, campaigner, the relative marrying), though they did not choose.
- **Traits swap:** a Pious person who earns Impious loses Pious, and the reverse.
- **New event:** `evt-omen-remembered` (pay 30 denarii for atonement, or let them talk). Its wording and effects want your eye.
- **Consul candidacies** of rival leaders draw no omen: consuls are seated by `commandEngine.seatConsuls`, not by the career tick.
- **Rivals in your own election:** a leader who heeds an omen does not take up that office that year, but can still stand against your candidate in that season's count. Removing them would change your odds.

