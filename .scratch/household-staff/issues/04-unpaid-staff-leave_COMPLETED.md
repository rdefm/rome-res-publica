# 04 — Unpaid staff leave

**What to build:** When the house cannot pay everyone, the player is told who went unpaid. Those people lose loyalty. At the lowest stage a person warns that they will go, and then may leave.

**Blocked by:** 03 (The steward earns, and wages are paid)

**Relevant files:** `src/engine/{staffEngine,loyaltyEngine,turnSequencer,agendaEngine,domusSummaryEngine}.ts`, `src/models/agenda.ts`, `src/data/balance.ts`, `src/components/shared/SeasonOverlay.tsx`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

The warning must leave the player a season to respond. Nobody leaves without one.

- [x] The forecast warns when the coming wages cannot all be paid
- [x] An unpaid person loses loyalty, with the cause shown in the character view; a paid one does not
- [x] Someone about to leave is named in the season report and the agenda, and the Household row has a gold mark
- [x] Paying them in time can keep them; otherwise they may leave, and the report says so
- [x] The order in which people are paid is the same every time, and the player can see it
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] A save made before this ticket still loads; new save fields are in the schema
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

**Settled with the mockup** (`plans/v2/mockups/15-household.html`, approved 2027-01-01):

- Wages are paid longest in service first, stopping at the first person who cannot be paid.
- Missed wages are not owed later. Being paid at the next season's end is what keeps someone.

**Left by ticket 03:**

- `processSeason` step 7 pays the wages as one sum, `min(due, purse)`. Replace it with the per-person order.
- The season report hides a zero line, so "Wages paid" disappears when nothing can be paid. Say who went unpaid.
- The steward's gain is worked out before the wages are paid. Take any loyalty loss for being unpaid after that, so the report still matches the forecast.
