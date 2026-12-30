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

**From ticket 21 (hubs and case state), behaviour to know before writing the case:**
- **Repeating a check in a hub gives the same roll,** so a failed lead cannot be retried until it succeeds. A lead with no `shownIf` can still be picked again, repeating its effects.
- **A later card (`followUp`) remembers the state from when it was scheduled,** not anything found afterwards.
- **The lint needs one choice on every card with no price and no condition on the game.** Two choices with opposite game conditions do not count.
- **The rolled truth is saved on the first choice.** Before that it is recalculated from the run seed, so editing its options could change the truth of a case already waiting.
- A way out of a hub that depends on a check counts only if the event can end whether the check succeeds or fails.
- Number variables need a `max`, and changes are held to the range. The lint gives up above 5,000 reachable states.

**Decided with the design lead (2026-12-30):**
- Each case has its own file, showing the time left. Each lead consumes one unit: a free midday or afternoon block. Its result shows at once.
- The client is a new named veteran, Titus Volusius, who joins the clients when the case is taken.
- Two seasons and six leads, so at most four can be followed.

**Unverified research items (sections 1 and 2):**
- [S]/[D], checked by search summaries only: whether the 342 BC ban on lending at interest was enacted or enforced. The case says it "is argued" and gives no figure for the lawful rate.
- [B], seen only in a search result quoting the Twelve Tables fragment: the curse on a patron who defrauds a client.
- [B], unchecked: that a patron owes a client counsel and stands beside them.
- [S]/[D], unchecked: that a creditor can take a debtor before the praetor.
- Not in the research, unchecked: wax loan tablets, bronze weighed out when lent, and that old laws named a rate far below Fannius's.
- Not used in player text, so not checked: the ritual wording of the forms [B], a patron not suing in a client's name [B], nexum [D], Flavius and Coruncanius [D].
- Invented for the game: Titus Volusius, Marcus Fannius, the sums, and that the tablets carry the rate.

**Left for ticket 23:** the hearing card only ends the case, so taking a case and ignoring it costs nothing and keeps the new client, which beats dropping him. The hearing's consequences have to close this. The case state it receives holds what was looked into (`readTablets`, `askedComrades`, `sawFarm`; `witnesses`, `lender`, `pressed` as untried, nothing or found) and the `truth`.

**Not done:** the event tool keeps and plays `lead`, `variants` and `caseFile`, but has no editors for them.
