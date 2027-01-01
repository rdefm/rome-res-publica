# 06 — Events give and take traits

**What to build:** Event writers can require a trait, cast a person who has one, and add or remove one. The first use is **Heavy Drinker**: −1 Rhetoric, +1 Intrigus, with events in which he causes trouble, gets into it, or can be cured.

**Blocked by:** 04, 05

**Relevant files:** `src/models/{event,eventPackage}.ts`, `src/engine/{eventEngine,castEngine,effectRegistry,effectTokens,packageLint,packageStateLint,lintRefs,cardImpact,actionImpactText}.ts`, `src/data/packages/` and its `index.ts`, `src/data/traits.ts`, `tools/event-tool/`, `plans/rome-event-writing-guide.md`, `src/models/ledger.ts`, `__tests__/{contentLint,castFollowUps,cardImpact,eventTool}.test.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Works for relatives and clan leaders.
- Heavy Drinker is gained here through an event. Ticket 08 adds gaining it from strain.
- New event images can go on the pending list.

- [ ] An event can require a trait, cast by trait, and add or remove a trait on a cast person
- [ ] The content check rejects an unknown trait
- [ ] The event tool and the choice-impact text handle all of these
- [ ] Heavy Drinker can be gained, causes trouble, and can be cured through events
- [ ] A trait gained or lost by a relative or leader is reported in the season ledger with its reason
- [ ] The character view shows where a trait came from
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Notes from ticket 03

- The four temperaments (aggressive, content, ambitious, cautious) exclude nothing yet, so events could give one person two opposites. Which pairs exclude each other needs the design lead.
- `traitEngine.traitsExclude` applies exclusions both ways.
