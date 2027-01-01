# 06 — Events give and take traits

**What to build:** Event writers can require a trait, cast a person who has one, and add or remove one. The first use is **Heavy Drinker**: −1 Rhetoric, +1 Intrigus, with events in which he causes trouble, gets into it, or can be cured.

**Blocked by:** 04, 05

**Relevant files:** `src/models/{event,eventPackage}.ts`, `src/engine/{eventEngine,castEngine,effectRegistry,effectTokens,packageLint,packageStateLint,lintRefs,cardImpact,actionImpactText}.ts`, `src/data/packages/` and its `index.ts`, `src/data/traits.ts`, `tools/event-tool/`, `plans/rome-event-writing-guide.md`, `src/models/ledger.ts`, `__tests__/{contentLint,castFollowUps,cardImpact,eventTool}.test.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Works for relatives and clan leaders.
- Ticket 05 built `traitEngine.changeTrait` (gain or lose, with exclusions) and `describeTraitChange`. The season ledger has a `traits` list: `processSeason` adds to it through `reportTraits`. A trait changed by an event choice mid-season does not reach that list yet.
- Heavy Drinker is gained here through an event. Ticket 08 adds gaining it from strain.
- New event images can go on the pending list.
- The four temperaments (aggressive, content, ambitious, cautious) exclude nothing yet, so events could give one person two opposites. Ask the design lead which pairs exclude each other. `traitEngine.traitsExclude` applies an exclusion both ways, so listing it on one side in `data/traits.ts` is enough.

- [ ] An event can require a trait, cast by trait, and add or remove a trait on a cast person
- [ ] The content check rejects an unknown trait
- [ ] The event tool and the choice-impact text handle all of these
- [ ] The design lead has said which temperaments exclude each other, and no event can give a person both of an excluded pair
- [ ] Heavy Drinker can be gained, causes trouble, and can be cured through events
- [ ] A trait gained or lost by a relative or leader is reported in the season ledger with its reason
- [ ] The character view shows where a trait came from
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
