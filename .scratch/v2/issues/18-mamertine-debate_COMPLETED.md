# 18 — The Mamertine debate

**What to build:** The game's opening question: a summons to the Senate on aiding the Mamertines. Opinions are asked in order of rank and stack up with reasons. The player, shown their numbered place, crosses to a speaker, asks to speak at visible risk, or stays silent. The house is deadlocked enough that the consuls may take it to the people. Assembly voting is not designed, so what the war then does stays as it does today.

**Blocked by:** 12 — Summons: an event takes over a block; 14 — People and favours.

**Relevant files:** `src/engine/senateResponseEngine.ts`, `src/engine/warEngine.ts`, `src/data/warEvents.ts`, `src/screens/CuriaScreen.tsx`, `plans/v2/mockups/04-senate.html`, `plans/v2/roman-law-research.md`

**Status:** ready-for-agent

- [x] Speaking order by rank, with the player's number shown
- [x] Crossing creates goodwill and ill will that are remembered
- [x] Speaking is a seeded check with visible odds
- [x] Silence costs and gains nothing
- [x] Staying away is noticed
- [x] Speakers' positions are marked as reconstruction

## Comments

**From ticket 35 (2026-12-30):** Only the Sergii *pater* is in the Senate at the start, as a junior senator. The Brutii *pater* must not be summoned to this debate; they take part only when it goes to the assembly. Summonses currently call any *pater* in Rome.

**From ticket 12:**
- Summonses are in `src/data/summonses.ts` (type `SummonsDef`), dealt by `dealSummonses` in `engine/dayEngine.ts`. List order is precedence: one per block. A generic "The Senate sits" already claims midday, so put the debate before it.
- **The first season gets no summons.** They are dealt only at season end; `startGame` deals none. As the opening question, the debate needs one set at new game.
- Attending has no screen: the block's `attended` line is written at season end. The mockup's "Attend the session" link is still to build, and is where the debate would open.
- Staying away is `refusal: { dignitas }`, applied at season end. `setSummonsDeclined` records the choice.
- Neither summons has a condition, so any *pater* in Rome is called, offices held or not.
- Midday has no options of its own, so staying away currently frees nothing.
- `evt-messana-appeal` is still forced at season end (`turnSequencer.ts`, step 12). Decide whether the debate replaces it.

**Built (2026-12-30):**
- The debate is a summons over midday in a Sergii run's first season; "Attend the session" opens it. Attending without moving is silence.
- `evt-messana-appeal` is kept and still comes at the season's end, reworded after a debate to say the consuls take it to the people. What it does is unchanged.
- Placeholders: the player's place (41), the speakers and their places, `BALANCE.senateDebate`, and the 5 Dignitas for staying away.
- Crossing is remembered as regard and as a line under each speaker in People. It makes no favour owed.
- The generic "The Senate sits" summons still calls a Brutii *pater*; only this debate is closed to him.
- The speaking place is fixed data. Ticket 40 will need it to be saved state.
