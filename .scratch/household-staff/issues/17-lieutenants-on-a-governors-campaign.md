# 17 — Lieutenants on a governor's campaign

**What to build:** A governor on campaign can take a lieutenant as his officer. The lieutenant makes the officer's decisions, earns the officer's rewards and runs the officer's risks.

**Blocked by:** 16 (Lieutenants under a consul)

**Relevant files:** `src/engine/campaignEngine.ts` (`officerCandidates`, `resolveOfficerOutcome`, `concludeCampaign`), `src/engine/{turnSequencer,orbisSummaryEngine,staffEngine}.ts`, `src/state/gameStore.ts` (`volunteerOfficer`, `resolveOfficerDecision`), `src/components/provinciae/MilitaryTab.tsx`, `__tests__/warRoom.test.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Read what v2-revisions 22 and 23 changed first: they set who leaves a campaign and when an officer is rewarded.

- [ ] Lieutenants and other staff with army service are offered beside relatives for the officer place
- [ ] His skill affects his decisions as a relative's would
- [ ] He receives the officer's rewards once, when the campaign ends
- [ ] Dead or captive, he leaves the campaign and the place is free
- [ ] He cannot serve in two places at once, and gives no bonus at home while away
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
