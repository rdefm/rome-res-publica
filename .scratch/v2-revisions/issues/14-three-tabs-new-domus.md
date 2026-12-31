# 14 — Three tabs, with the new Domus

**What to build:** The Familia tab is gone. Domus has House, Family and Clients sections made of one-line summary rows that open sheets, as in `plans/v2/mockups/12-three-tabs.html`.

**Blocked by:** None — can start immediately

**Relevant files:** `plans/v2/mockups/12-three-tabs.html`, `App.tsx`, `src/components/shared/{TabBar,SectionTabs,AgendaTablet}.tsx`, `src/models/agenda.ts`, `src/engine/agendaEngine.ts`, `src/screens/{DomusScreen,FamiliaScreen}.tsx`, `src/components/domus/`, `src/state/gameStore.ts`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Bottom bar shows Domus, Roma, Orbis
- [ ] Everything previously in Familia and Domus is reachable in Domus
- [ ] Summary row and sheet are shared components for tickets 15 and 16
- [ ] Sections and rows that need the player show a gold dot or border
- [ ] Agenda items and navigation requests land on the right tab, section and sheet
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
