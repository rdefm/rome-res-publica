# 17 — Review the events nothing raises

**What to build:** A decision from the design lead on nine events that can never appear in play (wire up, merge or delete), then that decision carried out.

**Blocked by:** nothing

**Relevant files:** `src/data/packages/` (the files below and `index.ts`), `src/data/codeEvents.ts` (`FORMER_EVENTS`), `__tests__/eventEngine.test.ts` (`WEIGHT_ZERO_IDS`), `__tests__/noticePackages.test.ts`, `SITEMAP.md`

**Spec:** none; found while converting events (ticket 08)

**Status:** needs-triage

## The events

All are `trigger: queued`, and no code or event effect queues them. They were already unreachable before conversion.

| Event | Title | Decision |
|---|---|---|
| `evt-gracchan-moment` | A Tribune Moves Against the Senate | |
| `evt-sacrosanctity-declared` | The Senate Reacts to Your Claim | |
| `evt-conspiracy-against-dictator` | A Conspiracy Takes Shape | |
| `evt-borrowed-name-followup` | The Name Was Never His | |
| `evt-legion-deserters-reported` | The Ranks Have Thinned | |
| `evt-legion-deserters-covered` | The Numbers Do Not Add Up | |
| `evt-rivals-agent-turned` | The Spy Offers Himself | |
| `evt-rivals-agent-failed` | The Trail Goes Cold | |
| `evt-rivals-agent-ignored` | The Suspicion Fades | |

The borrowed-name, deserter and rival-agent cards read as follow-ups to an opening choice that is not in the game, so wiring them up probably means writing that opening card.

## Also to decide

`evt-gracchan-moment`'s first three choices were written with effects that never applied (recorded in each choice's `comments`). If the event stays, should they apply?

## Done when

- [ ] Each event has a decision
- [ ] Kept events can be reached in play
- [ ] Deleted events are gone from `data/packages/`, its index and the tests
- [ ] A save holding a deleted event still loads
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
