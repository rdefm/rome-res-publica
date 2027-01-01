# 17 — An omen before a candidacy

**What to build:** When the player commits to a candidacy, an omen sometimes appears, good or ill. The player heeds it or ignores it, seeing what it costs and who will mind. **Pious** and **Impious** people judge the choice.

**Blocked by:** 06, 07, 09

**Relevant files:** new `src/engine/omenEngine.ts`, `src/state/gameStore.ts` (`declareCampaign`, `declareFamilyCampaign`, `declareTribuneCandidate`), `src/data/{traits,startingClans,houseFurnishings,balance}.ts`, `src/engine/houseEngine.ts`, `src/components/cursus/{OfficeCard,OfficesPanel}.tsx`, `src/components/shared/EventScreen.tsx`, `src/engine/campaignMovesEngine.ts` (`nameOmen`, separate and unchanged)

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Heeding an ill omen puts the candidacy off and spends nothing. Ignoring it goes ahead. The omen does not change the odds of winning.
- Ignoring an ill omen costs loyalty or regard with Pious people who would know of it; Impious people think better of it. Heeding does the reverse for the Impious. A good omen pleases the Pious.
- A Pious person who goes against an omen, or receives an ill one, gains strain.
- A shrine with the misfortune reduction takes the same share (half today) off strain from ill omens, and its text says so.
- Pious and Impious exclude each other. Ap. Claudius Pulcher starts Impious, in new games only.
- Use the run's seed. Trying again in the same season must not reroll the omen.
- Naming an ill omen to put off a count keeps its own rules.
- Build it so ticket 18 and "an omen before battle" in the v2 campaign spec use the same system.

- [ ] A candidacy for the pater or a relative can bring a good or ill omen
- [ ] The choice shows what heeding costs and who will mind
- [ ] Heeding puts the candidacy off with nothing spent; ignoring moves a Pious witness and not a neutral one
- [ ] Strain from an ill omen follows the rule, and a finer shrine lowers it
- [ ] Pious and Impious can be held by relatives and leaders, never together
- [ ] The commit message says what changes in play
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

- From ticket 07: give strain with the `strain:who:±N` effect token or `strainEngine.changeStrain`, which also records the cause the character view shows.

## Comments

- Decided with the design lead: a candidacy omen is known to grown relatives in the house and every clan leader.
- Open for the design lead: after heeding, the same man can be put forward again that season; the same omen returns and can then be ignored, and both answers are judged. Should heeding instead bar the candidacy until next season?
- Pious and Impious are not inherited. New successor leaders can roll either. Until ticket 19, or an event that grants it, Pious is otherwise rare.
