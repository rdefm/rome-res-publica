# 15 — Marriage names the relative

**What to build:** Arranging a marriage with a clan asks which unmarried relative will marry. That relative can refuse, under the rule from ticket 13. The Domus marriage action, which takes 15 Fides and does nothing, is removed.

**Blocked by:** 13

**Relevant files:** `src/state/gameStore.ts` (`arrangeMarriageForum`, `arrangeMarriageDomus`), `src/components/domus/DomesticDirectivesTray.tsx`, `src/components/forum/LeaderDetailPanel.tsx`, `src/models/{character,clan}.ts`, `src/engine/{requestEngine,reputationEngine,inheritanceEngine}.ts`, `src/state/saveLoad.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Agreed with the design lead on 2027-01-01.
- The tie with the leader works as it does now. The person who marries is recorded as married and cannot marry again while that holds.
- Existing saves with a marriage tie keep it; no relative is marked.
- Not included: in-laws joining the family, and children of these marriages.

- [ ] Arranging a clan marriage asks for an adult, unmarried relative and shows each one's chance of agreement
- [ ] A refusal spends nothing
- [ ] The character view shows that the person is married and to which clan
- [ ] With no one eligible, the action says why
- [ ] The Domus marriage action is gone
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Comments

- From ticket 12: nothing yet marries a named relative, so the `marriage` act is never applied. Call `actedFor(family, relativeId, 'marriage', turn)` (`engine/ambitionActEngine.ts`) where the marriage is made.
