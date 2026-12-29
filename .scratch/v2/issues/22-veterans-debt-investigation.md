# 22 — The veteran's debt: request and investigation

**What to build:** First half of the first law case. A client asks for help: he owes the money, but the interest may be unlawful. The player sees what they owe him and what refusing costs, takes or refuses the case, and spends day blocks on leads, too few to follow them all. The truth varies between runs, and the player can learn their client is in the wrong.

**Blocked by:** 10 — Season plan: four blocks and one button; 16 — Named clients; 21 — Hubs and case state.

**Relevant files:** `src/data/`, `plans/v2/roman-law-research.md` sections 1 and 2, `src/engine/trialEngine.ts` (filing and countdown to reuse), `.scratch/v2/spec.md` (Law cases)

**Status:** ready-for-agent

- [ ] Taking or refusing is a real choice with stated costs
- [ ] Each lead costs a block
- [ ] A countdown limits investigation
- [ ] At least three underlying truths
- [ ] Items marked [B] or [D] in the research are verified, or listed under Comments as unverified
- [ ] Settling and dropping the client are possible from here

## Comments

**From ticket 12:**
- A summons or visitor can take a block (ticket 12). A lead must not be able to spend a forced block (`summonsFor(state, block)?.forced`), which also eats into the countdown.
