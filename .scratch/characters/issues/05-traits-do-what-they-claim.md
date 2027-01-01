# 05 — Traits do what they claim

**What to build:** Every effect a trait's description promises really happens. Seasonal bonuses are paid and shown, and traits promised by legacy milestones and ambitions are granted. This changes live play: none of it had any effect before.

**Blocked by:** 03

**Relevant files:** `src/data/traits.ts`, `src/engine/inheritanceEngine.ts`, `src/engine/turnSequencer.ts`, `src/engine/resourceEngine.ts`, `src/models/ledger.ts`, `src/engine/legacyEngine.ts`, `src/data/legacyDefinitions.ts` (`unlocksTrait`), `src/data/ambitionDefinitions.ts` (`great_orator`), `src/components/domus/{BirthNamingModal,LegatumPanel}.tsx`, `.scratch/v2/issues/55-review-ambition-rewards-are-wired-up.md`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

Agreed with the design lead on 2027-01-01. Sizes are placeholders and belong in balance data.

| Trait | Claim today | Decision |
|---|---|---|
| Ancient Blood | Auctoritas +5; Dignitas +3 a season | Drop auctoritas; pay +3 Dignitas |
| Nobilitas | Auctoritas +4; Dignitas +5 a season | Drop auctoritas; pay +5 Dignitas |
| Father of the Senate | Auctoritas +3; Fides +5 a season | Drop auctoritas; pay +5 Fides |
| Conqueror | Imperium +3 a season | Pay +3 Imperium |
| Iron Will | Auctoritas +2 | Drop |
| Ruthless | Auctoritas −2 | Drop |

- Bonuses are paid for each living member of the player's house who holds the trait. They are not shown on leaders, for whom they do nothing.
- Three legacy milestones promise a trait and never grant it. The pater at the time receives it, once per milestone. For a save that has already passed one, grant it on load.
- Ambition rewards that name a trait grant it to the ambition's person. Note the result on v2 ticket 55.
- Build the single function that gains and loses a trait here. Ticket 06 uses it. Gaining a trait removes any it excludes, and both changes are reported.

- [ ] No trait description or naming screen mentions an effect that does not happen
- [ ] Seasonal trait bonuses are paid and appear in the forecast and season report
- [ ] Reaching a milestone grants its trait once, and the player is told
- [ ] Completing an ambition that promises a trait grants it
- [ ] Gaining a trait removes those it excludes and reports it
- [ ] The commit message says what changes in play
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
