# 53 — A Dictator who refuses to resign faces escalation

**What to build:** A spec, not code yet. Start with a `/grill-me` session on this idea and turn the outcome into a spec.

**Blocked by:** None.

**Relevant files:** `src/engine/dictatorEngine.ts`, `src/engine/turnSequencer.ts` (overstay consequences), `src/engine/crisisEngine.ts` (overstay), `src/data/offices.ts` (`refuse-to-resign`), `src/data/events.ts` (`evt-conspiracy-against-dictator`, `evt-assassination-attempt`)

**Status:** needs-info

## The idea (design lead, 30 Dec 2026)

If a Dictator refuses to step down, things should escalate (assassination attempts on the Dictator, civil war) unless he can keep hold of power and squash dissent. Holding on should become increasingly difficult.

## What exists today

- Each overstay season: every leader's relationship −5, Constitution +8, War +3.
- From the third overstay season, `evt-assassination-attempt` fires every season.
- Fleeing from that event is the only way to give the overstay up.
- `evt-conspiracy-against-dictator` is defined; check whether anything fires it.
- "Suspend All Trials" stays in force while he overstays (ticket 50).

## Starting points for the grilling

- The stages of escalation, and what moves the game from one to the next.
- What the Dictator can do to squash dissent, what it costs, and how it gets harder.
- What civil war is in play: sides, armies, how it ends.
- What an assassination does to the house, and to the heir.
- Ways out other than fleeing, including stepping down late, and whether he is prosecuted afterwards.
- Historical grounding up to the First Punic War: the second Decemvirate, Appius Claudius Caecus's censorship.
