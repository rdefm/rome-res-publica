# 01 — Household mockup

**What to build:** An HTML mockup of everything new the player will see for household staff, for the design lead to review. Nothing else in this spec is built until the design lead approves it.

**Blocked by:** None — can start immediately

**Relevant files:** `plans/v2/mockups/` (`12-three-tabs.html` and `14-character-view.html` for style and for the approved staff view), `src/screens/DomusScreen.tsx`, `src/components/domus/DomusSheet.tsx`, `src/components/shared/SummaryRow.tsx`, `src/components/curia/CommandPanel.tsx`, `src/components/provinciae/MilitaryTab.tsx`, `src/utils/theme.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

The staff character view is already approved (characters ticket 01) and is reused, not redesigned. Save the mockup as the next number in `plans/v2/mockups/`. List anything the design lead must decide under "Please decide" in the mockup.

- [ ] The Household row is shown in Domus, under Family, with and without its gold mark
- [ ] The Household sheet is shown empty, partly filled and full, with five role places and the lieutenants
- [ ] Searching for a role shows its cost; the candidates can be compared by skill, wage and visible traits, one of them marked "something is not clear"; all can be turned down
- [ ] Hiring into a filled role asks to replace the present holder
- [ ] Assigning and reassigning a tutor, bodyguard or adviser, and dismissing someone, are shown
- [ ] Unpaid, about to leave, and away at war each have a clear look
- [ ] A bonus is shown where it applies (skill breakdown, lesson odds, an action's odds, income), and wages in the forecast and season report
- [ ] Promoting a client shows what is lost and gained
- [ ] Choosing a lieutenant for a consul's post and for a governor's officer place is shown, with why a man cannot be chosen
- [ ] All of it fits a normal phone size
- [ ] The design lead has approved it, recorded under `## Comments`, and tickets 02 to 18 are revised for any change
