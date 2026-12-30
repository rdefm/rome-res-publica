# 23 — The veteran's debt: preparation, hearing, judgment, aftermath

**What to build:** Second half. What the player found, who owes them and their ancestors unlock arguments, witnesses and help. Player and opponent answer each other over about three rounds before one citizen judge, whose leaning is visible and shifts. The judgment leaves obligations, enmities and at least one follow-up. The player argues the case themselves. Afterwards, record how long the case took to write, to decide how many more to write.

**Blocked by:** 22 — The veteran's debt: request and investigation.

**Relevant files:** `src/data/`, `src/engine/trialEngine.ts`, `src/engine/secretEngine.ts`, `src/data/trialPrep.ts`, `.scratch/v2/spec.md` (Law cases)

**Status:** ready-for-agent

- [x] No single preparation-strength number decides it
- [x] Later options depend on earlier ones
- [x] Law and form weigh more than pity with a judge
- [x] Ways out: settle, drop, adjournment
- [x] Each main ending reachable in a store-level test
- [x] The player cannot auto-resolve with a best pick
- [x] Writing effort noted under Comments

## Comments

**Decided with the design lead (2026-12-30):**
- A clan leader backs Fannius and argues for them.
- The judge's leaning decides by bands, with no final roll: 65 and over wins, under 35 loses, between is a split.
- Stakes are client and standing, plus the 50-as sacramentum on a loss.
- At the hearing you always argue, unless you settle or get an adjournment.

**Writing effort (for deciding how many more cases to write):**
- The whole case is 22 cards, about 90 choices and about 2,200 words, plus the text variants.
- The request and investigation (ticket 22) were 12 cards. The hearing, judgment and aftermath added 10 cards and most of the choices.
- Claude wrote it in one session per ticket. The hearing session took well under an hour, including the engine work, so the real cost is the design lead's reading, correcting and balancing, which is not measured yet.
- The hearing also needed engine work that a second case reuses: the meter, adjournment and the faster state lint.

**Numbers:** all are placeholders and none has been played on a device. The hearing screens have not been looked at.

**Sacramentum:** 50 asses for a dispute under 1,000 (Gaius 4.14), checked by search summaries only.

**Not done:**
- Secrets as evidence: a secret held on the backer has no use in a debt suit, so none was added.
- Adjournment is by omen only; there is no veto or storm.
- Exile, crowds and the malicious-prosecution rebound do not arise in a private defence.
- The event tool keeps `meter`, `term` and `adjournment` but has no editors for them.
