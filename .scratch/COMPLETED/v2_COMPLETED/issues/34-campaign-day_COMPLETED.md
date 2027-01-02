# 34 — The pater's day on campaign

**What to build:** While the *pater familias* is commanding or posted away from Rome, the day offers its own menu, centred on military choices and routine, plus one correspondence option that carries out one of the usual in-Rome choices by letter. A captive has no options.

**Blocked by:** 16 — Named clients.

**Relevant files:** `src/engine/dayEngine.ts`, `src/data/dayBlocks.ts`, `src/models/day.ts`, `src/components/shared/SeasonPlanModal.tsx`

**Status:** ready-for-agent

- [x] A pater away from Rome has a campaign menu
- [x] One option is correspondence, choosing among the usual in-Rome choices
- [x] A captive pater has no options

## Open questions

- Which military choices and routines, and in which blocks?
- Which in-Rome choices can be done by letter?
- Client attention is frozen while the pater is away (ticket 16). Once correspondence can receive clients, should neglect run while he is on campaign? Should it stay frozen while he is captive?

## Comments

**Answers to the open questions (design lead):**
- Morning: inspect the troops, plan strategy or send out scouts. Afternoon: drill, see to supplies or rest. Planning and scouting give a combat bonus for now; ticket 36 designs the rest.
- By letter: receive clients, go over accounts, ask a favour, teach a son. Two letters a season, at midday and in the evening; one man is asked only one favour.
- Neglect runs slower on campaign (half as fast, a placeholder) and stays frozen in captivity.
