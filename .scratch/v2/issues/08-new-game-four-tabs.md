# 08 — v2 new game: two starts and four tabs

**What to build:** The player chooses the Gens Sergia (patrician, old name, faded fortunes) or the Junii Bruti (plebeian, rising), each card stating its problem, path and power. The game has four tabs: Domus, Familia, Roma, Orbis. Existing screens are regrouped inside them so every current feature stays reachable until a later ticket replaces it: family and clients under Familia; people, offices and laws under Roma; provinces and war under Orbis. The Duilia and Manlia starts leave the picker.

**Blocked by:** 01 — Remove the v1 guided tutorial.

**Relevant files:** `App.tsx`, `src/data/startDefinitions.ts`, `src/data/altFamilies.ts`, `src/data/startingFamily.ts`, `src/models/gameStart.ts`, `src/screens/`, `src/components/shared/TabBar.tsx`, `src/engine/agendaEngine.ts`, `plans/v2/mockups/06-familia.html`, `07-roma.html`, `09-orbis.html`

**Status:** ready-for-agent

- [ ] Two starts, each with its own family, resources and patrician or plebeian rank
- [ ] A patrician is never offered the Tribunate
- [ ] Four tabs; existing deep links land in the right place
- [ ] Every feature reachable before is still reachable
- [ ] Starting figures for the Sergii are marked as placeholders
- [ ] Historical names and claims for both families are flagged for review under Comments
