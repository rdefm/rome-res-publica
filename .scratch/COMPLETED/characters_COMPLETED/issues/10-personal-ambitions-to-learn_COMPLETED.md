# 10 — Personal ambitions to learn

**What to build:** Each adult relative and clan leader has a personal ambition the player must find out. It goes from unknown, to hinted, to known, as they grow closer or through the pater's Intrigus.

**Blocked by:** 09

**Relevant files:** `src/models/{character,clan,ambition}.ts` (`ambition`, `ambitionIds`, `want`), `src/engine/{ambitionEngine,relationshipEngine,dinnerEngine,turnSequencer}.ts` (`wantOf`), `src/data/{startingFamily,startingClans,leaderWants,ambitionDefinitions}.ts`, `src/components/forum/PersonMemory.tsx`, `src/components/shared/DinnerSheet.tsx`, `src/components/domus/CharacterActionModal.tsx`, `src/state/{gameStore,saveLoad}.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- At most one each. It replaces the overlapping ambition fields on a person. Ambitions the player chooses for the house or the pater stay separate and always visible.
- A leader's "Wants…" line, shown to everyone today, becomes his personal ambition and is hidden until learned, at dinner too. Agreed with the design lead on 2027-01-01.
- Start the roster from the three existing ambition types and the leaders' written wants. Put the list under `## Comments` for the design lead to check.
- Each ambition needs data that says what helps it, hurts it, completes it and makes it impossible. Tickets 12 and 13 rely on this.
- Relatives are easier to read than leaders. A relative who falls to Defiant goes back one step. A leader's stays known unless it changes.
- Children gain an ambition when they come of age.
- Existing saves: every personal ambition starts unknown.

- [ ] Every adult relative and leader has at most one personal ambition
- [ ] It goes unknown, hinted, known through closeness, and through the pater's Intrigus
- [ ] Falling to Defiant takes a relative's back one step
- [ ] The view shows the current step and what would reveal more
- [ ] No screen shows an ambition the player has not learned
- [ ] The player's own ambitions are always visible
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Comments

### Roster, for the design lead to check (2027-01-01)

Agreed on 2027-01-01: knowledge moves by a seeded chance at each season's end, from closeness plus the pater's Intrigus, one step at a time. All numbers are placeholders (`BALANCE.ambitions`).

The helps, hurts, completes and impossible data is a first guess. Nothing reads it until tickets 12 and 13.

| Id | For | Wants | Helps | Hurts | Completes | Impossible |
|---|---|---|---|---|---|---|
| honour | any relative | the name of the house raised | office, command, embassy, marriage | nothing | house-dignitas 100 | nothing |
| safe-house | any relative | the house kept safe | marriage | service, command, intrigue | seasons-held 12 | death-in-house |
| own-power | man of the house | power in their own right | training, office, service, command | passed-over | holds-office consul; holds-command | age-over 60 |
| no-new-consuls | leader | new men kept out of the consulship | nothing | office | seasons-held 20 | new-man-consul |
| army-against-carthage | leader | an army to lead against Carthage | nothing | nothing | holds-command | age-over 60 |
| no-ill-omened-business | leader | no public business done on an ill-omened day | nothing | nothing | seasons-held 20 | nothing |
| first-office | leader | a first office, and men to vote for him | nothing | nothing | holds-office | nothing |
| grain-and-land | leader | grain and land for the city poor | nothing | nothing | law-passed populist | nothing |
| open-sea-lanes | leader | the sea lanes to Sicily kept open | nothing | nothing | war-ended true | war-ended false |
| quaestorship | leader | to be elected quaestor | nothing | nothing | holds-office quaestor | nothing |
| house-kept-small | leader | to see your house stay small | nothing | office, command, marriage | seasons-held 20 | house-dignitas 200 |
| public-contracts | leader | the public contracts for his friends | nothing | nothing | holds-office censor | nothing |
| a-name-in-war | leader | a war in which to win a name | nothing | nothing | holds-command | war-ended true |
| house-answering | leader | your house answering to him | marriage | nothing | bound-to-house | nothing |
| second-command | leader | a second command in the field | nothing | nothing | holds-command 2 | age-over 60 |
| aedileship | leader | the aedileship, ahead of any rival | nothing | office | holds-office aedile | nothing |
| old-families-first | leader | to keep the old families first in the Senate | nothing | office | seasons-held 20 | new-man-consul |
| friend-of-plebs | leader | a name among the plebs as their friend | nothing | nothing | law-passed populist | nothing |
| command-and-glory | leader | a command and the glory of it | nothing | nothing | holds-command | age-over 60 |
| ancestral-rites | leader | the rites and customs of the ancestors kept | nothing | nothing | seasons-held 20 | nothing |
| safe-trade | leader | safe seas and roads for trade | nothing | nothing | war-ended true | war-ended false |

Things to check:

- Relatives have only three to draw from (two for the women of the house).
- Leader successors get the one for their bias, as their "Wants" line did before.
- Hint texts are in `src/data/personalAmbitions.ts`.
- Leader bios are unchanged, and some of them suggest what a leader is after (the Cornelian patriarch is "suspicious of new men").
- "Come of age" is 18 for a child born in play, as for training. Starting relatives of 17 count as grown.
- "Personal ambition" now names the hidden want, but the pater's own tracker still says "No personal ambition set" for an ambition he chooses.
- Proscribed leaders are never read.
