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
