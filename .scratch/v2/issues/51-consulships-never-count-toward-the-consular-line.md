# 51 — Consulships never count toward the Consular Line

**What to build:** Winning the consulship advances the `consular_line` legacy objective.

**Blocked by:** None.

**Relevant files:** `src/engine/turnSequencer.ts` (section 2b, election result), `src/data/legacyDefinitions.ts`, `src/engine/legacyEngine.ts`, `src/components/domus/LegatumPanel.tsx`, `__tests__/electionEngine.test.ts`

**Status:** needs-triage

## Cause

In the election-win block, `s` is replaced with `campaigning: null`, and only then tested with `if (s.campaigning === 'consul')`. The test is always false.

The order was already this way in `888454e` (2026-06-24, "Added Faction Reputation, Ambition system, Dynasty objectives"), so the objective appears never to have worked.

Found by reading the code. Not yet reproduced by a test.

## Impact on a game

This is the only call that advances `consular_line`, and an election is the only way a man of the house becomes consul. So in every run:

| Consulships | Milestone | What the player misses |
|---|---|---|
| 1 | First Among Equals | The message and the panel entry. Its +5 Dignitas is not applied anyway (see below). |
| 3 | Consular Family | Also **Fides income ×1.1 for the rest of the run**, the only gameplay number lost. |
| 7 | Ancient Nobility | The message and the panel entry. Its Dignitas and `nobilitas` trait are not applied anyway. |

The Legacy panel shows 0 Consuls produced however many the family has had. The `consul-gentis` achievement is unaffected, as it reads `highestOfficeEverHeld`.

## Suggested fix

Keep the office before it is cleared, and test that:

```ts
const wonOffice = s.campaigning;
// ...the existing state update...
if (wonOffice === 'consul') { /* unchanged */ }
```

- [ ] A test wins a consulship through `endSeason` and finds the counter at 1 (fails before the fix)
- [ ] A third consulship unlocks the milestone and raises Fides income
- [ ] Winning a lesser office leaves the counter alone

No save change is needed. Runs in progress would count only consulships won after the fix; rebuilding earlier ones is not suggested, as the record of dead men's terms is incomplete.

## Questions for the design lead

- The fix turns on a Fides bonus no run has had. Is ×1.1 at three consulships still wanted?
- Should one man's second consulship count again? The code counts every win, while the panel says "Consuls produced".

## Noticed alongside, for separate tickets

- **Legacy bonuses that are shown but never applied.** The season's income reads only the `fides` and `gold` parts of `computeLegacyBonuses`. No code applies the `lifetimeDignitas` bonuses or grants the `unlocksTrait` rewards, though the Legacy panel advertises them. This affects other objectives too.
- **The second-consulship ambition** ("Hold the Consulship a second time") uses `win_election`, which `ambitionEngine` checks the same way as `hold_office`. It may complete on a first consulship. Not investigated further.
