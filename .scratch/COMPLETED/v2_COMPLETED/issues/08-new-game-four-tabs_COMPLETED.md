# 08 — v2 new game: two starts and four tabs

**What to build:** The player chooses the Gens Sergia (patrician, old name, faded fortunes) or the Junii Bruti (plebeian, rising), each card stating its problem, path and power. The game has four tabs: Domus, Familia, Roma, Orbis. Existing screens are regrouped inside them so every current feature stays reachable until a later ticket replaces it: family and clients under Familia; people, offices and laws under Roma; provinces and war under Orbis. The Duilia and Manlia starts leave the picker.

**Blocked by:** 01 — Remove the v1 guided tutorial.

**Relevant files:** `App.tsx`, `src/data/startDefinitions.ts`, `src/data/altFamilies.ts`, `src/data/startingFamily.ts`, `src/models/gameStart.ts`, `src/screens/`, `src/components/shared/TabBar.tsx`, `src/engine/agendaEngine.ts`, `plans/v2/mockups/06-familia.html`, `07-roma.html`, `09-orbis.html`

**Status:** resolved

- [x] Two starts, each with its own family, resources and patrician or plebeian rank
- [x] A patrician is never offered the Tribunate
- [x] Four tabs; existing deep links land in the right place
- [x] Every feature reachable before is still reachable
- [x] Starting figures for the Sergii are marked as placeholders
- [x] Historical names and claims for both families are flagged for review under Comments

## Comments

### Names and claims to review (from Claude's background knowledge, not checked against sources)

Gens Sergia
- "Marcus Sergius Silus": the Silus cognomen is, as far as I know, first attested around 200 BC, so it is early for 264 BC.
- "Lucius Sergius Silus" (son) is invented. "Aurelia" (wife, from the mockup) and "Sergia" (daughter) are placeholders.
- "An old name and faded fortunes": the Sergii's consuls and consular tribunes belong to the 5th and early 4th centuries BC.
- The card says priesthoods and one consulship are the path; no particular Sergian priesthood claim is made.

Junii Bruti
- The gens is now called Junia and "the Junii" in game (v1 said "Brutia" / "Brutii", the name of a south Italian people).
- "Marcus Brutus" for a man of 264 BC, and "Livia Brutus", "Gaius Brutus" and "Julia Brutus" for the wife and children, are v1 names that do not follow Roman naming (a daughter would be Junia; a wife keeps her own gens name). Left unchanged.
- "Plebeian, rising": descent from L. Junius Brutus, the founder of the Republic, was claimed and disputed. The game makes no such claim yet.

### Placeholders
- Sergii money, Fides, Dignitas and clan reputations are in `BALANCE.newGame.sergii`; their skills, traits and ages are in `SERGII_FAMILY`.

### Choices made
- Roma has three sections (People, Senate, Offices); laws stay inside Senate, where v1 has them. The mockup's separate Laws section is not built.
- Familia has Family and Clients. Household and Ancestors have nothing to show yet.
- The season summary is now mounted once in `App.tsx`, so it appears on whichever tab is open.
- Save version is 11 (`familyRank` added).
- War declaration, peace and command business stays in Roma's Senate section, where v1 has it; Orbis holds the map and armies.
- The "Preview locked families" toggle is gone with the locked cards, so Duilia and Manlia cannot be started from the menu.

### Follow-ups
- **Needs a decision:** the `novus-homo` laurel requires a Gens Duilia run, so it can no longer be earned.
- Deep links still do not open a particular clan leader, or preselect a candidate under Offices (both true in v1).
- Familia and Roma reuse the v1 Forum and Curia tab icons.
- The Sergii show the same family portraits as the Junii (portraits are keyed by character id).
