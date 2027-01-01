# 18 — Omens before battle, campaign and marriage

**What to build:** The same choice comes before the other big decisions: giving battle, setting out on campaign, and a marriage.

**Blocked by:** 15, 17

**Relevant files:** `src/engine/omenEngine.ts` (from ticket 17), `src/state/gameStore.ts` (`takeTheFieldForEngagement`, `resolveEngagementAbstract`, `startCampaign`, `issueMovementOrder`, `arrangeMarriageForum`), `src/components/provinciae/{EngagementInterstitial,MilitaryTab}.tsx`, `src/screens/ProvinciaeScreen.tsx`, `src/components/forum/LeaderDetailPanel.tsx`, `.scratch/v2/campaign-spec.md`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Setting out means starting a governor's campaign, or a consul's army leaving for the first time. Later moves bring no omen.
- Battle: both ways of fighting an engagement count. Heeding puts the battle off; decide what that means for an engagement the enemy forced, and record it under `## Comments` for the design lead.
- Witnesses are those who would know: officers and the commander in the field, the couple and both houses at a marriage.

- [ ] Each of the three can bring an omen, using the system from ticket 17
- [ ] Heeding puts the action off and spends nothing
- [ ] Ignoring moves only the people who would know
- [ ] A put-off battle leaves the army and engagement in a valid state, also after a reload
- [ ] The commit message says what changes in play
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

- From ticket 15: a marriage is now made by `arrangeMarriageForum(leaderId, relativeId)` from the picker in `LeaderDetailPanel`, and the clan's partner comes from `marriageEngine.proposedPartner`. The couple are the relative and that partner; a daughter or sister leaves the house at once.
- From ticket 17: `omenFor`, `judgements`, `omenStrain`, `receiveOmen` and `answerOmen` take any key and `OmenParties`. Still candidacy-only and to be widened: `PendingOmen.action`, `omenChoices`, `gameStore`'s `omenInterrupts`, and `OmenPrompt` (mounted only in `OfficesPanel`).
