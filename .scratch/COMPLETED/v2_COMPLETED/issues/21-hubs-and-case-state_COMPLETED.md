# 21 — Hubs and case state

**What to build:** Events can hold state and return to the same card: a hub where the player picks another lead, choices shown or locked by what has been found, and a truth rolled at the start so the same case differs between runs. The event tool must be able to show these if it exists by then.

**Blocked by:** 06 — First card from a data file, with visible odds.

**Relevant files:** the card runner, `src/models/event.ts`, content lint, `.scratch/v2/spec.md` (Content format)

**Status:** ready-for-agent

- [ ] Packages declare state variables with types and starting values
- [ ] Choices can read and change state
- [ ] Loops allowed only through hubs, and every hub has a way out
- [ ] Randomised truth is rolled once and persisted
- [ ] Lint fails on undefined state, and on any reachable state with no available choice
