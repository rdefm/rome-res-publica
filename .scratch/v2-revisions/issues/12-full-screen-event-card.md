# 12 — Full-screen event card

**What to build:** Events fill the screen with large art and text, as in `plans/v2/mockups/13-event-card.html`. The player selects a choice, then confirms it.

**Blocked by:** 11

**Relevant files:** `plans/v2/mockups/13-event-card.html`, `src/components/shared/{PackageCard,EventModal,ScrollModal}.tsx`, `src/data/eventImages.ts`, `src/utils/theme.ts`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Art 300px tall, body text size 17
- [ ] An event with no real art shows a plain themed panel; no art is commissioned
- [ ] Tap selects, a confirm button commits, so scrolling cannot pick a choice
- [ ] The Dismiss button stays (the mockup omits it)
- [ ] Covers every event, city events included
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Notes from ticket 10

- `CityEventModal` shows no art. The city event packages carry the placeholder `portrait-paterfamilias`, so they need the themed panel, not that portrait.

## Notes from ticket 09

- 38 season events name art that does not exist. Their keys are in `src/data/pendingEventImages.ts`; their cards (and the tool preview) show no picture, and need the themed panel.
