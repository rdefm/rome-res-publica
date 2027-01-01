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

- [x] Arranging a clan marriage asks for an adult, unmarried relative and shows each one's chance of agreement
- [x] A refusal spends nothing
- [x] The character view shows that the person is married and to which clan
- [x] With no one eligible, the action says why
- [x] The Domus marriage action is gone
- [x] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

## Comments

- From ticket 12: nothing yet marries a named relative, so the `marriage` act is never applied. Call `actedFor(family, relativeId, 'marriage', turn)` (`engine/ambitionActEngine.ts`) where the marriage is made.

- Design lead, 2027-01-01, replacing the notes above where they differ: the clan offers a named partner, and traits shared with them raise the chance while opposite ones lower it. A son's or brother's wife joins the house; a daughter or sister leaves it. A marriage lasts until one of the two dies, not until the clan leader's tie ends. A married heir keeps his wife.
- Built. Numbers are placeholders in `BALANCE.requests.partner` and `BALANCE.marriage`. The partner has one of the four temperaments. A daughter who has left has no character view; the log records where she went. Children of sons' marriages are still not included.
- Seen, not fixed: when an unmarried heir succeeds, the old pater's wife keeps the role `spouse`, so she counts as the heir's wife and no new one is found for him.
