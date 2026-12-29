# 28 — Shrine, loom and a better shopfront

**What to build:** Three more furnishings that act on things the game already has. A finer household shrine softens the blow of an ill omen or a death in the family. A loom worked by the women of the house earns goodwill for an old-fashioned household. Improving a rented taberna raises its income but adds a small risk of fire.

**Blocked by:** 24 — Furnish a room.

**Relevant files:** `src/models/house.ts`, `src/data/houseRooms.ts`, `src/engine/floorplanEngine.ts`, `src/components/domus/RoomSheet.tsx`, `src/data/balance.ts`, `src/data/glossaryTerms.ts`, `src/data/houseBusinesses.ts`, `src/data/events.ts`, `src/engine/houseEngine.ts`, `src/engine/turnSequencer.ts`

**Status:** ready-for-agent

- [ ] Agree with the design lead what the shrine softens, naming the existing penalties, before building it
- [ ] The loom's benefit appears in the season's income
- [ ] An improved taberna earns more; a fire is a seeded event that the player is told about
- [ ] Numbers are marked as placeholders
