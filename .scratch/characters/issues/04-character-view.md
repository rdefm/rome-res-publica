# 04 — Character view

**What to build:** Opening any relative or leader shows the approved view: portrait, name, role, age, skills, traits and status, with actions compact beneath. It replaces the family action sheet and becomes the top of the leader sheet.

**Blocked by:** 03 (01 is approved)

**Relevant files:** `plans/v2/mockups/14-character-view.html` (approved), `src/components/domus/{CharacterActionModal,CharacterCard,DomusSheet,RoomSheet}.tsx`, `src/components/forum/{LeaderDetailPanel,PersonMemory,ClanDetailZone}.tsx`, `src/components/shared/{PortraitRoundel,SkillMeter,StatBar,InfoTap,ScrollModal,DragSheet}.tsx`, `src/utils/theme.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Build what has data now: skills with breakdown, traits, the pater's strain, leaders' regard and the existing ambition text. Tickets 07, 09 and 10 fill in the rest.
- Leader-only content (favours, secrets, memories) stays below the view.
- The same component must take a member of staff later.

- [ ] Matches the approved mockup, with essentials visible without scrolling on a normal phone
- [ ] Tapping a skill shows its breakdown; tapping a trait's "i" shows what it does
- [ ] Office, posting, captivity and illness are shown
- [ ] Opens from everywhere a person can be opened today, and every action available today is still there
- [ ] A relative's view also offers "Send to the legions", doing what the War panel button does
- [ ] An ill or captive person cannot be trained, and the row says why; someone who is away still can (new rule: say so in the commit message)
- [ ] A captive relative's view offers to pay, negotiate or refuse the ransom (`payRansom`, `negotiateRansom`, `refuseRansom`), showing each cost and result; once refused (`imprisoned`) the choices go (new in play: say so in the commit message)
- [ ] House ambitions chosen by the player stay visible
- [ ] Trait icons and stats have spoken labels
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Comments

Found while mocking up (ticket 01): the store has `payRansom`, `negotiateRansom` and `refuseRansom`, but no screen calls them, so a captive relative has no choices today. 2027-01-01: the design lead decided the character view offers them (see the checklist).

## Notes from ticket 02

- The old training buttons (`CharacterActionModal.tsx`, `Train Rhetoric (N)`) still show the base skill, as training cost and caps do. Once traits change skills it will differ from the skill shown elsewhere, so the new training rows must make clear which number is which.
