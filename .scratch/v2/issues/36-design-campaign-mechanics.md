# 36 — Design campaign mechanics

**What to build:** A design, not code. Brainstorm with the design lead what a campaign asks of the *pater* season by season, then record the decisions in `.scratch/v2/spec.md` and split the build into tickets.

**Blocked by:** none for the design. Ticket 34 built a first camp day with a placeholder combat bonus, which this may replace.

**Relevant files:** `.scratch/v2/spec.md` (stories 34, 35; open decision 1), `plans/v2/v2_vision.md`, `src/engine/campEngine.ts`, `src/engine/dayEngine.ts`, `src/engine/campaignResolver.ts`, `src/engine/battle/abstractResolver.ts`, `src/state/gameStore.ts` (taking the field)

**Status:** needs-triage

- [x] The open questions below are answered
- [ ] Historical claims the design rests on are checked
- [x] The spec is updated and open decision 1 closed
- [ ] Build tickets exist

## Already settled (ticket 34)

- Camp morning: inspect the troops, plan strategy or send out scouts. Afternoon: drill, see to supplies or rest. Midday and evening: a letter home in each.
- For now planning and scouting give a combat bonus: planning adds to the commander's martial, scouting reports the enemy nearby and stops raid surprise. Both last one season.
- Client neglect runs slower on campaign and stays frozen in captivity.

## Settled in ticket 35 (2026-12-30)

- The consuls command and choose their officers; there is no command vote. The player gets a post by petition or favour, and martial skill counts.
- As an officer, the *pater* plays events for now: skirmishes, building camp, scouting, disciplining troops and the like.
- At times he is given a small force with instructions, commanding part of the army.
- To define here: what runs the rest of the army and the campaign map, what the instructions are and how obeying or ignoring them is judged, and what the player controls when he is consul.

## Open questions

**Planning and intelligence**
- What should a battle plan be: a flat bonus, or choices that carry into the deployment (terrain, stratagems, formations)?
- Should armies be hidden until scouted? Today every army on the map is visible, so a scout report tells the player little.

**The army's state**
- Do supplies, morale and discipline matter beyond unit strength and loyalty?
- What should drill raise? Today it restores unit strength.

**The season**
- Which summonses or visitors come to a camp?
- Which events can a camp choice lead to?

**Home**
- Who runs the house while the *pater* is away, and what does the player hear (story 35)?

**Postings**
- Does a governor or ambassador get a menu of their own?

## Notes from ticket 42 (canvassing)

- Midday canvassing is offered only while the *pater* is in Rome, even when a son is the candidate. A *pater* in camp can still ask for votes by letter, speak for no one who is away, and call favours, bribe or name omens from the election panel. Decide whether that is right for a campaign season.
- A speech needs the candidate (not the *pater*) in Rome.
- `isAtHome` now lives in `campEngine.ts` (`dayEngine` re-exports it).

## Notes from ticket 43 (law and war votes)

- A *pater* in camp can still pick a side on a question, call favours, bribe or name omens; he cannot speak. Decide with the canvassing question above.

## Comments

Design agreed 31 Dec 2026 and written up in [`../campaign-spec.md`](../campaign-spec.md). Still to do:

- Historical claims: five cases were read in the source; Rhegium (Valerius Maximus 2.7.15) and the Africa crossing (Florus 1.18) rest on summaries only.
- Build tickets, including the build order.
- Confirm the points under "Filled in while writing" and the canvassing gap.
