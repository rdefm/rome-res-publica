# 01 — Remove the v1 guided tutorial

**What to build:** A prefactor. The guided tutorial is written for the screens v2 replaces, so it goes before they change. The start menu offers no guided path, a new game starts with full agency, and nothing in the game is gated, frozen or captioned by a tutorial step. Ordinary events that only mention Philon stay. What replaces the tutorial is an open decision and is not part of this ticket.

**Blocked by:** None — can start immediately.

**Relevant files:** `src/engine/tutorialEngine.ts`, `src/engine/tutorialTargets.ts`, `src/data/tutorialScript.ts`, `src/models/tutorial.ts`, `src/data/startDefinitions.ts`, `src/models/gameStart.ts`, `src/components/shared/TutorialOverlay.tsx`, `TutorialCaption.tsx`, `TutorialDeflectionToast.tsx`, `useTutorialTarget.ts`, `src/state/gameStore.ts`, `src/state/saveLoad.ts`, `__tests__/tutorial*.test.ts`, `SITEMAP.md`, `CLAUDE.md`

**Status:** ready-for-agent

- [ ] No guided start in the picker
- [ ] Tutorial engine, data, model, components and their tests are deleted; no dead imports or store fields remain
- [ ] `SITEMAP.md` and `CLAUDE.md` no longer describe the tutorial
- [ ] `tsc` clean, full suite green
