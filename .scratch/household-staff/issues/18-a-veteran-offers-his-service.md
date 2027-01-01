# 18 — A veteran offers his service

**What to build:** After a campaign, a soldier who served under the player's house may come to the door and offer to serve as a lieutenant or bodyguard.

**Blocked by:** 13 (Events can use staff), 16 (Lieutenants under a consul)

**Relevant files:** `src/data/packages/`, `src/data/packages/index.ts`, `src/engine/{commandEngine,campaignEngine,castEngine}.ts`, `src/data/packages/veterans-debt.json` (for tone and to avoid a clash)

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

His record should come from the campaign he served in. Show the texts to the design lead before closing.

- [ ] The offer can only come after a campaign in which a man of the house commanded or served
- [ ] It names that campaign
- [ ] Accepting hires him with army service on his record; declining costs nothing
- [ ] It does not contradict the veterans' debt story
- [ ] The design lead has read the texts
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
