# 35 — Design assemblies and voting

**What to build:** A design, not code. Brainstorm with the design lead how the assemblies and their votes work in v2, then record the decisions in `.scratch/v2/spec.md` and split the build into tickets.

**Blocked by:** none for the design. Ticket 18 (Mamertine debate) stops at the Senate until this is settled.

**Relevant files:** `.scratch/v2/spec.md` (stories 55, 68, 72; open decision 3), `plans/v2/v2_vision.md` (section 7), `plans/v2/roman-law-research.md`, `src/engine/electionEngine.ts`, `src/engine/commandEngine.ts`

**Status:** needs-triage

- [ ] The open questions below are answered
- [ ] Historical claims the design rests on are checked
- [ ] The spec is updated and open decision 3 closed
- [ ] Build tickets exist

## Already settled (vision)

- The Senate advises. The assemblies make law, elect and declare war.
- Big matters go on to an assembly vote, where clients count.
- Capital trials go to an assembly, after three public hearings.

## Open questions

**Which assemblies**
- Are the centuries, the tribes and the plebs modelled separately, or as one vote with different weights?
- Which matters go to which?
- How do the patrician and plebeian starts differ here?

**How a vote works**
- What does the player see before and during the count? Is it a single check with visible odds, or blocks of voters declaring in turn?
- What counts: clients, favours owed, clan leaders, rank, spoils, ancestors, money?
- How much of a client's weight depends on how well they are attended (ticket 16)?

**What the player does**
- Which day blocks campaign for a vote, and for how many seasons?
- Can the player speak, call a veto, use omens or bribe?

**Elections**
- Do v1 elections and command elections move onto the same machinery, or stay as they are?
- How often do they come round, and what does losing cost?

**Outcomes**
- What does a passed or failed law change?
- What happens when the people go against the Senate's advice?

## Left over from ticket 33

- The painted family tree adds votes to v1 elections (`houseEngine.getAncestryVotes`, read by `electionEngine`) but not to command elections, though war-spoils votes count in both. Decide whether it should, under "What counts" and whether the two elections share machinery.
