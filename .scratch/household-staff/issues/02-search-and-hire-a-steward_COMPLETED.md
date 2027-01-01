# 02 — Search for and hire a steward

**What to build:** The player spends a block and money to search for a steward, compares a few candidates, and hires one or turns them all down. The steward then has a place in the Household sheet and opens in the character view. The player can replace or dismiss him. He does not improve income yet, and no wage is taken yet.

**Blocked by:** 01 (Household mockup)

**Relevant files:** new `src/models/staff.ts`, `src/data/staffRoles.ts`, `src/engine/staffEngine.ts` and `__tests__/staffEngine.test.ts`; `src/engine/{dayEngine,domusSummaryEngine,characterViewEngine,skillEngine,loyaltyEngine}.ts`, `src/models/{agenda,day,character}.ts`, `src/data/{dayBlocks,balance,glossaryTerms}.ts`, `src/screens/DomusScreen.tsx`, `src/components/domus/DomusSheet.tsx`, `src/components/person/{CharacterView,PersonSheet}.tsx`, `src/state/{gameStore,saveLoad}.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Agreed with the design lead on 2027-01-01: candidates leave at the season's end, and searches have no limit beyond blocks and money. Do not add one.

Build the person, the role list and the search so that the other roles are added as data. Staff use the same traits and loyalty stages as relatives.

- [x] Searching costs a block and money and gives a small set of candidates, the same ones from the same seed
- [x] Candidates show skills, wage and traits, and are gone after the season's end
- [x] All can be turned down; hiring into a filled role asks first, then replaces the holder
- [x] Candidates waiting put a gold mark on the Household row
- [x] The steward has skills, traits, loyalty and a wage in the shared character view, and can be dismissed there
- [x] Staff take no client place, are not in the family tree and cannot inherit
- [x] An existing save loads with no staff; a hired steward and waiting candidates survive a save and reload
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] A save made before this ticket still loads; new save fields are in the schema
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

**Settled with the mockup** (`plans/v2/mockups/15-household.html`, approved 2027-01-01):

- The Household row sits under Family, after the relatives and above the family tree.
- The search button in the Household sheet spends the block at once and shows the candidates at once. The same choice is also in the Season plan.
- Hiring one candidate sends the others away.
- Every empty role place opens the search for that role.

- The design lead (2027-01-01): a search can be made while away from Rome.
