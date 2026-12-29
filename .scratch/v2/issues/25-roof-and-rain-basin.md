# 25 — The roof leaks

**What to build:** The house has condition as well as furnishing. From time to time the roof over the rain basin fails: the atrium is marked, and the player can pay to mend it. Left unmended, the house loses Dignitas each season, and the season summary says so.

**Blocked by:** 24 — Furnish a room.

**Relevant files:** `src/models/house.ts`, `src/data/houseRooms.ts`, `src/engine/floorplanEngine.ts`, `src/components/domus/RoomSheet.tsx`, `src/data/balance.ts`, `src/data/glossaryTerms.ts`, `src/engine/turnSequencer.ts`, `src/state/saveLoad.ts`

**Status:** ready-for-agent

- [ ] The damage arrives from a seeded roll and survives save and reload
- [ ] The atrium is marked while the roof is unmended, and the room sheet offers the repair
- [ ] Each unmended season costs Dignitas and is reported in the season summary
- [ ] How often it happens, its cost and its penalty are marked as placeholders
