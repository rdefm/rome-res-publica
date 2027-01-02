# 16 — Lieutenants under a consul

**What to build:** The player can find a lieutenant, an experienced soldier in their service, and have him made military tribune or prefect in a consul's army. Other staff with army service can go too. A man away at war gives no bonus at home.

**Blocked by:** 06 (Bodyguard), 10 (Staff strain, ambitions and refusals), and v2-revisions 22 and 23

**Relevant files:** `src/engine/officerEngine.ts` (`postBarrier`, `petitionForPost`, `appointFamily`, `petitionOdds`), `src/engine/{commandEngine,staffEngine,omenEngine}.ts`, `src/models/command.ts` (`OfficerPost`), `src/data/officerPosts.ts`, `src/components/curia/CommandPanel.tsx`, `src/engine/battle/musterEngine.ts`, `__tests__/consulsCommand.test.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

A lieutenant is staff without a household role. There is no fixed number: posts and wages limit them. He is found by search like the others.

A post today belongs to a man of the family or a leader's kinsman; staff are a third kind. The service requirement is the same as for relatives.

- [x] A search can be made for a lieutenant, and several can be kept, each with a wage
- [x] He can be petitioned for under a rival consul and appointed under one of the house, as tribune or prefect, with the same odds rule as a kinsman
- [x] He can never be legate, and the screen says why; a member of staff without army service cannot take a post
- [x] His skill helps as a kinsman's would
- [x] A bodyguard who takes a post gives no bonus while away, the screens say he is away, and the bonus returns with him
- [x] A Defiant one can refuse, with odds and reasons shown
- [x] Wounds, capture and death follow the existing rules for officers, and a dead man leaves the household
- [x] The commit message says what changes in play
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] A save made before this ticket still loads; new save fields are in the schema
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

**Settled with the mockup** (`plans/v2/mockups/15-household.html`, approved 2027-01-01):

- Hiring a lieutenant sends the other candidates away. No one is replaced, as a lieutenant takes no role place.

**From ticket 12:** the mockup lets a promoted client become a lieutenant as well as take one of the five roles. Ticket 12 offers the five roles only, as lieutenants did not exist. Add the sixth choice in `components/domus/PromoteClient.tsx` and `engine/staffPromote.ts`.

- [x] A client eligible for promotion can be taken on as a lieutenant

**From ticket 06:** a bodyguard away on a post must add nothing. Leave him out in `staffAssign.attendFamily` (or `skillEngine.staffSkillBonus`), which also removes his odds in an attack. The mockup still names him in the breakdown with +0.
