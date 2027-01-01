# 15 — Disloyal staff cause trouble

**What to build:** A disloyal steward cheats the house, and a disloyal spymaster sells its secrets. The other roles bring trouble of their own. The player can find out and respond.

**Blocked by:** 03 (The steward earns, and wages are paid), 09 (Spymaster), 13 (Events can use staff)

**Relevant files:** `src/data/packages/` (`loy-quarrel.json` and the other `loy-` events for style), `src/engine/{resourceEngine,secretEngine,staffEngine,turnSequencer}.ts`, `__tests__/estranged.test.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Follow the rule for relatives: worse work from Wavering, refusals from Defiant, trouble from Estranged. A loss the player cannot see must leave a trace they can notice.

- [ ] A steward at the lowest stage takes money; the report hints that the accounts do not add up, and the player can confront him
- [ ] A spymaster at the lowest stage can give a rival a real secret about the house, and the player can find out who did it
- [ ] Tutor, bodyguard and adviser each have at least one trouble event
- [ ] Every one has a way to respond, including winning the person back or dismissing them
- [ ] Loyal staff never do any of this
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
