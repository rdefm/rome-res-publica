# 35 — Design assemblies and voting

**What to build:** A design, not code. Brainstorm with the design lead how the assemblies and their votes work in v2, then record the decisions in `.scratch/v2/spec.md` and split the build into tickets.

**Blocked by:** none for the design. Ticket 18 (Mamertine debate) stops at the Senate until this is settled.

**Relevant files:** `.scratch/v2/spec.md` (stories 55, 68, 72; open decision 3), `plans/v2/v2_vision.md` (section 7), `plans/v2/roman-law-research.md`, `src/engine/electionEngine.ts`, `src/engine/commandEngine.ts`

- [x] The open questions below are answered
- [x] Historical claims the design rests on are checked
- [x] The spec is updated and open decision 3 closed
- [x] Build tickets exist (38–44)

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

## Decided so far (2026-12-30)

Research: `plans/v2/roman-assemblies-research.md`.

**Senate**
- The Sergii start as junior senators. The Brutii do not start in the Senate; their road in is ticket 37.

**Counting**
- One engine counts every vote block by block. Elections show candidates against the line (large boards show only the player's place and the cut-off); laws, war and trials are one yes-or-no bar.

**Age**
- No minimum age bars a candidate. A young one is penalised.

**War command**
- The consuls command. The separate command vote goes. Extending a command is a Senate question.
- Consuls choose their officers. The player and other characters petition them, or ask as a favour. Martial skill counts, with regard, family, service and favours owed.
- Posts: military tribune and prefect for anyone who has served; legate for senators.
- An officer plays camp and field events, and is sometimes given a small force with orders. Details in ticket 36.

**Confirmed (2026-12-30); the spec has the final wording**
- Centuries elect consuls, praetor and censors and decide war and capital trials; tribes elect quaestors and curule aediles and pass laws and fines; the plebs elect tribunes and pass plebiscites.
- Clients count in their own class and district, weighted by how well they are attended. Favours bring a clan leader's following. Ancestors and spoils sway the wealthy blocks; money and games sway the city.
- Elections take one or two seasons of canvassing and dinners. Laws and war votes resolve in the season raised.
- Player moves come before the count: speak, call in favours, bribe. A Tribune can veto; only an office-holder can use omens. A capital defendant can go into exile mid-count.
- A patrician cannot vote in the plebs, but their plebeian clients can.
- Every election uses this engine, so the family tree counts everywhere. Losing costs what was spent and some standing.
- The censors' review recurs: up the speaking order, or struck off after scandal.

## Left over from ticket 33

- The painted family tree adds votes to v1 elections (`houseEngine.getAncestryVotes`, read by `electionEngine`) but not to command elections, though war-spoils votes count in both. Decide whether it should, under "What counts" and whether the two elections share machinery.

## Comments

Law outcomes, going against the Senate and the single praetor were agreed last and are in the spec. The player also gets a screen of voter blocks with a vote-type selector (ticket 39).
