# 05 — Tutor

**What to build:** The player can hire a tutor and assign him to one young member of the family, then move him to another. That person's lessons take more often and they grow better.

**Blocked by:** 02 (Search for and hire a steward)

**Relevant files:** `src/data/staffRoles.ts`, `src/engine/staffEngine.ts`, `src/engine/dayEngine.ts` (`lessonOdds`), `src/engine/inheritanceEngine.ts` (`applyChildPassiveGrowth`), `src/engine/characterViewEngine.ts`, `src/data/houseFurnishings.ts` (`lesson-corner`), `src/data/packages/dom-tutor.json`, `src/components/person/PersonSheet.tsx`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

This is the first role that serves one person: build assigning and reassigning for the bodyguard and adviser too.

Agreed with the design lead on 2027-01-01: he is a learned freedman or a Greek from southern Italy, and the text treats him as a novelty. The furnishings data notes that a Greek tutor was not usual this early. The corner for lessons stays and adds to his bonus.

The event in which Philocrates offers lessons must fit a house with or without a tutor. Hiring from an event comes in ticket 13.

- [ ] He can be assigned to a young relative, and moved at any time at no cost
- [ ] The shown lesson odds name his part and match the rule
- [ ] Moving him moves the bonus from one person to the other
- [ ] The child he teaches grows better than one without him from the same seed
- [ ] When his pupil is grown or dies, he has nobody to teach and the player is told
- [ ] The tutor event does not contradict a hired tutor
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

**Settled with the mockup** (`plans/v2/mockups/15-household.html`, approved 2027-01-01):

- They can be left assigned to nobody, and are still paid.

**From ticket 02:** only the steward is in `src/data/staffRoles.ts`, so the Household sheet shows one place. Add this role's entry there to give it its place and search (`does` text, skill ranges, names, origins), and a glossary entry under the role's id.
