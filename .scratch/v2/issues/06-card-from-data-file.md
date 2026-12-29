# 06 — First card from a data file, with visible odds

**What to build:** An event written as one data-only file plays in the game. Each check shows its odds and what moves them, the roll is seeded, and one choice can apply effects **and** lead to another card, with different cards for success and failure. This creates the card runner: a pure module with no React or React Native imports, which the event tool will later bundle. Ship one short event as proof.

**Blocked by:** 02 — Seeded season: the same save gives the same season; 04 — Effect checking: a mistyped effect fails the tests.

**Relevant files:** `src/models/event.ts`, `src/engine/eventEngine.ts`, `src/data/events.ts`, `src/components/shared/EventModal.tsx`, `src/components/shared/EventCard.tsx`, `plans/v2/mockups/10-event-card.html`, `.scratch/v2/spec.md` (Content format)

**Status:** ready-for-agent

- [ ] Package format holds trigger, conditions, weight, cards, choices with cost, requirement, check (base chance and modifiers), effects per outcome, image, check notes and private notes
- [ ] Card shows the odds before the choice
- [ ] Effects apply and the next card follows from the same choice
- [ ] A locked choice says why
- [ ] Reload mid-event gives the same card and the same result
- [ ] Lint covers packages: broken link, unknown token, unreachable card, loop, missing image
