# 09 — Floorplan home

**What to build:** Domus opens on a floorplan of an atrium house with fixed rooms: street door and *tabernae*, atrium, shrine and loom, *cubicula*, *alae* with ancestor masks, *tablinum*, dining room, kitchen, stores, *hortus*. Each room shows who is in it and marks what needs attention; tapping it leads to what can be done there. Buying new rooms is removed. Rented shopfronts appear as the *tabernae*.

**Blocked by:** 08 — v2 new game: two starts and four tabs.

**Relevant files:** `src/screens/DomusScreen.tsx`, `src/engine/houseEngine.ts`, `src/models/house.ts`, `src/data/houseRooms.ts`, `src/data/houseLocations.ts`, `src/data/houseBusinesses.ts`, `src/components/domus/FamilyHousePanel.tsx`, `__tests__/houseEngine.test.ts`, `plans/v2/mockups/01-house.html`

**Status:** resolved

- [x] All rooms listed, in fixed places
- [x] Occupants and attention marks come from game state
- [x] No way to buy a room; the old room bonuses are removed and listed under Comments for the replacement decision
- [x] Moving house is no longer a free player action
- [x] Ancestor masks reflect the recorded honoured dead
- [x] New terms have glossary entries

## Comments

### Removed room bonuses, for the replacement decision (spec open question 10)

| Room | Cost was | Bonus removed |
|---|---|---|
| Study | 90 | +20% training success chance |
| Larger Entry Hall | 100 | +3 client slots (cap is now a flat 8) |
| Kitchen & Dining Room | 110 | x1.5 relationship gain from dinner invitations (never applied by any code, so nothing changes in play) |
| Library | 150 | +3 Fides per season, and +1 Rhetoric once when built |

The location bonuses (Dignitas, leader relationship drift) and taberna income still apply.

### Choices made
- Ancestor masks record each head of the house who is succeeded (new saved field `honouredDead`, save version 12). Both starts begin with no masks.
- Moving house is removed altogether. No story event moves the house yet; the other three neighborhoods stay in data for one.
- A head of the house exiled or condemned by a court gets no mask.
- Away from the house: captives, posted governors and ambassadors, and army commanders outside Latium.
- Attention marks are the agenda items about the household, the clients and trials. Rome and war business is not marked on the house.
- The right ala, stores, kitchen and hortus have nothing to do yet. There is no season plan button until ticket 10.

### Follow-ups
- **Needs a decision:** should the Sergii (and the Junii) start with forebear masks? That means naming ancestors.
- **Needs a decision:** should family members who held office, but never headed the house, also get a mask?
- The Tribune's door standing open (spec story 17) is not in this ticket and is not built.
- Room descriptions are from Claude's background knowledge, not checked against sources.
- A consul killed in a set-piece battle is remembered on the mask by a trait, not by the office (`armyBattleBridge.ts` passes no offices; existing behaviour).
- Not tried on a device or simulator. Check in particular that opening a person from a room sheet works on iOS (one modal closes as another opens).

### Decided afterwards (design lead)
- A mask goes to any family member who held aedile, praetor, consul, censor or dictator, head or not.
- The Sergii start with two forebear masks (L. and M'. Sergius Fidenas); the Junii with none. Offices checked by web search only, against Wikipedia and Smith's Dictionary summaries.
- A clan leader's secret or demand marks the tablinum, so it is marked from turn one (the Claudius secret).
- Room furnishings are ticketed from 24.
