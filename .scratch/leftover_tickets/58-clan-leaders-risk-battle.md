# 58 — Clan leaders risk wounds and death in battle

**What to build:** The house's men and staff roll for wounds or death in every battle (`engine/battle/fates.ts`). Clan leaders do not, including rival consuls commanding their own armies. Give leaders the same risk, and decide what a leader's death in war does to offices, his command, regard and obligations. A leader's kinsman in a post is not a person in the game: decide whether his post empties.

**Blocked by:** None — can start immediately

**Relevant files:** `src/engine/battle/{fates,abstractResolver}.ts`, `src/engine/campaignResolver.ts` (`resolveEngagement`)

**Spec:** none; design lead 2027-01-02: "whenever someone is in a battle there should be a chance of them being wounded or killed"; leaders deferred to this ticket

**Status:** needs-triage

- [ ] A leader in a battle can be wounded or killed, and the player is told
- [ ] His death passes through the existing leader-death rules
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
