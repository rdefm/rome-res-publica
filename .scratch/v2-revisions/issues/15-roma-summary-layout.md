# 15 — Roma summary layout

**What to build:** Roma has Senate, Offices and People sections in the summary-row style of `plans/v2/mockups/12-three-tabs.html`, with voter blocks folded into Offices.

**Blocked by:** 04, 14

**Relevant files:** `plans/v2/mockups/12-three-tabs.html`, `src/screens/{RomaScreen,CuriaScreen,CursusScreen,ForumScreen,VotersScreen}.tsx`, `src/components/{curia,cursus,forum}/`, `src/models/agenda.ts`, `src/engine/agendaEngine.ts`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Three sections; no separate Voters section
- [ ] Nothing available today is dropped
- [ ] Active bills stay directly visible in Senate, not behind a row
- [ ] Agenda navigation still lands on the right place
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Notes from ticket 04

- Vote, speech and filibuster are for senators who chose "Attend the Senate" (`dayEngine.senateClosed` gives the reason). Backing a side and the moves on a question also open to non-senators who chose "Attend the assembly" (`dayEngine.questionClosed`; patricians are shut out of plebiscites). Keep the disabled controls and both reasons in the new layout.
- A house outside the Senate has no Senate actions at all, so its bill rows and dots should point to the assembly.
- The Senate section's gold dot and any bill agenda item (`agendaEngine`, e.g. a bill about to expire) should not ask for an action the player cannot take this season without saying how to open it.
- The disabled coins, the side buttons and the midday card's "this midday is spent" line have not been seen on screen. Check them when this layout is built.
