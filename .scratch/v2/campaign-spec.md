# Rome: Res Publica v2 — Campaign and the played day

**Status:** ready-for-agent
**Umbrella spec:** [`spec.md`](spec.md). This closes its open decision 1 and expands stories 34, 35 and 22.
**Design ticket:** [`issues/36-design-campaign-mechanics.md`](issues/36-design-campaign-mechanics.md)
**Agreed with the design lead:** 31 December 2026
**Tickets:** not yet written. Build order is decided when they are.

## Problem Statement

War barely changes how a season plays. A *pater* leading an army picks camp blocks that nudge a number, nothing in the camp leads to a story, and a *pater* serving as an officer is not treated as on campaign at all. Battles are fought or left to the legate with no days of manoeuvre before them, scouting reveals little, and an army's loyalty hardly matters. The house stands still while its head is away.

The day itself, at home or in the field, is invisible. The plan is filled in and the whole season resolves in one step, so the player cannot watch it happen or react to what a morning brings.

## Solution

The day is played block by block. Each block is shown happening, its events appear in it, and the player continues when ready, changing later blocks in answer to earlier ones.

A *pater* in an army, as consul or officer, has army days. Camp choices feed events. In front of the enemy the player plans a formation and stratagem, scouts, infiltrates, secures ground, fortifies, and chooses when to offer battle, while the enemy does the same. Loyalty and supplies shape how an army fights and whether it fights at all. Back in Rome, someone runs the house and writes about it.

## User Stories

### The played day

1. As a player, I want to see the four blocks of the day listed from morning to evening, so that I know the shape of the season.
2. As a player, I want each block to play in turn with a short animation and the sun moving, so that I watch my day happen.
3. As a player, I want to tap to skip the animation, so that it never slows me down.
4. As a player, I want a block's event to appear before the block finishes, so that I know which part of the day it belongs to.
5. As a player, I want a one-line outcome on each finished block, so that cause and effect are clear.
6. As a player, I want a Continue button after every block, so that the day moves at my pace.
7. As a player, I want to change later blocks before continuing, so that I can answer what just happened, such as a client who needs money before the season ends.
8. As a player, I want finished blocks to be fixed, so that the day cannot be redone.
9. As a player, I want the same played day in Rome and on campaign, so that the game has one rhythm.
10. As a player, I want the season to turn after the evening, with world news in the season summary, so that the day stays about my *pater*.
11. As a player, I want about one or two events a season, so that an event feels like an interruption.

### Events in the day

12. As a player, I want events caused by a block's choice to happen in that block, so that "Receive your clients" can bring a client's trouble.
13. As a player, I want visitors and interruptions that can come whatever I chose, so that the world can still disrupt my plans.
14. As a writer, I want to optionally tag an event with the block choices that can trigger it, so that it only follows the right activity.
15. As a writer, I want to optionally tag an event with a time of day, so that some things happen only at midday.
16. As a writer, I want to optionally tag an event as at home or on campaign, so that a house petitioner never walks into camp.
17. As a writer, I want untagged events to be able to happen in any block, so that tags are only needed where they matter.
18. As a writer, I want to set these tags in the event tool, so that I need no code.

### Who is on campaign

19. As a consul with an army, I want army days, so that command changes how I live.
20. As an officer with a post, I want army days, so that serving means being with the army.
21. As a *pater* with no command or post, I want normal days in Rome.
22. As a *pater* whose army is in Latium, I want both army choices and Rome choices in every block, so that I can attend the Senate and still see to the army before marching.
23. As a *pater* whose army has left Latium, I want only army choices, so that leaving Rome means something.
24. As a consul, I want to order my army on the Orbis map without spending a block, so that marching is free of the day.
25. As an officer, I want to go wherever my consul takes the army.

### Camp choices

26. As a player, I want most camp choices in the morning, midday and afternoon, and a few tied to the hour, so that the day feels like a camp's.
27. As a player, I want to take the same choice in more than one block, so that I can buy a second roll at the cost of something else.
28. As a player, I want every roll to show its odds first.
29. As a player, I want to inspect the troops to raise loyalty.
30. As a player, I want drill to build veterancy, so that training makes better soldiers.
31. As a player, I want to encourage unity, so that I can raise loyalty and counter the enemy's agitators.
32. As a player, I want to see to supplies, so that my army does not go hungry.
33. As a player, I want to rest, so that strain still matters in camp.
34. As a player, I want to write home at midday and in the evening.

### Planning, intelligence and battle

