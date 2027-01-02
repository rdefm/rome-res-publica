# 21 — The old paterfamilias's widow is not the heir's wife

**What to build:** When an unmarried heir takes over, their predecessor's widow stays in the house as a widow. The new paterfamilias has no wife, so one can be found for them.

**Blocked by:** none

**Relevant files:** `src/engine/inheritanceEngine.ts` (`applySuccession`, `needsSpouse`, `isBirthEligible`, `getHeirOrder`), `src/engine/turnSequencer.ts` (step 16c, remarriage), `src/engine/marriageEngine.ts` (`marriageLine`), `__tests__/marriage.test.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

Found while building ticket 15; older than that ticket. `applySuccession` changes only the heir's role, so the widow keeps the role `spouse`. The game then treats her as the new paterfamilias's wife: births come from the two of them while she is 45 or younger, and `needsSpouse` is false for as long as she lives. She is often the heir's own mother.

- Ticket 15 already does this for a married heir: their wife takes the role `spouse` and the widow takes the role `wife` (a woman married into the house). This ticket covers the unmarried heir.
- The role `wife` is left out of `getHeirOrder` and of the regency's fallback to the eldest adult. A widow given that role must still be regent for a minor heir, as now: `applySuccession` looks for a `spouse` first.
- Ask the design lead whether the widow should still be offered as an heir. Today she is, as `spouse`; with the role `wife` she is not, which is how ticket 15 leaves the widow of a married heir's predecessor.
- Ask the design lead what to do with saves already in this state. A save does not record whose wife a `spouse` was.

- [ ] After an unmarried heir takes over, no one holds the role `spouse`, and a wife can be found for them by the usual seasonal roll
- [ ] No children are born to the heir and the widow
- [ ] A widow is still regent for a minor heir
- [ ] The design lead has decided the heir and old-save questions, and they work that way
- [ ] The commit message says what changes in play
- [ ] A save made before this ticket still loads; the save version is not raised
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
