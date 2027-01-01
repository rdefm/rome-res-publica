# 14 — Relatives can refuse: service, command and intrigue

**What to build:** The same rule covers the other things asked of a relative: serving in the legions, taking an officer's post, commanding an army, and acting as the agent in intrigue.

**Blocked by:** 13

**Relevant files:** `src/engine/requestEngine.ts` (from ticket 13), `src/state/gameStore.ts` (`petitionForPost`, `appointOfficer`, `serveInRanks`, `volunteerOfficer`, `assignArmyCommander`, `divideArmy`, `gatherIntelligence`, `discreditSecret`, `gatherTrialEvidence`), `src/components/curia/{CommandPanel,BasilicaSheet}.tsx`, `src/components/provinciae/{ArmyCard,MilitaryTab}.tsx`, `src/components/forum/{DossierPanel,LeaderDetailPanel}.tsx`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Where the player picks from several relatives, show each one's chance in the list.
- Clan leaders' kinsmen named to posts are not asked.

- [ ] Each of these requests shows the chance and reasons, and can be refused
- [ ] A refusal spends nothing and leaves the post, army or target as it was
- [ ] Every route to the same request follows the rule
- [ ] The commit message says what changes in play
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

- From ticket 09, needs the design lead: an office won or an officer post granted raises loyalty by `BALANCE.loyalty.office`. Being made governor or ambassador, serving in the ranks and being given an army raise nothing, and could be farmed if they did without a limit. Decide which of them count as a post.
