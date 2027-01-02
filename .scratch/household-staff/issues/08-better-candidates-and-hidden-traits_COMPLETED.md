# 08 — Better candidates and hidden traits

**What to build:** Friendly leaders, good clients and army service bring better candidates. Some candidates have a trait the player cannot see. The player is told that something is not clear, and learns it in time.

**Blocked by:** 02 (Search for and hire a steward)

**Relevant files:** `src/engine/{staffEngine,traitEngine,skillEngine,turnSequencer}.ts`, `src/models/staff.ts`, `src/data/balance.ts`, `src/components/person/CharacterView.tsx`, `src/state/saveLoad.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

The skill breakdown must not give a hidden trait away, but the numbers shown must not be false either: show that something unclear is at work.

- [ ] From the same seed, a house with friendly leaders, attended clients or army service gets better candidates than one without, and the search says what helped
- [ ] A candidate with a hidden trait is always marked "something is not clear"; one without never is
- [ ] The trait comes out over time, and the season report says so
- [ ] A hidden trait has its effect from the start, and no screen names it before it is known
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

**Settled with the mockup** (`plans/v2/mockups/15-household.html`, approved 2027-01-01):

- What helped a search is named above the candidates (a friendly leader, well-kept clients, army service).
