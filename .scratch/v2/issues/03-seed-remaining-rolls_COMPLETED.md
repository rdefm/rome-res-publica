# 03 — Seed all other rolls and forbid Math.random

**What to build:** Every other chance outcome in the game, whether at season end or from a player action, comes from the run seed, so reloading cannot reroll anything. A test stops unseeded randomness returning.

**Blocked by:** 02 — Seeded season: the same save gives the same season.

**Relevant files:** `specs/go-live/05-seeded-rng.md`, `src/engine/`, `src/state/gameStore.ts`, `src/data/offices.ts`, `src/data/clientNames.ts`, `src/data/epilogueText.ts`, `scripts/electionSim.ts`

**Status:** ready-for-agent

- [ ] Engine functions that roll take an RNG parameter with no default
- [ ] Mid-season player actions give the same result after reload
- [ ] Data files no longer roll; engines pick from their pools
- [ ] The election sim passes an RNG instead of replacing `Math.random`
- [ ] A guard test fails on `Math.random` in engines, data or the store, with a short commented allowlist for cosmetic uses
- [ ] Twenty idle seasons from one seed end in equal state
