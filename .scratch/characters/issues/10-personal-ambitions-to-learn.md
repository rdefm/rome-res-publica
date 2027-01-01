# 10 — Personal ambitions to learn

**What to build:** Each adult relative and clan leader has a personal ambition the player must find out. It goes from unknown, to hinted, to known, as they grow closer or through the pater's Intrigus.

**Blocked by:** 09

**Relevant files:** `src/models/{character,clan,ambition}.ts` (`ambition`, `ambitionIds`, `want`), `src/engine/{ambitionEngine,relationshipEngine,dinnerEngine,turnSequencer}.ts` (`wantOf`), `src/data/{startingFamily,startingClans,leaderWants,ambitionDefinitions}.ts`, `src/components/forum/PersonMemory.tsx`, `src/components/shared/DinnerSheet.tsx`, `src/components/domus/CharacterActionModal.tsx`, `src/state/{gameStore,saveLoad}.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- At most one each. It replaces the overlapping ambition fields on a person. Ambitions the player chooses for the house or the pater stay separate and always visible.
- A leader's "Wants…" line, shown to everyone today, becomes his personal ambition and is hidden until learned, at dinner too. Agreed with the design lead on 2027-01-01.
- Start the roster from the three existing ambition types and the leaders' written wants. Put the list under `## Comments` for the design lead to check.
- Each ambition needs data that says what helps it, hurts it, completes it and makes it impossible. Tickets 12 and 13 rely on this.
- Relatives are easier to read than leaders. A relative who falls to Defiant goes back one step. A leader's stays known unless it changes.
- Children gain an ambition when they come of age.
- Existing saves: every personal ambition starts unknown.

- [ ] Every adult relative and leader has at most one personal ambition
- [ ] It goes unknown, hinted, known through closeness, and through the pater's Intrigus
- [ ] Falling to Defiant takes a relative's back one step
- [ ] The view shows the current step and what would reveal more
- [ ] No screen shows an ambition the player has not learned
- [ ] The player's own ambitions are always visible
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