35. As a commander, I want to plan by choosing a formation and stratagem, so that my preparation is what I fight with.
36. As a commander, I want to change my plan later in the day, so that I can counter what I learn.
37. As a player, I want to scout the enemy, so that I learn their strength and formation.
38. As a player, I want to look for good ground with a roll, so that I can hold the better position in a battle in this region.
39. As a player, I want to try to infiltrate the enemy camp, rolling on *intrigus*, so that I learn their fortifications and current formation.
40. As a player, I want a bad roll sometimes to bring false information, so that intelligence carries risk.
41. As a player, I want to review and improve my camp's fortifications, so that I am stronger if the camp is attacked.
42. As a player, I want fortifications lost when the army moves to another region, because it is a new camp.
43. As a commander, I want "give battle" as a block choice, so that offering battle is a decision with a time.
44. As a commander, I want the battle fought in the first block where both armies are offering it.
45. As a commander, I want a card telling me the enemy are drawn up when they offer first, so that I can accept or stay in camp.
46. As a commander, I want to bait the enemy into fighting early, rolling on *intrigus*, with a very good roll giving me an edge such as an enemy who has not eaten.
47. As a commander, I want armies that never agree to fight to stay facing each other into the next season, so that refusing battle is a strategy.
48. As a commander, I want either side able to march away, or to assault the other's camp and force a fight against its works.
49. As a commander, I want grumbling and other costs only after several seasons without engaging, so that caution is not punished at once.
50. As a consul, I want the enemy to prepare, scout and choose their moment too.

### Serving as an officer

51. As an officer, I want my scouting, fortifying, inspecting and drilling to help the consul's army.
52. As an officer, I want to advise the consul, urging battle or caution and proposing a formation, with a roll on martial and the consul's regard for me.
53. As an officer, I want the consul to decide when to give battle, with event cards for my own part in it.
54. As an officer, I want sometimes to be given a small force with orders, so that I command part of the army.
55. As an officer, I want to follow, stretch or ignore those orders, with visible odds.
56. As an officer, I want to be judged on both the result and my obedience, so that a bold success can win *dignitas* and still anger the consul.

### Loyalty, supplies, dissent and mutiny

57. As a player, I want every point of loyalty to help or hurt in battle, fought or left to a legate, so that loyalty always matters.
58. As a player, I want each army's supplies to fall each season, faster far from Roman ground or across the sea.
59. As a player, I want low supplies to wear down loyalty and then strength.
60. As a player, I want enemies and raids to be able to cut my supplies.
61. As an officer, I want to sow dissent against my own consul, lowering loyalty and damaging the consul's reputation, so that I can act against a rival.
62. As an officer who is caught, I want disgrace, dismissal and a lasting enemy, so that the risk is real.
63. As a consul or officer, I want to sow dissent in the enemy army, so that it fights worse or not at all.
64. As a player, I want enemies to try to sow dissent in my armies.
65. As a player, I want a very disloyal army to risk a mutiny, so that loyalty has a breaking point.
66. As a commander whose army refuses to fight, I want to win them back with a speech rolled on rhetoric.
67. As a commander whose speech fails, I want to have to spend blocks rebuilding loyalty before I can fight.
68. As a commander, I want to pay or promise a bounty, punish, trick the ringleaders or give in, each with visible odds.
69. As a player, I want an army beaten by elephants to be able to refuse to face them again.
70. As a Roman commander, I want a mutinous army to send word to Rome against me, so that the Senate or people may replace me or give a deputy equal power.
71. As a player, I want a Carthaginian army to be able to elect a new general.
72. As a player, I want rebellion to be the rarest outcome, shrinking or breaking an army, with disgrace and a possible case for its consul and danger to an officer who restores order.

### Armies the *pater* is not with

73. As a player, I want to give a delegate a standing order (seek battle, hold or avoid), so that I direct an army from a distance.
74. As a player, I want the delegate's skills to decide the result and what befalls them, and to hear about it.

### The house while away

75. As a *pater* on campaign, I want someone to run the house: my eldest adult son at home, otherwise my wife, otherwise a freedman steward.
76. As a *pater*, I want to name someone else before I leave.
77. As a *pater*, I want a letter each season on clients seen or neglected, money, lessons and trouble at the door.
78. As a *pater*, I want the runner's skills to decide how well the house does, so that the choice matters.
79. As a *pater*, I want some letters to ask me for a decision.
80. As a *pater* out of Latium, I want to call in favours and bribe by letter, but not speak, canvass or name omens, so that distance costs me politically.

## Implementation Decisions

### The played day

