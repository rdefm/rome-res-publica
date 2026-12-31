# 54 — "Renewed Imperium" should need a second consulship

**What to build:** The family ambition "Hold the Consulship a second time" completes only when the family wins a consulship that is at least its second. It never completes on a first one, or merely because a consul of the house is in office.

**Blocked by:** None. Ticket 51 (the consulship count) is done.

**Relevant files:** `src/data/ambitionDefinitions.ts` (`second_consul`), `src/engine/ambitionEngine.ts` (`checkCondition`, `tickAmbitions`), `src/models/ambition.ts`, `src/engine/turnSequencer.ts` (election result, then the ambition tick), `src/state/gameStore.ts` (`selectAmbition`)

**Status:** ready-for-agent

## Cause

Its `win_election` condition is checked the same way as `hold_office`: does any man of the house hold the consulship now? So it can be picked before any consulship and completes on the first, or picked while a consul is in office and completes at the next season end.

Found by reading the code. Not yet reproduced by a test.

## Decided (design lead, 31 Dec 2026)

"A second time" means the family's second consulship ever, won after the ambition was picked. One man's second consulship counts, as does another man of the house's first.

- A family with no consulship yet needs to win two.
- A family with one or more already needs to win one more.

The `consular_line` legacy counter records every win. In runs begun before ticket 51 it misses earlier consulships; do not rebuild them.

- [ ] A first consulship does not complete the ambition (fails before the fix)
- [ ] A consul already in office when it is picked does not complete it
- [ ] Winning the family's second consulship completes it and pays the reward once
- [ ] With an earlier consulship on record, the next one won completes it
- [ ] "Hold the Consulship" (first time) and the office-path ambitions behave as before
- [ ] An ambition already active in a save loads and follows the new rule
