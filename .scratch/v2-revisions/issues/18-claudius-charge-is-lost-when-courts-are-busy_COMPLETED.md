# 18 — The Claudian charge is lost if another trial is open

**What to build:** When the player defies Claudius while another trial is unresolved, his charge must still reach the courts afterwards.

**Blocked by:** nothing

**Relevant files:** `src/engine/secretEngine.ts` (`resolveClaudiusDefiance`), `src/engine/turnSequencer.ts` (Claudius patience countdown and demand), `src/engine/cardImpact.ts` (`codeLines`, `so-be-it`), `src/state/gameStore.ts` and `src/state/saveLoad.ts` (if the waiting charge needs a new field), `__tests__/secretEngine.test.ts`, `__tests__/cardImpact.test.ts`

**Spec:** none; found while reviewing ticket 13

**Status:** needs-triage

## The bug

With any unresolved trial, `resolveClaudiusDefiance` marks the arc secret `exposed`, clears `pendingSecretDemand` and `claudiusPatience`, and builds no trial. Its log says the charge "waits its turn", but nothing records that it is waiting. The demand only fires for a `held` secret, so the arc ends there and the player escapes the trial.

It happens both when the player chooses "So be it" and when Claudius's patience runs out at season end.

Since ticket 13 the card says "The charge is made public, but no trial follows", which describes the bug.

## Proposed fix (confirm before building)

Remember that the charge is waiting, and file it in the first season with no unresolved trial, with the same charge, seed strength and start delay as today. This changes play: a player who now escapes would face the trial.

## Also to decide

The ordinary criminal-secret defiance in `resolveSecretDemand` does much the same: with a trial open it exposes the secret and files nothing, and says "sooner or later, someone will use it". I found nothing that files a charge from an exposed secret. Fix it here too, or leave it?

## Done when

- [x] Defying Claudius during another trial leads to his trial once that one is resolved
- [x] The same holds when his patience runs out
- [x] The `so-be-it` card and the log say what happens
- [x] A save with a charge waiting loads and still files it
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

## Decided and built

- The charge waits and is filed at season end once no trial is open. Ordinary criminal secrets do the same.
- It is dropped if the accused has left the family, or the prosecutor is gone or proscribed.
- Charges already lost in existing saves stay lost.

## Still open

- Filing happens at season end only, so a prosecution the player files mid-season, after the old trial closes, delays the waiting charge again. This can be repeated.
