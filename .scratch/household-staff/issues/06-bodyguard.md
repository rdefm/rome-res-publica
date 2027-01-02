# 06 — Bodyguard

**What to build:** The player can hire a bodyguard and assign him to one member of the family. He adds to that person's Martial wherever it counts, and makes an attack on them less likely to succeed.

**Blocked by:** 05 (Tutor)

**Relevant files:** `src/engine/{skillEngine,staffEngine,cardRunner,eventEngine,packageLint,characterViewEngine}.ts`, `src/models/eventPackage.ts`, `src/data/packages/assassination-attempt.json`, `src/data/staffRoles.ts`, `tools/event-tool/`, `__tests__/{skillEngine,cardRunner,contentLint}.test.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

First skill bonus from staff. About sixty places call `effectiveSkill` with only the person, so the bonus must be reachable from the person served, and must never be out of date when the bodyguard's loyalty, traits or assignment change. Settle this first; the adviser and spymaster use the same route.

An event marks itself as an attack on a person. The assassination attempt on an overstaying dictator is the only one today. Its checks are on the pater's skills and its harm is to Dignitas and the Republic, not to his life. Do not add a chance of death.

- [ ] The skill breakdown names the bodyguard and his bonus, and every rule that reads Martial gets it
- [ ] The total still stays between 0 and 10
- [ ] Moving, dismissing or losing him removes the bonus at once
- [ ] The bonus falls when his loyalty falls a stage
- [ ] An event can be marked as an attack; the content check and event tool handle it
- [ ] In the assassination attempt, a pater with a bodyguard has better odds, shown with the reason; a bodyguard serving someone else changes nothing
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

**Settled with the mockup** (`plans/v2/mockups/15-household.html`, approved 2027-01-01):

- They can be left assigned to nobody, and are still paid.

**From ticket 02:** only the steward is in `src/data/staffRoles.ts`, so the Household sheet shows one place. Add this role's entry there to give it its place and search (`does` text, skill ranges, names, origins), and a glossary entry under the role's id.

**From ticket 05:** assigning and reassigning is built. Give the role entry in `src/data/staffRoles.ts` a `one` (verb and infinitive) and a "nobody" `serves` line; the sheet, store action, replacement hand-over and release on death then work. Still to add: what each person would gain in `staffEngine.assignOptions` (only the tutor has a line), the effect itself in `src/engine/staffAssign.ts`, and any bar of the role's own in `assignBarrier` (captives are already barred).
