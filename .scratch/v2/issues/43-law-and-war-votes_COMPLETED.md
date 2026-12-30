# 43 — Law and war votes

**What to build:** Questions go from the Senate to an assembly and are counted in the season raised. A Tribune can propose to the plebs and veto.

**Blocked by:** 39 — Standing with the voter blocks; 18 — The Mamertine debate.

**Relevant files:** `.scratch/v2/spec.md` (Assemblies, Senate entry and war command), `src/engine/warEngine.ts`, `src/data/billTemplates.ts`, `src/engine/turnSequencer.ts`

**Status:** ready-for-agent

- [x] The Senate's advice shows beside the count
- [x] War goes to the centuries, laws to the tribes, plebiscites to the plebs
- [x] A Tribune can veto before the count
- [x] The Mamertine question ends in a vote that both families take part in
- [x] A passed law applies its named effect; a failed one can be raised again the next year
- [x] A law passed against the Senate's advice lowers senators' regard for its proposer and backers

## Notes from ticket 42 (canvassing)

- The moves before a count (`campaignMovesEngine.ts`) are built for elections only and keyed by `RaceId`. Ask the design lead which of them, if any, a law or war vote gets. Questions resolve in the season raised, so there is no canvassing period.
- Yes-or-no leans: `standingEngine.standingLeans` with `voteEngine.countQuestion`; `outsiderWeight` gives a patrician's reduced weight in the plebs.
- Design lead (30 Dec 2026): a leader's regard makes them more likely to vote as asked and to speak for the player. Elections apply it through dinner odds and the speech bonus (`BALANCE.canvassing.speech`).
- An NPC Tribune already cuts support from a player bill (`turnSequencer.ts`, "7c. NPC Tribune veto"). Reconcile it with the new veto.
- The new moves panel (`components/cursus/CampaignMoves.tsx`) has not been checked on a device.
- `senateDebate.test.ts`, "a run without the debate hears the envoys as before", failed once and passed on rerun. It calls `startGame` without fixing the seed, so it looks flaky.

### Left over, with no ticket of their own

- Blackmail pledges (`leverageSecretForElection`, NPC secret demands) and the `bribeVotes` event effect only help the magistracy race, not the Tribune's.
- Exile mid-count and the capital-trial vote are on no ticket's checklist (see ticket 38's note on `stopCount`).
- Ticket 41's question is still open: should the to-do list suggest standing below an office's usual age?

## Left over from 43

- Decided 30 Dec 2026: laws, war, peace motions and treaties go to assemblies; a question gets speak, favours, bribe and omens; a veto kills it until next year; a No on the Mamertines is peace, asked again next year.
- `tribuneHostilityDebt` is raised by nothing, so `evt-tribune-veto-retaliation` cannot fire (it could not before either).
- The Senate's Vote, Speech and Filibuster coins still show on assembly questions and move the advice.
- A law carried against advice costs regard with every clan leader; the amount is a placeholder, like all of `BALANCE.assembly`.
- The new panels (`QuestionPanel`, `VoteResults`) have not been checked on a device.
- Each season's auto-injected bills are now counted at once, so their fail effects land more often than before.
