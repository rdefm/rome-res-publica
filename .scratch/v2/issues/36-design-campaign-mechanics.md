# 36 — Design campaign mechanics

**What to build:** A design, not code. Brainstorm with the design lead what a campaign asks of the *pater* season by season, then record the decisions in `.scratch/v2/spec.md` and split the build into tickets.

**Blocked by:** none for the design. Ticket 34 built a first camp day with a placeholder combat bonus, which this may replace.

**Relevant files:** `.scratch/v2/spec.md` (stories 34, 35; open decision 1), `plans/v2/v2_vision.md`, `src/engine/campEngine.ts`, `src/engine/dayEngine.ts`, `src/engine/campaignResolver.ts`, `src/engine/battle/abstractResolver.ts`, `src/state/gameStore.ts` (taking the field)

**Status:** needs-triage

- [ ] The open questions below are answered
- [ ] Historical claims the design rests on are checked
- [ ] The spec is updated and open decision 1 closed
- [ ] Build tickets exist

## Already settled (ticket 34)

- Camp morning: inspect the troops, plan strategy or send out scouts. Afternoon: drill, see to supplies or rest. Evening: one letter home.
- For now planning and scouting give a combat bonus: planning adds to the commander's martial, scouting reports the enemy nearby and stops raid surprise. Both last one season.
- Client neglect runs slower on campaign and stays frozen in captivity.

## Open questions

**Planning and intelligence**
- What should a battle plan be: a flat bonus, or choices that carry into the deployment (terrain, stratagems, formations)?
- Should armies be hidden until scouted? Today every army on the map is visible, so a scout report tells the player little.

**The army's state**
- Do supplies, morale and discipline matter beyond unit strength and loyalty?
- What should drill raise? Today it restores unit strength.

**The season**
- What fills the midday block, and which summonses or visitors come to a camp?
- Which events can a camp choice lead to?

**Home**
- Who runs the house while the *pater* is away, and what does the player hear (story 35)?

**Postings**
- Does a governor or ambassador get a menu of their own?