- The plan no longer resolves in one step at season end. The day resolves one block at a time, in order, and the rest of season processing runs after the evening.
- The screen lists the four blocks. The current one fills over about 1.5 seconds with the sun moving; a tap skips it. Any event appears before the fill completes. The finished block shows one outcome line and a Continue button. There is **no** "play out the day" shortcut.
- A finished block is fixed. Later blocks stay editable.
- Saving between blocks is not a requirement.
- Only events belonging to the *pater*'s day appear during it: those caused by a block's choice, visitors and summonses, and follow-ups that are due. World news (battles elsewhere, law results, births, deaths, finances) stays in the season summary.

### Event tags

- An event package gains three optional tags: **block choices**, **time of day** and **place** (home or campaign). An event must satisfy every tag it has. An event with none can occur in any block.
- The event tool gets pickers for them, and the content lint checks them.

### Army days

- A *pater* has army days while holding a command with an army, or an officer's post. Officer posts do not count today; they must.
- In Latium every block offers army and Rome choices together. Outside Latium only army choices.
- The house is run by someone else only once the army has left Latium.

### When choices are offered

| Choice | Blocks | Who |
|---|---|---|
| Give battle | Morning, midday, afternoon | Commander |
| Bait the enemy (*intrigus*) | Morning | Commander |
| Plan | Any | Commander |
| Advise the consul (martial and regard) | Any | Officer |
| Scout, secure ground | Morning, midday, afternoon | Both |
| Infiltrate the enemy camp (*intrigus*) | Evening | Both |
| Fortify the camp | Morning, midday, afternoon | Both |
| Inspect, drill, encourage unity | Morning, midday, afternoon | Both |
| See to supplies, rest | Morning, midday, afternoon | Both |
| Sow dissent, own army (*intrigus*) | Evening | Officer |
| Sow dissent, enemy army (*intrigus*) | Evening | Both |
| Letter home | Midday, evening | Both |

A consul cannot sow dissent in their own army.

### Battle

- Enemy positions stay visible on the map. Scouting and infiltration reveal strength, formation, fortifications and ground.
- The season ends, armies meet, and the days in front of the enemy begin.
- A battle happens in the first block where both sides are offering it. The enemy chooses per block too. There are no evening battles.
- The planned formation and stratagem carry into deployment.
- If both never offer together, the armies stay in contact. Either may march away or assault the other's camp; the defender's fortifications then count.
- Costs for not engaging start after a few seasons.
- Knowledge of an enemy's strength and formation lasts until that enemy moves, though they may change formation. Ground, fortifications and the plan last until your army moves.

### Officer's orders

A small force is an event chain on the card runner, not a map unit or a battle. The result and the obedience are judged separately.

### Loyalty, supplies and veterancy

- Remove the two loyalty thresholds (the starting-morale bonus for high loyalty and the extra drain for low). Loyalty becomes a sliding positive or negative modifier in fought and legate battles alike, including battles between computer armies. Feints keep scaling with loyalty.
- Each army gains a supply level. Low supplies wear down loyalty, then strength.
- Drill raises veterancy instead of restoring strength. Lost men return only through recruiting and upkeep.
- Loyalty stands for morale and discipline; there is no separate score.

### Dissent and mutiny

- Sowing dissent in your own consul's army: lowers loyalty and the consul's reputation; enough of it weakens the consul's battle, loses Senate goodwill at year's end and can ground a case. Caught means disgrace, dismissal and an enemy.
- Dissent in enemy armies does not distinguish mercenaries from other troops.
- Enemy dissent against the player happens by itself, more often under enemies who favour it. Encouraging unity counters it.
- At very low loyalty, a chance of one of three mutinies, each settled by rolls:
  - **Refusal to fight** (either side). A speech on rhetoric; on failure, battle cannot be given until loyalty is rebuilt. Response cards: pay or promise a bounty; punish (demote or flog; a failure lowers loyalty further); trick the ringleaders (*intrigus*); give in. Defeat by elephants is its own cause.
  - **New leader.** Carthaginian armies elect one. A Roman army sends word to Rome, and the Senate or people may reassign the command or give a deputy equal power.
  - **Rebellion**, rarest, at rock-bottom loyalty. The army shrinks or breaks up. A consul faces disgrace and possibly a case; an officer risks injury or death. Very rarely a Roman force chooses its own leader and breaks away.

### Delegated armies

An army the *pater* is not with follows a standing order: seek battle, hold or avoid. Its commander's skills decide success and random events. This replaces the current "take the field or trust the legate" choice for those armies.

### The house and politics while away

