# 09 — Floorplan home

**What to build:** Domus opens on a floorplan of an atrium house with fixed rooms: street door and *tabernae*, atrium, shrine and loom, *cubicula*, *alae* with ancestor masks, *tablinum*, dining room, kitchen, stores, *hortus*. Each room shows who is in it and marks what needs attention; tapping it leads to what can be done there. Buying new rooms is removed. Rented shopfronts appear as the *tabernae*.

**Blocked by:** 08 — v2 new game: two starts and four tabs.

**Relevant files:** `src/screens/DomusScreen.tsx`, `src/engine/houseEngine.ts`, `src/models/house.ts`, `src/data/houseRooms.ts`, `src/data/houseLocations.ts`, `src/data/houseBusinesses.ts`, `src/components/domus/FamilyHousePanel.tsx`, `__tests__/houseEngine.test.ts`, `plans/v2/mockups/01-house.html`

**Status:** ready-for-agent

- [ ] All rooms listed, in fixed places
- [ ] Occupants and attention marks come from game state
- [ ] No way to buy a room; the old room bonuses are removed and listed under Comments for the replacement decision
- [ ] Moving house is no longer a free player action
- [ ] Ancestor masks reflect the recorded honoured dead
- [ ] New terms have glossary entries
