# 18 — Omens before battle, campaign and marriage

**What to build:** The same choice comes before the other big decisions: giving battle, setting out on campaign, and a marriage.

**Blocked by:** 15, 17

**Relevant files:** `src/engine/omenEngine.ts` (from ticket 17), `src/state/gameStore.ts` (`takeTheFieldForEngagement`, `resolveEngagementAbstract`, `startCampaign`, `issueMovementOrder`, `arrangeMarriageForum`), `src/components/provinciae/{EngagementInterstitial,MilitaryTab}.tsx`, `src/screens/ProvinciaeScreen.tsx`, `src/components/forum/LeaderDetailPanel.tsx`, `.scratch/v2/campaign-spec.md`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Setting out means starting a governor's campaign, or a consul's army leaving for the first time. Later moves bring no omen.
- Battle: both ways of fighting an engagement count. Heeding puts the battle off; decide what that means for an engagement the enemy forced, and record it under `## Comments` for the design lead.
- Witnesses are those who would know: officers and the commander in the field, the couple and both houses at a marriage.

- [x] Each of the three can bring an omen, using the system from ticket 17
- [x] Heeding puts the action off and spends nothing
- [x] Ignoring moves only the people who would know
- [x] A put-off battle leaves the army and engagement in a valid state, also after a reload
- [x] The commit message says what changes in play
- [x] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

- From ticket 15: a marriage is now made by `arrangeMarriageForum(leaderId, relativeId)` from the picker in `LeaderDetailPanel`, and the clan's partner comes from `marriageEngine.proposedPartner`. The couple are the relative and that partner; a daughter or sister leaves the house at once.
- From ticket 17: `omenFor`, `judgements`, `omenStrain`, `receiveOmen` and `answerOmen` take any key and `OmenParties`. Still candidacy-only and to be widened: `PendingOmen.action`, `omenChoices`, `gameStore`'s `omenInterrupts`, and `OmenPrompt` (mounted only in `OfficesPanel`).

## Comments

For the design lead:

- **Heeding a battle the enemy forced:** your army refuses battle and the two stand off. Neither army moves, nothing is lost or spent, and the enemy may attack again in a later season, which can bring a new omen. This makes a heeded omen a free escape from an attack. The alternative considered was a withdrawal to a friendly region, which risks the army shattering when there is nowhere to go.
- **Heeding your own attack:** the attack is called off and the order cleared.
- **Heeded campaign, march or marriage:** the governor's province, the consul or the relative is put off until next season, as a candidate is, so the choice cannot be retried until it passes. Confirmed by the design lead.
- **Already set out:** an army that has marched, or stands outside every region its units were raised in, draws no omen. An army that has only bounced or been driven back by a storm has not set out.
- **Witnesses in the field:** the commander and the holders of the command's officer posts; for a governor's campaign, the governor and the volunteer. A campaign that takes nobody of the house out draws no omen.
- **Family captains:** a relative who only captains a wing on the field, without an officer post, is not a witness.
- **Marriage partner:** not counted among the witnesses, since a generated partner can be neither Pious nor Impious.