- Runner: eldest adult son at home, else the wife, else a freedman steward; the player may name another.
- Outside Latium: favours and bribes by letter, free as now. No speaking, canvassing or omens. A candidate at home may still speak and canvass.

### Camp events for the first build

| Event | Block choice |
|---|---|
| A soldier brought up for sleeping on watch | Inspect |
| A quarrel between officers | Plan or advise |
| A council dispute over whether to fight | Plan or advise |
| A deserter offers news, true or false | Scout |
| Foragers are cut off | See to supplies |
| An accident or boast on the drill field | Drill |
| You are recognised inside the enemy camp (bad roll) | Infiltrate |
| An omen before battle (enemy in front of you) | Any |
| A town sends envoys with grain and a grievance | Any |
| A veteran asks to become your client | Any |

All are tagged "on campaign". Mutiny cards, officer's orders, the enemy drawing up and letters home are in addition.

### Unchanged

A captive has no day and client neglect stays frozen. A summons or case work still takes a block. A son with a post is absent from the house and has no day of his own.

### State and engines

- New persisted state: how far the day has played, per-army supplies, what is known of each enemy, plan, ground and fortifications, offers of battle and seasons spent in contact, delegates' standing orders, the house runner and any mutiny in progress. Each change updates the save schema.
- The day engine owns which choices each block offers. Battle, loyalty, dissent and mutiny rules live in pure engines, take their RNG as a parameter and draw from the run seed.
- All numbers (odds, drain, the loyalty scale, seasons before grumbling) are placeholders in balance data.

## Testing Decisions

A good test does what a player would do and checks what they would see. It does not check private helpers or call order.

The umbrella spec's two seams cover this work; no new seam is needed.

1. **The store, with a fixed seed.** Set blocks, play them one at a time, answer cards, end the season, and assert state and ledger. Prior art: the existing season and command suites and the camp-day tests from ticket 34. Cases worth covering:
   - A later block changed after an earlier event is the one carried out.
   - Officer and consul get army days; Latium offers both sets; outside it, only army choices.
   - A battle happens only when both sides offer it, and not otherwise.
   - Higher loyalty gives a better result from the same seed, fought and delegated.
   - A refusal blocks battle until the men are won back.
   - The same seed and choices give the same state.
2. **The content lint**, extended for the three event tags and any new effects.

Screens are checked by hand. Balance is not asserted by unit tests.

## Out of Scope

- A day of their own for governors and ambassadors ([ticket 56](issues/56-design-governor-and-ambassador-days.md)). Until then they keep the thin away day, with "see to accounts" in place of "see to supplies".
- A detachment on the map, or a separate small-force battle.
- A "play out the day" shortcut.
- Hiding enemy positions on the map.
- Household blocks that the player plans for the runner.
- Balance numbers.

## Further Notes

### Filled in while writing

These were not discussed. Confirm or change them when writing tickets.

- A side's offer of battle stands for the rest of that day.
- When a battle happens, the commander still chooses between taking the field and leaving it to the legate, and any later blocks then play.
- A raid your scouts missed still forces an immediate fight with the defender surprised, as today.

### Gap to resolve

Canvassing is today a block of the *pater*'s day. Letting a candidate at home canvass while the *pater* is away (story 80) needs somewhere for the player to do it.

### Accuracy

The design lead asked for examples of low morale in this period.

| Case | What it supports | Checked |
|---|---|---|
| Fear of elephants, about 251–250 BC (Polybius 1.39) | Refusal to fight | Text read |
| Cotta's cavalry refuse siege work, 252 BC (Frontinus 4.1) | Refusal and punishment | Text read; year not on the page |
| Pecuniola flogged and reduced to the ranks (Valerius Maximus 2.7.4) | Punishment | Text read |
| Hanno leads unpaid Gauls into an ambush (Frontinus 3.16.3) | Tricking the ringleaders | Text read; section number inferred |
| Officers try to betray Lilybaeum; bounties hold the men, 250 BC (Polybius 1.43) | Promising a bounty | Text read |
| Troops at Rhegium choose their own leader (Valerius Maximus 2.7.15) | Rebellion with a new leader | **Summary only** |
| Soldiers fear the crossing to Africa, 256 BC (Florus 1.18) | Refusal to fight | **Summary only** |

Roman soldiers did not vote in a new commander at this date; the command came from the people in Rome. Carthage's mercenaries did choose leaders in their revolt of 241–238 BC. Giving a deputy equal power follows the case of Fabius in 217 BC, and the early, unfed battle follows the Trebia in 218 BC; both are later than the game's start and were not re-checked. Check the summary-only rows before writing player-facing text.

New player-facing terms need glossary entries.
