# 02 — One effective skill behind every rule

**What to build:** Preparation with no change in play. One function gives the effective skill of a relative or leader, with a breakdown of what it is made of. Every rule and every screen that reads a skill uses it, so later tickets can change skills in one place.

**Blocked by:** None — can start immediately

**Relevant files:** `src/engine/eventEngine.ts` (`getEffectiveSkill`, which adds client and asset bonuses to event checks only), `src/engine/cardRunner.ts`, and every reader of `.skills`: `campaignAi.ts`, `campaignMovesEngine.ts`, `campaignResolver.ts`, `cityEngine.ts`, `dayEngine.ts`, `dictatorEngine.ts`, `electionEngine.ts`, `officeActionEngine.ts`, `officerEngine.ts`, `resourceEngine.ts`, `secretEngine.ts`, `senateDebateEngine.ts`, `senateResponseEngine.ts`, `trialBeatEngine.ts`, `trialEngine.ts`, `turnSequencer.ts`, `warEngine.ts`, `battle/musterEngine.ts` (all in `src/engine/`), `src/data/offices.ts`, `src/state/gameStore.ts`, and the components in `src/components/{curia,cursus,domus,forum,provinciae}/` and `src/screens/ProvinciaeScreen.tsx` that show a skill

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- At this stage the result is the base skill, kept between 0 and 10. Leave room for traits (03), loyalty (09) and staff (next spec).
- Training cost and caps, child growth and inheritance keep reading the base skill.
- Client and asset bonuses still apply only to event checks, on top of the effective skill.
- Search again for readers; the list here was taken on 2027-01-01.

- [ ] Every rule and display that reads a relative's or leader's skill uses the one function, except the base-skill uses above
- [ ] The function returns the total and its parts
- [ ] The same seed and commands give the same results as before
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
