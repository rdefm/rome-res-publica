# 10 — Staff strain, ambitions and refusals

**What to build:** Staff are people like relatives: they gain strain and the traits it leads to, and have a personal ambition the player can learn and help. Defiant staff can refuse a request.

**Blocked by:** 05 (Tutor)

**Relevant files:** `src/engine/{strainEngine,behaviourEngine,traitEngine,personalAmbitionEngine,ambitionActEngine,turnSequencer,staffEngine,characterViewEngine}.ts`, `src/data/personalAmbitions.ts`, `src/components/person/{PersonAmbition,PersonSheet}.tsx`, `src/components/shared/{AgreementNote.tsx,useReply.ts}`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Use the systems relatives already have, not copies of them. Staff strain follows the relatives' trait rules and causes no illness.

Agreed with the design lead on 2027-01-01: Defiant staff may refuse a change of whom they serve, and a military post (ticket 16). They cannot refuse dismissal.

- [ ] Strain rises and eases for staff, and long heavy strain warns first and then leads to drink
- [ ] A member of staff has at most one ambition, which goes from unknown to hinted to known by each existing route, including a block spent
- [ ] Ambitions offered to staff are ones the game lets them achieve or lets the player help
- [ ] Helping or blocking an ambition changes their loyalty
- [ ] A Defiant one can refuse to be moved: the odds and reasons are shown, nothing is spent, and the answer stands for the season
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

**Left by ticket 04:** staff loyalty lost to unpaid wages (20 a season, placeholder) comes back at 5 a paid season (placeholder; design lead asked for a steady gain "for now"). Revisit the rate, or replace it, once ambitions and refusals move loyalty too.

**Decided with the user while building:** strain moves by a random roll each season, more when unpaid; a gift (no limit) and time off ease it; time off costs what they bring for the season; four new staff ambitions; paid loyalty stays 5.

**Open, needs a design decision:** time off is nearly free if given just before ending a season, once a bodyguard, adviser or spymaster has already helped with that season's actions.

