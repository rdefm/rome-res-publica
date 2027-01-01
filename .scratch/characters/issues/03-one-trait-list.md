# 03 — One trait list, worked out live

**What to build:** The four personality words and the ten inheritable traits become one list of traits. A person holds one list, with where each trait came from. A trait changes skills only while it is held. Nobody's displayed skill changes on the day this ships.

**Blocked by:** 02

**Relevant files:** `src/data/traits.ts`, `src/models/character.ts` (`traits`, `inheritedTraits`, `CadetBranch.trait`), `src/models/clan.ts`, `src/engine/inheritanceEngine.ts` (`resolveInheritedTraits`, `applyTraitModifiers`, cadet), `src/engine/reputationEngine.ts` (`rollLeaderTrait`, `applyLeaderTraitModifiers`), `src/engine/secretEngine.ts`, `src/data/secretDefinitions.ts`, `src/engine/trialBeatEngine.ts`, `src/engine/campaignAi.ts`, `src/engine/aiScoring.ts`, `src/data/startingFamily.ts`, `src/data/startingClans.ts`, `src/state/gameStore.ts` (`loadGame`, `confirmBirthNaming`), `src/state/saveLoad.ts`, `src/components/domus/{CharacterActionModal,CharacterCard,BirthNamingModal}.tsx`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Each trait has an id, name, icon, description, effects, inheritance and the traits it excludes. Exclusion works both ways even where today's data lists it on one side only.
- Stored skills become base skills: the displayed skill minus trait changes. This applies to saves and to the starting leaders, whose skills were set by hand without their traits' changes. A base may fall outside 0–10; the displayed total must still match.
- Children's modifiers were already written into their skills at birth, so conversion subtracts them once only. Loading twice must not convert twice.
- `loadGame` converts. Raising `CURRENT_SAVE_VERSION` would refuse every existing save, so leave it at 30.
- `aiScoring.ts` and its Senate vote weights are used only by a test. Remove them; the spec does not revive them.
- Secrets, trials and campaign AI already read trait ids. They keep working from the merged list.

- [ ] Each person holds one list of traits with a source: birth, event or behaviour
- [ ] Every displayed skill is the same before and after, for a new game, an existing save, and a save loaded twice
- [ ] Gaining then losing a trait returns the skill to where it was
- [ ] Children still inherit traits, and generated leaders and cadets still get theirs
- [ ] The skill breakdown names each trait and its change
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Notes from ticket 02

- `effectiveSkill` (`src/engine/skillEngine.ts`) keeps the total between 0 and 10, so a skill above 10 now counts as 10. Event grants (`effectRegistry.skillGrant`) can still push a base above 10. Whether to cap the grant is not decided.
- `SkillPart.source` and `SkillHolder` are where traits join the breakdown.
