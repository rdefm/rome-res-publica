# 07 — Adviser

**What to build:** The player can hire an adviser and assign them to one member of the family. They add to that person's Rhetoric, improve that person's speeches, canvassing, favours and petitions, and improve the chance to learn what others want.

**Blocked by:** 06 (Bodyguard)

**Relevant files:** `src/data/staffRoles.ts`, `src/engine/{staffEngine,skillEngine,senateDebateEngine,campaignMovesEngine,requestEngine,officerEngine,personalAmbitionEngine}.ts`, `src/components/shared/oddsText.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Political odds means speeches, canvassing, favours and petitions made by the person advised, and nothing else. Keep the direct bonus apart from the Rhetoric bonus so that both are shown.

- [ ] The skill breakdown names the adviser and the Rhetoric bonus
- [ ] Each of the four actions shows the adviser's part in its odds, and the odds match the rule
- [ ] The same action by someone not advised is unchanged
- [ ] The chance to learn an ambition is better with an adviser, and shows why
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

**Settled with the mockup** (`plans/v2/mockups/15-household.html`, approved 2027-01-01):

- They can be left assigned to nobody, and are still paid.

**From ticket 02:** only the steward is in `src/data/staffRoles.ts`, so the Household sheet shows one place. Add this role's entry there to give it its place and search (`does` text, skill ranges, names, origins), and a glossary entry under the role's id.

**From ticket 05:** assigning and reassigning is built. Give the role entry in `src/data/staffRoles.ts` a `one` (verb and infinitive) and a "nobody" `serves` line; the sheet, store action, replacement hand-over and release on death then work. Still to add: what each person would gain in `staffEngine.assignOptions` (only the tutor has a line), the effect itself in `src/engine/staffAssign.ts`, and any bar of the role's own in `assignBarrier` (captives are already barred).

**From ticket 06:** the skill-bonus route is built. Add the adviser's Rhetoric to `skillEngine.staffSkillBonus`; anyone with `assignedTo` is already carried on the person as `attendants` (`staffAssign.attendFamily`), so the breakdown and every rule pick it up. `'martial'` and `role === 'bodyguard'` are written out in `staffEngine` (`staffServes`, `martialWith`, `assignOptions`) and `HouseholdSheet`; generalise those rather than copying them.

**Settled while building (design lead, 2027-01-02):** canvassing is now a roll (3 to 9, +1 for every 2 points of the pater’s Rhetoric above 4, plus the adviser’s part), and the adviser helps learn ambitions only while advising the pater.
