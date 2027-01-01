# 01 — Household mockup

**What to build:** An HTML mockup of everything new the player will see for household staff, for the design lead to review. Nothing else in this spec is built until the design lead approves it.

**Blocked by:** None — can start immediately

**Relevant files:** `plans/v2/mockups/` (`12-three-tabs.html` and `14-character-view.html` for style and for the approved staff view), `src/screens/DomusScreen.tsx`, `src/components/domus/DomusSheet.tsx`, `src/components/shared/SummaryRow.tsx`, `src/components/curia/CommandPanel.tsx`, `src/components/provinciae/MilitaryTab.tsx`, `src/utils/theme.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-human

The staff character view is already approved (characters ticket 01) and is reused, not redesigned. Save the mockup as the next number in `plans/v2/mockups/`. List anything the design lead must decide under "Please decide" in the mockup.

- [x] The Household row is shown in Domus, under Family, with and without its gold mark
- [x] The Household sheet is shown empty, partly filled and full, with five role places and the lieutenants
- [x] Searching for a role shows its cost; the candidates can be compared by skill, wage and visible traits, one of them marked "something is not clear"; all can be turned down
- [x] Hiring into a filled role asks to replace the present holder
- [x] Assigning and reassigning a tutor, bodyguard or adviser, and dismissing someone, are shown
- [x] Unpaid, about to leave, and away at war each have a clear look
- [x] A bonus is shown where it applies (skill breakdown, lesson odds, an action's odds, income), and wages in the forecast and season report
- [x] Promoting a client shows what is lost and gained
- [x] Choosing a lieutenant for a consul's post and for a governor's officer place is shown, with why a man cannot be chosen
- [x] All of it fits a normal phone size
- [x] The design lead has approved it, recorded under `## Comments`, and tickets 02 to 18 are revised for any change

## Comments

**2027-01-01, mockup ready for review.** `plans/v2/mockups/15-household.html`. Open it in a browser; the buttons beside the phone jump to each screen, and `?s=trouble` (or any screen key) links to one. **Not approved yet**, so tickets 02 to 18 stay blocked and this file is not marked complete.

To review in a fresh session: open this ticket and the mockup, and answer the points under "Please decide" in the mockup. After approval, record it here, revise tickets 02 to 18 for any change, and rename this file `_COMPLETED`.

**2027-01-01, approved by the design lead.** The points under "Please decide" are settled as drawn. Each is noted in the ticket it affects (02 to 08, 12, 16).
