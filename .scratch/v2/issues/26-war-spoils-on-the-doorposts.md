# 26 — War spoils on the doorposts

**What to build:** A family member who wins a great victory brings home spoils, which are fixed by the door and in the atrium's alcove. They cannot be bought. They add Dignitas and help the family in elections, and stay with the house for the generations after.

**Blocked by:** 24 — Furnish a room.

**Relevant files:** `src/models/house.ts`, `src/data/houseRooms.ts`, `src/engine/floorplanEngine.ts`, `src/components/domus/RoomSheet.tsx`, `src/data/balance.ts`, `src/data/glossaryTerms.ts`, `src/engine/battle/`, `src/engine/electionEngine.ts`, `src/engine/inheritanceEngine.ts`

**Status:** ready-for-agent

- [ ] Only a victory led by a family member earns spoils, and the rule for which victories is stated
- [ ] Spoils are named for the battle and shown in the right ala and at the door
- [ ] They cannot be bought or removed, and pass to the heir
- [ ] Their Dignitas and election effects show where the player sees those figures
- [ ] The custom is checked against a source before the player-facing text is written
