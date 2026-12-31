# Spec: v2 revisions

Agreed with the design lead on 2026-12-31. Tickets are in `issues/`.

Mockups (approved): `plans/v2/mockups/12-three-tabs.html`, `plans/v2/mockups/13-event-card.html`.
All their data is sample data.

## 1. Quaestor: Divert Treasury Access

- Grants +25 Asses and +4 corruption to the acting man, in place of +4 Fides. Once per season.
- Files: `src/data/offices.ts`, `src/engine/officeActionEngine.ts`, `__tests__/actionImpactText.test.ts`

## 2. Three tabs: Domus, Roma, Orbis

The Familia tab is removed. Layout as in mockup 12:

| Tab | Sections |
|---|---|
| Domus | House (floorplan, room sheets, open cases) · Family (tree, character actions, directives, legacy) · Clients (patron ladder, clientela) |
| Roma | Senate (state of the Republic, bills, laws, trials, war and peace, games and works) · Offices (cursus, elections, office actions, voter blocks folded in) · People (clans, leaders, dossiers) |
| Orbis | Map (region and city sheets) · Armies (legions, muster, officers, campaigns) · Holdings (cities, assets, governorships, diplomacy) |

- A section is a list of one-line summary rows; tapping one opens a sheet with the full panel.
- A section or row that needs the player gets a gold dot or border.
- Nothing available today is dropped.
- Files: `App.tsx`, `src/components/shared/TabBar.tsx`, `src/models/agenda.ts`, `src/screens/`,
  `src/engine/agendaEngine.ts`

## 3. Senate as a time block

- One midday block, "Attend the Senate", allows action on every bill that season.
- Covers vote, speech, filibuster and backing yes or no. Fides costs still apply.
- Proposing a bill and the Tribune's veto do not need the block.
- Without the block, bills resolve without the player's input.
- Files: `src/data/dayBlocks.ts`, `src/models/day.ts`, `src/engine/dayEngine.ts`,
  `src/state/gameStore.ts` (`voteBill`, `speechBill`, `filibusterBill`, `setQuestionSide`),
  `src/state/saveLoad.ts`, `src/components/curia/`

## 4. Vote count animation

- Plays at season end, as in mockup 12.
- Centuries and tribes count block by block and stop when one side has a majority.
- Tap to skip. Ends on Carried or Rejected with what that changes.
- Senate-only bills keep today's rule (a support score). The animation only presents the result;
  the senator groups in the mockup are invented.
- Files: `src/engine/voteEngine.ts` (`QuestionCount` already records the steps), `src/models/vote.ts`,
  `src/data/voteBlocks.ts`

## 5. Bills show their impact

- Every active bill states "If it passes" and "If it fails" in plain words, including ongoing effects.
- Files: `src/components/curia/BillCard.tsx`, `BillDetailModal.tsx`, `src/engine/actionImpactText.ts`,
  `src/data/billTemplates.ts`

## 6. Go over the accounts

- Replaces the flat +10 Asses with a bonus on that season's Asses income:
  10% + 1.5% per point of Rhetoric + 1.5% per point of Intrigus (the pater's skills), 10% to 40%.
- Assumed: the letter version used away from Rome works the same way.
- Files: `src/engine/dayEngine.ts`, `src/engine/resourceEngine.ts`, `src/engine/turnSequencer.ts`,
  `src/data/balance.ts`

## 7. All events editable in the event tool

- Convert every event written in TypeScript to a JSON package, city events included.
- Where consequences depend on code (for example "The Price of Silence"), text and choices are
  editable and the consequences stay in code.
- Files: `src/data/{events,cadetEvents,claudiusArc,compromisingEvents,secretEvents,successionEvents,warEvents,cityEvents}.ts`,
  `src/data/eventPools.ts`, `src/data/packages/`, `src/engine/{cardRunner,packageLint,eventEngine}.ts`,
  `tools/event-tool/`

## 8. Event cards show costs and effects

- Every choice shows, before it is taken: cost (Fides, Asses, favours), success odds and why, and the
  effects of both success and failure. An unaffordable choice is disabled and says why.
- Effects include clients gained, favours owed and regard. Delayed follow-ups are only hinted at.
- The result screen lists what changed.
- Files: `src/components/shared/{EventCard,PackageCard,EventModal}.tsx`,
  `src/components/provinciae/CityEventModal.tsx`, `src/engine/actionImpactText.ts`

## 9. Event card redesign

- As in mockup 13: full screen, art 300px tall, body text 17, green gains and red losses, tap to
  select then confirm.
- An event with no real art shows a plain themed panel. No art is commissioned in this work.
- The Dismiss button stays, although mockup 13 omits it.
- Old fixed skill checks (skill meets the number) keep their behaviour; cards say "Will succeed" or "Will fail".
- Files: as for 8, plus `src/data/eventImages.ts`, `src/utils/theme.ts`

## Suggested order

1, 5 and 6 stand alone. 3 before 4. 7 before 8 and 9 (one card model to build against).
2 is independent but touches many screens.
