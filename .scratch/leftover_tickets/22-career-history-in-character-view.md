# 22 — Career history in the character view

**What to build:** The character view shows each person's career: every office they have held, and when.

**Blocked by:** None — can start immediately

**Relevant files:** `src/models/{character,clan}.ts` (`heldOffices`), `src/engine/characterViewEngine.ts`, `src/components/person/CharacterView.tsx`, `src/engine/{turnSequencer,electionEngine,commandEngine}.ts` and `src/state/gameStore.ts` (where offices are granted), `src/state/saveLoad.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

The game records which offices a person has held, but not when. Offices held before this ticket, or before the game began, are shown without a date.

- [ ] Relatives and clan leaders show each office held, with its year where known
- [ ] An office won from now on is dated, however it was granted
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
