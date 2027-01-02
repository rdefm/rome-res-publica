# 52 — Review that legacy rewards are wired up

**What to build:** A report, not a fix. For every legacy objective, confirm that its counter advances and that each bonus and trait or asset reward takes effect in a game. Report back every one that does not.

**Blocked by:** None. Ticket 51 covers the `consular_line` counter.

**Relevant files:** `src/data/legacyDefinitions.ts`, `src/engine/legacyEngine.ts`, `src/engine/turnSequencer.ts`, `src/engine/trialEngine.ts`, `src/state/gameStore.ts`, `src/data/traits.ts`, `src/data/assetDefinitions.ts`, `src/components/domus/LegatumPanel.tsx`

**Status:** ready-for-agent

## To check

Counters: each advances from every action its description names.

- [ ] `consular_line` (see ticket 51)
- [ ] `treasury_legacy`
- [ ] `senate_voice` (votes, speeches and submitted bills)
- [ ] `survival_legacy`
- [ ] `prosecutions_won`
- [ ] `magistrates_convicted`

Rewards: each takes effect once its milestone is reached, and matches what the Legacy panel says.

- [ ] `flatBonus`: `gold`, `fides`, `lifetimeDignitas`
- [ ] `resourceMultiplier`: `gold`, `fides`, `lifetimeDignitas`
- [ ] `unlocksTrait`: `nobilitas`, `father_of_senate`, `ancient_blood`
- [ ] `unlocksAsset`: `urban_insulae` (also check whether it can be had without the milestone)

## Known before starting

From a search of the code, not reproduced by a test:

- `consular_line` never advances (ticket 51).
- `senate_voice` appears to have no call that advances it, so none of its three milestones can be reached.
- Only the `gold` and `fides` bonuses and multipliers are read, at season income. The `lifetimeDignitas` ones appear to be applied nowhere.
- Nothing appears to read `unlocksTrait`, so none of the three traits is granted.

Update from characters ticket 05:

- `unlocksTrait` is now paid to the paterfamilias (`legacyEngine.grantMilestoneTraits`; `__tests__/traitEffects.test.ts`). `father_of_senate` still cannot be reached in play, because `senate_voice` never advances.

## Report

Append under `## Comments`: one row per counter and reward, saying whether it works, with the evidence (a test or `file:line`). For each that does not, say what the player loses and suggest a fix. Do not change game behaviour; fixes go in their own tickets once the design lead has decided, since each one changes live play.

The panel words every flat bonus as "per season"; say whether that is what was meant for Dignitas.
