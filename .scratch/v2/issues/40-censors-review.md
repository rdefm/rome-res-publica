# 40 — The censors' review

**What to build:** A recurring review, about every five years, that moves a senator up the speaking order or strikes him off.

**Blocked by:** nothing. 18 (the Mamertine debate) is done, in commit 9b6ebcd.

**Relevant files:** `.scratch/v2/spec.md` (Assemblies, Senate entry and war command), `src/models/senate.ts`, `src/data/senateDebate.ts`, `src/engine/senateDebateEngine.ts`, `src/components/shared/DebateSheet.tsx`, `src/data/summonses.ts`, `src/data/startDefinitions.ts`, `src/engine/turnSequencer.ts`, `src/engine/trialEngine.ts`, `src/models/ledger.ts`, `src/components/shared/LedgerBlock.tsx`, `src/state/gameStore.ts`, `src/state/saveLoad.ts`

`src/engine/senateResponseEngine.ts` is the Senate's reaction to an unsanctioned levy. It has nothing to do with this ticket.

**Status:** ready-for-agent

- [ ] Runs from the season sequencer and reports to the ledger
- [ ] Rank can rise; scandal can strike a member off, with a warning first
- [ ] Conditions and interval are marked as placeholders
- [ ] The speaking place is saved state, and the debate screen reads it
- [ ] A house that is outside the Senate, or struck off, is not summoned to it

Enrolling the Brutii is designed in ticket 37. This review must never enrol them.

## Build on ticket 18

- `src/models/senate.ts` already holds the debate types. **Add** the seat types to it; do not replace the file.
- The player's place is fixed data today: `MAMERTINE_DEBATE.playerPlace` (41). Replace it with the saved seat's place, and remove the field. `DebateSheet` shows the number.
- The junior place stays **41**, so the debate screen and its "4–40" line still agree. Higher ranks must come before 41.
- `CURRENT_SAVE_VERSION` is 22 since ticket 18. Bump it to **23**.
- `gameStore.senateMove` is the record of the debate. Keep it separate from the seat.
- Only the `sergii` start sits in the Senate. `data/startDefinitions.ts` already stands the debate summons there; set the seat beside it.
- The glossary already has `speaking-order` and `censor`. Extend `censor` to describe the review; add no duplicate term.
- The generic summons `senate-session` still calls any *pater*, the Brutii included. Deal it, and count it, only for a seat that is a member. `__tests__/summons.test.ts` starts the Brutii and expects it, so that test changes with this.

## Recommended design

The design lead has not set these; all numbers are placeholders in `BALANCE`.

- **Saved state:** `senate: { status: 'member' | 'struck' | 'outside', rank, holderId, nextReviewTurn, scandal, warning }`. Sergii start as `member`, `junior`; Brutii as `outside`.
- **Ranks and places:** junior 41, quaestorian 30, aedilician 20, praetorian 12, consular 6, censorian 2.
- **Timing:** first review at turn 20, then every 20 turns.
- **Rising:** at a review a member moves up to the rank of the highest office he has held (`heldOffices`; dictator counts as consular). Rank never falls while he sits.
- **Scandal:** a conviction of the *pater* (`trialEngine`), or censure for heavy display (the yearly step in `turnSequencer`).
- **Warning:** given the season the scandal is seen. Winning back 15 Dignitas before the review answers it.
- **Striking off:** only at a review, only if warned at least 4 seasons earlier and not answered. A later warning carries to the next review.
- **After being struck:** he loses the seat and is enrolled again at the next review, at the junior end.
- **Succession:** the heir takes the family's seat at the junior end, without the old man's scandal or warning. A struck house stays struck until a review.
- **Ledger:** a `censors: string[]` field on `SeasonLedger`, shown by `LedgerBlock` with an `InfoTap`, and left out of the headlines so no line appears twice.

## Earlier unfinished work

A first attempt, made before ticket 18, is in the local git stash "ticket 40 censors review (WIP, parked for ticket 18)". **Use it for reference only. Do not apply or pop it:** it overwrites `models/senate.ts`, sets the save version to 22 again, and uses a junior place of 271.

- Read the changes to tracked files with `git stash show -p stash@{0}`.
- Read the new files with `git show stash@{0}^3:src/engine/censorEngine.ts` and `git show stash@{0}^3:__tests__/censorEngine.test.ts`.
- The engine and its test are worth porting, with the places above.
- It never passed the full suite: tests that build a state by hand have no `senate`, and the season tick crashed on them. Tolerate a missing seat in the engine, and give the schema a `.default()`.
- It did not do the speaking place on the debate screen or the summons rule.
