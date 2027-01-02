# 13 — Events can use staff

**What to build:** An event writer can require that a role is filled or empty, cast a member of staff by role, loyalty stage or trait, and hire, dismiss or change one.

**Blocked by:** 10 (Staff strain, ambitions and refusals)

**Relevant files:** `src/engine/{castEngine,eventEngine,effectRegistry,effectTokens,packageLint,packageStateLint,lintRefs,actionImpactText,cardImpact,cardRunner}.ts`, `src/models/eventPackage.ts`, `tools/event-tool/`, `src/data/packages/dom-tutor.json`, `__tests__/{contentLint,eventTool,castFollowUps,actionImpactText}.test.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Prove it on a real event: engaging the tutor in the existing tutor event can now hire him.

- [x] Each new condition, casting rule and effect works in play from a fixed seed
- [x] An event whose cast member has left or died does not go on with them
- [x] Hiring into a filled role says who is replaced before the player chooses
- [x] The choice-impact text, content check and event tool handle all of them
- [x] Engaging the tutor in his event puts him in the household
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] A save made before this ticket still loads; new save fields are in the schema
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

**From ticket 06:** the store refreshes each relative's `attendants` on every write. An effect that hires, dismisses or changes staff and then reads a relative's skill in the same pass, before the write, must call `staffAssign.attendFamily` itself.

**From ticket 08:** the spec also has a hidden trait (`HeldTrait.hidden`) come out through an event. Nothing does that yet: a staff effect that reveals one belongs here. Casting or naming staff traits in event text must skip hidden ones (`traitEngine.knownTraits`).
