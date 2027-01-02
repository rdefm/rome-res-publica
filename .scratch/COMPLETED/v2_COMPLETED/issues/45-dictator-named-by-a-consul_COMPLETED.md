# 45 — A consul names the Dictator

**What to build:** Take the dictatorship out of elections. In an emergency a consul names a Dictator, normally on the Senate's advice.

**Blocked by:** 44 — Consuls command, officers petition.

**Relevant files:** `src/data/offices.ts` (`dictator`), `src/engine/electionEngine.ts` (`buildElection`), `src/engine/officeStatus.ts`, `src/components/cursus/OfficeCard.tsx`, `src/engine/turnSequencer.ts` (term and overstay), `src/engine/crisisEngine.ts`, `src/data/glossaryTerms.ts`

**Status:** done

- [x] The dictatorship cannot be campaigned for, and no assembly counts it
- [x] A consul names the Dictator, only in an emergency
- [x] A player consul chooses whom to name; otherwise an NPC consul may name the player or a family member
- [x] The term, the Dictator's actions and the overstay consequences work as they do now

## History (checked 30 Dec 2026)

- In the First Punic War a consul named the Dictator. In 249 BC Claudius Pulcher named his freedman Glicia; the Senate forced him out and Atilius Caiatinus replaced him.
- Some were named for one job, such as holding elections.
- Not checked: the first Dictator chosen by popular vote is said to be Fabius in 217 BC, after the war.

## Decide before building

- What counts as an emergency. The office text says "Only available when crisis > 70", but nothing enforces it: since ticket 41 it is an ordinary election in the centuries for anyone who has been consul.
- What decides whether the player is named (regard, favours, service, martial skill?).
- Whether Dictators named only to hold elections are in the game.
- The vigintivirate stays elected by the tribes (decided 30 Dec 2026), a simplification of the minor boards.

## Notes from ticket 42 (canvassing)

- While the dictatorship can still be declared as a campaign it also gets canvassing and every move before the count (`campaignMovesEngine.runningRace`). Removing it from elections removes those too.
- `officeStatus.getOfficeStatus` now also takes `tribuneCandidateId`: no man stands in two races.

## Notes from ticket 43 (law and war votes)

- "Normally on the Senate's advice": `assemblyEngine.senateAdvice` reads a bill's support as the Senate's advice; a `vote: 'senate'` bill stays with the Senate.
- A measure the player backs can be vetoed by an enemy's Tribune (`vetoEngine.npcVeto`). Decide whether naming a Dictator is exempt (believed to be beyond a Tribune's veto; not checked).

## Decided (30 Dec 2026)

- Emergency: any crisis track above 70.
- An NPC consul names by merit (martial, plus Dignitas or clan influence), tilted by regard for the house. Former consuls only. Weights in `BALANCE.dictator` are first-pass.
- Refuse to Resign unlocks once the emergency passes during the term (it was unreachable before).
- No Dictators named only to hold elections.

## Left open

- A consul of the house cannot name a man of the house while he holds the single office slot (ticket 46).
- While a Dictator overstays no one else can be named, and only fleeing the assassination attempt ends it, even across a succession.
- Emergency Crisis Resolution is always blocked: its gate needs `crisisResolutionUsedThisTerm` to be `false` and nothing sets it.
- `dictatorTrialSuspension` is never cleared when the term ends.
