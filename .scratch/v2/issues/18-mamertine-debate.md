# 18 — The Mamertine debate

**What to build:** The game's opening question: a summons to the Senate on aiding the Mamertines. Opinions are asked in order of rank and stack up with reasons. The player, shown their numbered place, crosses to a speaker, asks to speak at visible risk, or stays silent. The house is deadlocked enough that the consuls may take it to the people. Assembly voting is not designed, so what the war then does stays as it does today.

**Blocked by:** 12 — Summons: an event takes over a block; 14 — People and favours.

**Relevant files:** `src/engine/senateResponseEngine.ts`, `src/engine/warEngine.ts`, `src/data/warEvents.ts`, `src/screens/CuriaScreen.tsx`, `plans/v2/mockups/04-senate.html`, `plans/v2/roman-law-research.md`

**Status:** ready-for-agent

- [ ] Speaking order by rank, with the player's number shown
- [ ] Crossing creates goodwill and ill will that are remembered
- [ ] Speaking is a seeded check with visible odds
- [ ] Silence costs and gains nothing
- [ ] Staying away is noticed
- [ ] Speakers' positions are marked as reconstruction
