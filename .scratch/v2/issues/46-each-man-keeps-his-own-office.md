# 46 — Each man of the house keeps his own office

**What to build:** The house has one office slot, so a son winning a quaestorship while the pater is consul replaces the consulship. Each man of the house holds his own office, with its own term. The single slot may stay alongside for code that has not moved yet (tickets 47 and 48).

**Blocked by:** None — can start immediately.

**Relevant files:** `src/models/character.ts`, `src/state/gameStore.ts`, `src/state/saveLoad.ts`, `src/engine/turnSequencer.ts` (election win, term tick), `src/engine/commandEngine.ts` (`sittingConsuls`), `src/engine/inheritanceEngine.ts`, `src/engine/officeStatus.ts`, `src/components/cursus/`, `src/screens/CursusScreen.tsx`

**Status:** ready-for-agent

- [ ] A son can win an office while the pater holds another, and both stand
- [ ] Each term runs and ends on its own
- [ ] The consulship and its command follow the man who won it
- [ ] The office cards and candidate header show each man's own office
- [ ] A man already in office cannot stand for another; the others still can
- [ ] A dead man's office does not pass to his heir
- [ ] Saves keep the offices

## Notes from ticket 44

- `officeHolderId` says who holds `currentOffice`; `campaigningCharacterId` is only who last stood.
- `Character.officeId` is written by the Tribune path only. Check what reads it before reusing it.
- A consul keeps his seat while his command runs, after his office term has ticked out.
