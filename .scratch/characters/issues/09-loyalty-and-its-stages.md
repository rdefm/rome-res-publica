# 09 — Loyalty and its stages

**What to build:** Each member of the house except the pater has loyalty to him, from 0 to 100, in four stages: Loyal, Wavering, Defiant, Estranged. The character view shows the stage and what recently changed it. From Wavering down, a person does worse at everything.

**Blocked by:** 04

**Relevant files:** `src/models/character.ts` (`familyTrust`, `relationship`), `src/engine/inheritanceEngine.ts` (`applySuccession`), `src/engine/trialEngine.ts` (`OUTCOME_CONSEQUENCES`), `src/engine/turnSequencer.ts` (ambition expiry), `src/models/ambition.ts`, `src/engine/{effectRegistry,eventEngine,packageLint,actionImpactText,dayEngine,officerEngine,commandEngine}.ts`, `src/data/{balance,startingFamily}.ts`, `src/state/{gameStore,saveLoad}.ts`, `src/components/shared/DebugPanel.tsx`, `src/components/domus/DomesticDirectivesTray.tsx`, `tools/event-tool/`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

Loyalty replaces family trust; the unused family relationship score is folded in. Existing trust values carry over. Today trust only ever changes for the pater himself, so these rules are new. Agreed with the design lead on 2027-01-01:

- **A change affects only the person involved.** The exception is an execution after a trial: every other member of the house loses loyalty.
- An heir passed over when another is named loses loyalty. The heir named does not, unlike today. Everyone else keeps what they have.
- An expired ambition's loyalty penalty falls on the person whose ambition it was, and on nobody if it was the pater's or the house's. No ambition has such a penalty today.
- Everyday sources: a lesson raises the son's loyalty; an office or post granted or won raises the person's. Ambitions follow in ticket 12 and choice events in ticket 16.

Clan leaders keep regard and get no loyalty. Defiant and Estranged take their own effects in tickets 13 and 16. The adoption directive says "Family trust suffers" and does no such thing: correct its text.

- [ ] Every relative shows loyalty, stage and latest causes; the pater shows none
- [ ] A Wavering governor, candidate and agent each do worse than a Loyal one from the same seed
- [ ] The skill breakdown names the loyalty penalty
- [ ] Each rule above changes the loyalty of exactly the people it names
- [ ] An event can require a loyalty stage and change loyalty, and the event tool, content check and choice-impact text handle it
- [ ] An existing save loads with its trust as loyalty
- [ ] The commit message says what changes in play
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

- From ticket 04: the approved mockup shows the latest causes on the loyalty or regard bar. The character view has no causes for a leader's regard, because nothing records them. Build the causes line for both.
