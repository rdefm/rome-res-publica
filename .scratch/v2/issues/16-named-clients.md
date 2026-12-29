# 16 — Named clients

**What to build:** Each client is a named person with a need and a use (veteran, freedman, tenant farmer). Receiving clients in the morning keeps them; neglected ones warn and then drift away. Clients are earned through events: at first legal help, a loan in a bad harvest and manumission.

**Blocked by:** 10 — Season plan: four blocks and one button; 14 — People and favours.

**Relevant files:** `src/models/client.ts`, `src/engine/clientEngine.ts`, `src/data/clientNames.ts`, `src/components/domus/ClientelaPanel.tsx`, `src/state/saveLoad.ts`

**Status:** ready-for-agent

- [ ] Client shows need, use and how attended they are
- [ ] Attention comes from block choices
- [ ] A warning comes before a client leaves
- [ ] A freed slave becomes a client without a reward prompt
- [ ] Current bonuses (votes, trial, muscle) still work
- [ ] Upkeep numbers are placeholders

## Comments

**From ticket 12:**
- A summons or visitor can take a block (ticket 12). `seasonPlan` then still holds the habit underneath, so judge attention on `resolveSeasonPlan`'s `carriedOut`, not on `seasonPlan`.
