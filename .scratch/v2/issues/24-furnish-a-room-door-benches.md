# 24 — Furnish a room: benches by the door

**What to build:** Opening a room offers the furnishings it can take, with their price in asses and what they do. The first is benches for waiting clients at the door, which raises how many clients the house can hold. A bought furnishing shows on the floorplan and stays with the house through succession. This is the foundation for tickets 25–33, and starts to answer what replaces the bought-room bonuses (spec open question 10). No new rooms are added.

**Blocked by:** None — can start immediately (09 is done).

**Relevant files:** `src/models/house.ts`, `src/data/houseRooms.ts`, `src/engine/floorplanEngine.ts`, `src/components/domus/RoomSheet.tsx`, `src/data/balance.ts`, `src/data/glossaryTerms.ts`, `src/state/gameStore.ts`, `src/state/saveLoad.ts`

**Status:** ready-for-agent

- [ ] A room sheet lists its furnishings, bought and not bought, with price and effect
- [ ] Buying benches costs asses, cannot be done twice, and is refused when unaffordable
- [ ] The client limit rises with benches, everywhere the limit is applied
- [ ] Furnishings survive save and reload, and succession
- [ ] Furnishings are data: adding one does not need a new store action
- [ ] Prices and effects are marked as placeholders; new terms have glossary entries
