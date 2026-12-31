# 13 — Event cards show costs, odds and effects

**What to build:** Before choosing, the player sees what each choice costs, its chance and why, and what success and failure do. A result screen then lists what changed. See `plans/v2/mockups/13-event-card.html`.

**Blocked by:** 03, 12

**Relevant files:** `plans/v2/mockups/13-event-card.html`, `src/components/shared/PackageCard.tsx`, `src/engine/actionImpactText.ts`, `src/engine/cardRunner.ts`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Costs in Fides, Asses and favours are shown; an unaffordable choice is disabled and says why
- [ ] Percentage checks show the odds and their parts; fixed checks say "Will succeed" or "Will fail" with skill and number needed
- [ ] Success and failure effects are listed in plain words (clients, favours, regard included), gains green and losses red
- [ ] Effects decided in code are described, not left blank
- [ ] Delayed follow-ups are only hinted at
- [ ] The result screen lists what changed
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Notes from ticket 04

- A choice that backs a side on a question (`raiseMamertineQuestion`) does so without "Attend the Senate". Its effect text should say which side it backs.

## Notes from ticket 12

- Cards share `EventScreen` (layout and confirm button) and `EventChoice` (one choice). `CityEventModal` uses both.
- City choices show only `skill ≥ number`, not "Will succeed" or "Will fail". `viewCard` is called there without the governor or ambassador as roller, so its odds are for the wrong man; fix that before showing them.
- Dismiss stays on the result screen, under Continue. Pressing it discards the choice: nothing is applied (behaviour from before ticket 12).
