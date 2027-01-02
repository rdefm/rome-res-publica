# 12 — Promote a client

**What to build:** A client who has been well looked after can be taken on as household staff. The player sees what they lose and gain before agreeing.

**Blocked by:** 02 (Search for and hire a steward)

**Relevant files:** `src/engine/clientEngine.ts` (`tendClients`, `clientStanding`), `src/engine/staffEngine.ts`, `src/models/client.ts`, `src/components/domus/{ClientelaPanel,DomusSheet}.tsx`, `src/state/{gameStore,saveLoad}.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Agreed with the design lead on 2027-01-01: he is eligible after four seasons in a row without being neglected. That is four season ends with him fully attended, whether by receiving callers or by a gift. Nothing counts this today, so it needs a new field.

Provincial clients are too far off to promote, because they need no attention and would all qualify at once.

The brainstorm in `.scratch/elections/issues/01-clans-people-and-spheres-of-influence.md` may change what a client is. Read its outcome first if it is finished.

- [ ] A client not yet eligible shows how far along he is; one neglected season starts the count again
- [ ] Before agreeing, the player sees the client's bonus and vote that are lost, and the skills, wage and role gained
- [ ] He leaves the client list with his bonus, frees the client place, and starts with high loyalty
- [ ] Promoting into a filled role asks to replace the holder
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

**Settled with the mockup** (`plans/v2/mockups/15-household.html`, approved 2027-01-01):

- A promoted client can take any of the five roles or be a lieutenant, with skills set by the kind of client.
- Provincial clients cannot be promoted.
- Every client in Rome shows "2 of 4 seasons attended" on their own sheet only.

**Open for the design lead** (found in review):

- A gift only reaches a client who is waiting to be received, so after a season of receiving him no gift can keep the count going.
- The count carries over to an heir, so a client who must be received before they will stay can still be promoted.
- Settled by the design lead: grain given while the pater is captive counts. Otherwise the count is frozen.
