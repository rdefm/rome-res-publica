# 07 — Strain for every named person

**What to build:** All members of the player's house and all clan leaders carry strain. It rises with what they go through, eases each season, and shows in the character view. Events can depend on it and change it.

**Blocked by:** 04

**Relevant files:** `src/engine/strainEngine.ts`, `src/engine/dayEngine.ts` (`strainForecast`), `src/models/{character,clan,ledger,eventPackage}.ts`, `src/engine/{turnSequencer,reputationEngine,effectRegistry,eventEngine,packageLint,actionImpactText}.ts`, `src/data/balance.ts` (`strain`), `src/state/saveLoad.ts`, `tools/event-tool/`, `__tests__/strain.test.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Relatives: events and hard postings. Leaders: events, offices, commands and trials. Omens are added in ticket 17.
- **The pater's strain does not change.** It still follows his day's blocks, with the same forecast and warnings. The design lead considered removing this on 2027-01-01 and put it off. The new seasonal easing does not apply to him; events may change his strain.
- Only the pater's strain causes illness, death or poorer judgement.
- A leader who succeeds a dead one starts with none. An heir who becomes pater keeps his.

- [x] Strain rises from each listed source and eases each season, for a relative and a leader
- [x] Strain shows in the character view for both
- [x] An event can require a strain level and change strain, and the event tool, content check and choice-impact text handle it
- [x] The pater's strain behaves as before
- [x] Strain survives a save and reload
- [x] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

- From ticket 04: the approved mockup shows what is causing strain under the bar. Nothing records causes yet, so the character view shows only the danger rule (`Strain` in `components/person/CharacterView.tsx`). Record causes and show them, and pass `strain` for leaders.

## Done

- Decided by the design lead on 2027-01-01: a relative's hard postings are war service (an army away from Rome, a consul's command, an officer post), captivity, governing a province and an embassy. "Send to the legions" was not among them.
- Numbers are placeholders in `BALANCE.strain`.
- A relative reaching 50 or 75 strain is named in the season's headlines. Other changes are not listed in the season report; the character view shows them.
