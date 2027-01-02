# 14 — Unusual people offer themselves

**What to build:** Now and then an unusual person turns up and offers to serve, as an event. They are people a search would not find.

**Blocked by:** 13 (Events can use staff)

**Relevant files:** `src/data/packages/`, `src/data/packages/index.ts`, `docs/content-audit.md`, `__tests__/contentLint.test.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Write at least one for each of the five roles. Check names, origins and trades against the period, and show the texts to the design lead before closing.

- [x] Each of the five roles has at least one offer
- [x] Each person has something a searched candidate would not: a rare trait, a past or a follow-up
- [x] The player can always decline
- [x] Anything hidden about them is flagged as in a search
- [x] The design lead has read the texts
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] A save made before this ticket still loads; new save fields are in the schema
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors
