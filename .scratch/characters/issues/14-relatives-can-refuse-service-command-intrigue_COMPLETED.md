# 14 — Relatives can refuse: service, command and intrigue

**What to build:** The same rule covers the other things asked of a relative: serving in the legions, taking an officer's post, commanding an army, and acting as the agent in intrigue.

**Blocked by:** 13

**Relevant files:** `src/engine/requestEngine.ts` (from ticket 13), `src/state/gameStore.ts` (`petitionForPost`, `appointOfficer`, `serveInRanks`, `volunteerOfficer`, `assignArmyCommander`, `divideArmy`, `gatherIntelligence`, `discreditSecret`, `gatherTrialEvidence`), `src/components/curia/{CommandPanel,BasilicaSheet}.tsx`, `src/components/provinciae/{ArmyCard,MilitaryTab}.tsx`, `src/components/forum/{DossierPanel,LeaderDetailPanel}.tsx`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Where the player picks from several relatives, show each one's chance in the list.
- Clan leaders' kinsmen named to posts are not asked.

- [x] Each of these requests shows the chance and reasons, and can be refused
- [x] A refusal spends nothing and leaves the post, army or target as it was
- [x] Every route to the same request follows the rule
- [x] The commit message says what changes in play
- [x] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

- From ticket 09: an office, officer post, embassy or army command raises loyalty by `BALANCE.loyalty.office`. Nothing in the game appoints a governor yet; whatever does so later should raise it too. An army commander can be removed and named again for the bonus each time: the design lead has been asked whether to limit that.

## Comments

- From ticket 13: add the new requests to `engine/requestEngine.ts` and `BALANCE.requests.traits`; the four traits' descriptions name only training and office so far. Open for the design lead: a lesson from the pater (`teach-son`, `letter-son` in `dayEngine`) raises a son's skill without asking, so a Defiant son cannot refuse it.
- Built. Command and intrigue get one answer a season whatever the army or target; each officer post kind is answered on its own, as each office is. Numbers are placeholders in `BALANCE.requests`.
- Design lead's answer: battle wing captains and ambassador postings ask too. A captaincy is a `command` request; an embassy is its own, with the numbers of office, one answer a season whatever the city.
- Seen, not fixed: the "Volunteer as Captain" list on a revolt (`MilitaryTab`) offers every member of the house, children and women included.
- Design lead: leading a wing counts towards the captain's ambition, less than commanding the army (`BALANCE.loyalty.wingShare`, placeholder), once the battle is joined. It brings no command loyalty bonus and does not count towards a milestone such as holding a command.
