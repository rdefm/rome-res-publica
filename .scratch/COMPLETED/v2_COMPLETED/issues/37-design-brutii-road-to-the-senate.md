# 37 — Design the Brutii road to the Senate, as a tutorial

**What to build:** A design, not code. Explore and define the Junii Bruti's path into the Senate as a tutorial: the steps, what each teaches, and what the player can do at each. Record the decisions in `.scratch/v2/spec.md` and split the build into tickets.

**Blocked by:** none for the design. Building it needs the voting engine from ticket 35.

**Relevant files:** `.scratch/v2/spec.md` (stories 4, 71, 72; open decisions 2 and 9), `plans/v2/v2_vision.md` (§3, §7), `plans/v2/roman-assemblies-research.md`, `.scratch/v2/issues/18-mamertine-debate.md`, `src/data/offices.ts`, `src/engine/electionEngine.ts`

**Status:** needs-triage

- [ ] The open questions below are answered
- [ ] Historical claims the design rests on are checked
- [ ] The spec is updated
- [ ] Build tickets exist

## Already settled

- The Brutii do not start in the Senate. Getting in is one of their goals.
- They vote in the assemblies from the start but take no part in Senate debates, including the Mamertine one, until they get in.
- The Sergii do start in the Senate, as junior senators.

## Proposed route (to explore)

1. Tribune of the Plebs, elected by the plebs.
2. Curule aedile, elected by the tribes.
3. Enrolment at the censors' next review.

## History to respect

- No one was elected to the Senate. Censors drew up the list about every five years.
- Former curule magistrates had first claim. In this period the Tribunate alone did not make a man a senator.
- Censors could enrol others, so a shortcut for notable deeds is possible (unchecked).
- Tribunes are believed to have had some access to the Senate already (unchecked).
- Office eligibility: no legal minimum ages; ten campaigns of service was expected (unchecked).

## Open questions

- Is the route above the only one, or can deeds or a patron get a man enrolled?
- What does the tutorial teach at each step: the day, clients, canvassing, the vote, the veto?
- What happens after a lost election? Can the tutorial stall?
- How long should the road take in seasons, with censors only every five years?
- What does a Tribune see of the Senate before he is a member?
- Does this replace the v1 guided tutorial (open decision 9), and do the Sergii need their own?
- Is the *pater* or an heir the one who gets in, if the *pater* dies on the way?

## Notes from ticket 42 (canvassing)

What the tutorial would now be teaching (step 1 is the Tribunate):

- A candidate may be declared in any season. Every office, the Tribunate too, is counted in Winter, so a campaign lasts one to four seasons (an omen adds one).
- Midday canvasses a voter block; dinners ask leaders for votes. Before the count: one speech, called favours, a bribe per block, and omens for a house with a man in office.
- A house may run a Tribune race and a magistracy race together, but not with the same man.
- A sitting Tribune cannot declare again until the term ends, after that Winter's count, so back-to-back terms are not possible. Decide whether they should be.

## Notes from ticket 43 (law and war votes)

- A player Tribune can now veto any proposal and put laws to the plebs. A veto angers leaders for the measure and pleases those against.
- The Brutii vote on the Mamertines in the centuries from the start, without the Senate debate.
- The `intercessio` and `rogatio` office actions are gone. Nothing raises `tribuneHostilityDebt`, so the veto retaliation event cannot fire; decide whether the Tribunate should use it.

## Comments

**2027-01-01:** Taken over by `.scratch/brutii-tutorial/spec.md`, agreed with the design lead. It answers the route, the lost election, the time scale (a story skip) and open decision 9. Still undecided here: back-to-back Tribune terms, and whether the veto retaliation event should fire.
