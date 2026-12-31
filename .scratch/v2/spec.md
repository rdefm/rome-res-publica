# Rome: Res Publica v2 — Spec

**Source:** `plans/v2/v2_vision.md` (with `plans/v2/roman-law-research.md` and `plans/v2/mockups/`)
**Scope:** Chapter 1, the First Punic War, from 264 BC
**Branch:** `v2`. v2 is a new game: replaced v1 mechanics are removed, not kept alongside, and v1 saves are not supported.
**Tickets:** `.scratch/v2/issues/`
**Triage:** `ready-for-agent`, except the parts listed under [Open decisions](#open-decisions). This is an umbrella spec: split it into tickets before handing work to an agent.

## Verified findings

Checked against the code at `c487a92`. These are the places where v2 meets v1.

1. **There is no seeded randomness in the season loop.** No `rngSeed` exists in `src/`; `pickRandomEvent` uses `Math.random`. Go-live spec 05 has not landed. The vision's "reloading cannot reroll" depends on it.
2. **Checks are pass/fail thresholds, not odds.** `resolveEventChoice` succeeds when the skill value is at least the difficulty. Trial responses follow the same rule.
3. **A choice cannot both apply effects and lead to another card.** When a choice has a next event id, `resolveEventChoice` returns an empty effect string. v2 needs both.
4. **Events have no cast and no delayed follow-up.** An event instance has one target character and an optional client name. Chaining is immediate only.
5. **Effects are pipe-delimited strings, and unknown tokens are silently dropped** (detail in go-live spec 14).
6. **The house is a shop of buildable rooms.** Four room types are bought for bonuses, storefronts are rented to businesses, and relocation is a free player choice with a partial refund. v2 replaces this with a fixed floorplan and story-driven moves.
7. **Clients are three bonus types** (`muscle`, `publicSupport`, `votingSway`). They have names and flavour text but no need, no upkeep and no way to drift away.
8. **Relationships are scores.** No record of favours owed or owing was found.
9. **The trial pipeline cannot express either v2 kind of case.** The accused is a family member or a clan leader (never a client), there are five late-Republic charges, a jury lean, `executed` is a normal outcome, and trial day is three drawn beats.
10. **Late-Republic and imperial terms are built in.** `denarii` is a core resource key (about 380 mentions in `src/`), and `optimates` / `populares` appear about 120 times, including in the clan bias and bill type unions.
11. **No patrician or plebeian status exists on the player's family.** Starts are Brutii (guided and free), Duilia and Manlia. There is no Sergia. Tribune is already an office.
12. **Bills carry a support score and pass at season end.** There is no speaking order and no separate Senate advice and assembly vote.
13. **Five tabs** (Domus, Forum, Cursus, Provinciae, Curia) are registered in the app shell.
14. **The store is large and tested directly.** `gameStore.ts` is about 5,600 lines; many suites drive it through `useGameStore.getState()`. Save version is 6.

## Problem Statement

The game feels like managing five menus. The player moves between tabs spending resources on whatever is available, with nothing that says who they are, where they are, or how their season passed. Home is a list of purchasable rooms. Standing is a number. The Senate is a list of bills with a support bar. A law case is one strength figure the player pushes up by buying everything, followed by predictable responses, with no facts to uncover and no question of guilt. Several details belong to a Rome two centuries later than the one the game is set in.

## Solution

The player is the head of one Roman household.

- **The house is home.** A floorplan of an atrium house shows who is in each room and what needs attention.
- **The season is told through the *pater familias*'s day.** The player fills four time blocks (morning, midday, afternoon, evening), one choice each, with last season's habits filled in and events disrupting them. These blocks are how the player acts.
- **Politics is people.** Named people want things, favours are remembered and inherited, clients are individuals, and rank is visible.
- **The Senate advises and the people decide.** Opinions are asked by rank, and rising in rank moves the player up the order.
- **Events are cards with visible odds**, written in a desktop tool.
- **Law cases are large events** with a hidden truth, leads to follow, hearings to argue and consequences that return.

The player starts as the Gens Sergia (patrician, old name, faded fortunes) or the Junii Bruti (plebeian, rising, Tribune-focused). Four tabs: Domus, Familia, Roma, Orbis. One main button moves from planning to ending the season.

## User Stories

### Starting a game

1. As a new player, I want to choose between the Sergii and the Junii Bruti, so that I pick the kind of story I want.
2. As a player, I want each start to state its problem, path and power in plain words, so that I know what I am choosing.
3. As a Sergii player, I want priesthoods, offices and one of the two consulships to be my path, so that restoring the name is the goal.
4. As a Brutii player, I want the Tribunate and then higher office to be my path, so that I rise by a different route.
5. As a Sergii player, I want my ancestry and connections to open choices, so that an old name is worth something.
6. As a player, I want a patrician never to be offered the Tribunate, so that the history holds.

### The house

7. As a player, I want the home screen to be a floorplan of my atrium house, so that the game feels like a household and not a menu.
8. As a player, I want the floorplan to include the street door and *tabernae*, atrium with rain basin, shrine and loom, *cubicula*, *alae* with ancestor masks, *tablinum*, dining room, kitchen, stores and *hortus*, so that it reads as a Roman house.
9. As a player, I want rooms to keep fixed places, so that I learn my house.
10. As a player, I want each room to show who is in it, so that I can see my household at a glance.
11. As a player, I want a mark on any room that needs attention, so that I do not miss things.
12. As a player, I want to tap a room to see its people and what I can do there, so that the floorplan is also navigation.
13. As a player, I want the house to change through condition, furnishing, use, occupants and art, so that it deepens over generations.
14. As a player, I want moving house to happen rarely and for a story reason (fire, debt, inheritance, a great triumph), so that it matters.
15. As a player, I want my rented shopfronts to appear as the *tabernae* by the street door, so that my income has a place.
16. As a player, I want ancestor masks to appear as my family accumulates honoured dead, so that the past is visible.
17. As a Tribune, I want my door shown standing open to plebeians, so that the office is felt at home.

### The day

18. As a player, I want to set how the *pater* spent each of four blocks in a season, so that the season has a shape without simulating every day.
19. As a player, I want one choice per block, so that choosing one thing means giving up another.
20. As a player, I want last season's plan pre-filled, so that a quiet season takes a few taps.
21. As a player, I want to change any block before ending the season, so that I control what matters.
22. As a player, I want events to override a block (a summons, a visitor) and say so, so that the world can disrupt my plans.
23. As a player, I want each option to show what it gains, costs and risks, so that I can compare.
24. As a player, I want the morning block to be receiving clients, hearing a petition or giving legal advice in the atrium.
25. As a player, I want the midday block to be the Senate, a court, a public meeting or canvassing in the Forum.
26. As a player, I want the afternoon block to be exercise, accounts and investments, the farm, teaching a son or rest.
27. As a player, I want the evening block to be inviting guests, to build an alliance or ask a favour.
28. As a player, I want an empty evening to be allowed, so that doing nothing is a choice.
29. As a player, I want strain to build up and to show, so that rest is a real choice.
30. As a player, I want high strain to bring illness, poor judgement or early death, so that ignoring it costs me.
31. As a player, I want a warning before strain becomes dangerous, so that a consequence never feels arbitrary.
32. As a player, I want one main button that moves from planning to ending the season, so that I always know how to go on.
33. As a player, I want a summary of what my choices led to, so that cause and effect are clear.
34. As a *pater* on campaign, I want camp blocks in place of city blocks, so that war changes my day.
35. As a *pater* on campaign, I want someone else to run the house and to hear what they did, so that home goes on without me.

The campaign day, the played day and event tags are specified in [`campaign-spec.md`](campaign-spec.md) (ticket 36).
36. As a Tribune, I want not to be offered anything that means sleeping outside the city, so that the office constrains me.
37. As a Tribune, I want the same morning moment with different visitors, so that the office changes who comes to me.

### Family

38. As a player, I want a Familia tab with family, clients, household and ancestors.
39. As a player, I want my sons to own nothing while I live, so that *patria potestas* holds.
40. As a player, I want to teach a son in an afternoon block, so that raising an heir costs my time.
41. As a player, I want child death to be handled gently, so that accuracy does not become cruelty.
42. As a player, I want my heir to inherit the house, ancestors, clients, friendships, feuds and debts of favour, so that the family's story continues.

### Relationships, clients and standing

43. As a player, I want to deal with named people, with their clans behind them, so that politics is personal.
44. As a player, I want each person to show what they want, so that I know how to approach them.
45. As a player, I want favours owed and owing to be listed with when and why, so that I remember what I did.
46. As a player, I want people to call in what I owe, so that accepting help has weight.
47. As a player, I want to ask a favour and accept that it may be refused, and that agreement puts me in their debt.
48. As a player, I want old obligations and feuds to fade but not vanish, and to pass to heirs.
49. As a player, I want to open a person and see regard, what is remembered and what I can do, so that I can plan.
50. As a player, I want to invite someone to dine as the way to build a tie, so that the evening matters.
51. As a player, I want each client to be a named person with a need and a use (veteran, freedman, tenant farmer).
52. As a player, I want to earn clients through legal defence, loans in a bad harvest, manumission, leading men in war and inheritance.
53. As a player, I want a freed slave to become a client as a plain matter of course, not as a reward button.
54. As a player, I want neglected clients to drift away, after a visible warning, so that they cost something to keep.
55. As a player, I want my clients to count at assembly votes, so that looking after them pays off politically.
56. As a player, I want rank to show in more callers at the door, a bigger escort to the Forum and an earlier turn to speak.
57. As a Sergii player, I want becoming *princeps senatus* to be a long goal I can see my progress towards.
58. As a late-game player, I want whole communities to be able to become clients.

### Senate and assemblies

59. As a player, I want a magistrate to put a question and opinions to be asked in order of rank, so that the Senate has a structure.
60. As a player, I want to watch opinions stack up with their reasons, so that I can judge the mood before acting.
61. As a junior senator, I want to cross to a speaker, so that my power is my vote, attendance and loyalty.
62. As a junior senator, I want to be able to ask to speak at a visible risk, so that boldness is possible.
63. As a junior senator, I want to say nothing at no cost in friends, so that caution is possible.
64. As a junior senator, I want backroom moves, since I rarely get to speak.
65. As a senior senator, I want to frame the debate and have others follow, so that rank changes what I can do.
66. As a senator, I want to amend a proposal, so that I have more than yes and no.
67. As a player, I want my place in the speaking order shown as a number, so that I can watch it improve.
68. As a player, I want the Senate's result to be advice, and big matters to go to an assembly, so that the institutions behave correctly.
69. As a player, I want the opening question to be aid to the Mamertines, ending with the consuls taking it to the people.
70. As a player, I want staying away from a summoned session to be noticed.
71. As a Tribune, I want to veto, propose laws to the plebs and enjoy personal protection, so that the office plays differently.
72. As a Tribune, I want my office to last one year and be one of ten, so that it is bounded.

### Events

73. As a player, I want events to arise from what I did with my day and my situation, so that they feel earned.
74. As a player, I want some events to return seasons later, so that choices have long tails.
75. As a player, I want about one or two events a season, so that they stay meaningful.
76. As a player, I want choices that are free, cost resources, spend a favour or roll a check.
77. As a player, I want to see the odds of a check and what moves them before I choose.
78. As a player, I want reloading not to reroll a check.
79. As a player, I want success and failure to be able to lead to different cards, so that failure opens story.
80. As a player, I want a card's outcome to change resources, relationships, clients or traits and to say what changed.
81. As a player, I want a locked choice to say why it is locked.
82. As a player, I want reusable events with a changing cast to use people I know.

### Law cases

83. As a player, I want private suits to arrive a few times a year as a client or kinsman at the door.
84. As a player, I want a trial before the people to arrive a few times in a run, when a tribune or aedile accuses someone.
85. As a player, I want to decide whether to take a case, knowing what I owe the asker and what refusing costs.
86. As a player, I want to choose among leads to investigate, each costing a day block, so that I cannot follow them all.
87. As a player, I want the truth to differ between runs, so that a case I have seen before can surprise me.
88. As a player, I want to be able to learn my client is in the wrong and defend them anyway.
89. As a player, I want the arguments, witnesses, friends and gifts available to depend on what I found, who owes me and my ancestors.
90. As a player, I want about three rounds in which the opponent and I answer each other on law, facts, witnesses, character and pity.
91. As a player, I want to see the audience's mood and watch it shift.
92. As a player, I want later options to depend on what I said earlier.
93. As a player, I want a judge to favour law and a crowd to favour standing and emotion, so that the two kinds of case are argued differently.
94. As a player, I want to argue my client's case myself, not only advise.
95. As a player, I want to be able to settle, drop the client, get an adjournment (omen, veto, storm), go into exile or lose control of the crowd.
96. As a player, I want exile to remain a punishment and execution to be rare.
97. As a player, I want a verdict to leave obligations, enmities and follow-ups that return.
98. As a player, I want to defend a client, a kinsman, or a friend or ally whose cause I choose to take up.
99. As a Tribune, I want to be the accuser.
100. As a player, I want the veteran's debt, the boundary stone and the lost fleet as cases.

### Tabs, setting and accuracy

101. As a player, I want Domus to hold the floorplan and season plan, Familia the family, clients, household and ancestors, Roma people, Senate, offices and laws, and Orbis war, lands, allies and holdings.
102. As a player, I want war, holdings and battles I have in v1 to remain reachable in Orbis.
103. As a player, I want money shown in bronze *asses*.
104. As a player, I want factions to be family alliances, with no "Optimates" or "Populares".
105. As a player, I want rest to happen at home or in the garden, not at public baths.
106. As a player, I want new terms explained where they appear.
107. As a player, I want reconstruction to be described as reconstruction where the game explains history.

### The event tool (writer)

108. As the writer, I want a desktop branch flowchart, card editor and phone preview, so that I can write without touching code.
109. As the writer, I want to edit triggers, conditions and cast, with pickers for people, relationships and clients.
110. As the writer, I want plain-language check notes beside the real numbers, so that intent and value sit together.
111. As the writer, I want comments for Claude and private notes on cards.
112. As the writer, I want broken links and invalid content reported before publishing.
113. As the writer, I want to pick an image for each card.
114. As the writer, I want to preview odds for a sample family.
115. As the writer, I want to play an event through from any starting state.
116. As the writer, I want hubs where the player returns to the same card to pick another lead.
117. As the writer, I want to define case state and show or lock choices by it.
118. As the writer, I want each event to be its own file, so that changes are easy to review.

### Continuity

119. As a player with a v1 save, I want to be told plainly that it cannot be loaded.
120. As a player of a later chapter, I want my family, house, ancestors and obligations to be able to carry forward.

### Voting and war command

121. As a player, I want a screen showing the voter blocks and my sway with each, so that I know where I stand before a vote.
122. As a player, I want to pick the type of vote at the top of that screen, so that I see which blocks decide it.
123. As a player, I want each block to say what it votes on and why it leans as it does, so that I can act on it.
124. As a player, I want votes counted block by block, so that I can watch the result build.
125. As a player, I want to petition a consul, or ask as a favour, for an officer's post, so that I can serve in the war.
126. As a consul, I want others to petition me for posts, so that appointments create favours owed to me.

## Implementation Decisions

### Prerequisites from the go-live specs

- **05 (seeded RNG)** comes first. Every v2 roll draws from a stream derived from the run seed, and takes the RNG as a parameter with no default.
- **04 (save integrity and migrations):** v1 saves are not migrated, so it does not block v2.
- **14 (typed effects and content lint)** is the base for event content. Its effect registry is extended, not duplicated.
- **09 (event history, cooldowns, skill checks)** overlaps the event work. Merge its history and cooldown parts into it. The vision settles its open skill-check question: checks are chance-based with visible odds.
- **07 (election model)** and **13 (store split)** are not blockers, but 13 makes the v2 store work much easier.
- **08 (first-hour redesign)** stays paused.

### Modules

- **Card runner (new, pure engine).** Takes an event package, its cast, its state and an RNG; returns the current card, the choices with their availability, cost and odds, and after a choice the effects and the next card. It handles one-off events, delayed follow-ups, hubs and law cases. It has no React or React Native imports, so the event tool can bundle and run the same code.
- **Event scheduler (changed).** Selects events from the season's block choices plus conditions, fills the cast from real people, holds delayed follow-ups, and aims for one or two a season. It replaces the weighted draw over one flat pool.
- **Day engine (new, pure).** Defines which options each block offers for the current office, location and campaign state; pre-fills from last season; applies forced overrides; resolves the plan at season end; updates strain.
- **Relationship engine (new, pure).** People, regard, obligations (who owes whom, why, when), fading and inheritance.
- **Client engine (changed).** Clients gain a need, a use, attention and drift.
- **Senate engine (new or grown from the current bill and response engines).** A question, speaking order by rank, opinions, player moves and a resulting advice. Assembly votes are a separate step.
- **Case content and state.** A law case is an event package with case state. It runs on the card runner; there is no second branching engine. Reuse from v1: filing and countdown, secrets as evidence, witnesses, bribes, ancestors, outcome consequences, the malicious-prosecution rebound, and jury lean as audience lean. Retire: the single preparation strength, the three drawn beats, deterministic responses and best-pick auto-resolve. Keep the late-Republic charges and jury as data for chapter 3.
- **Season sequencer (changed).** New season-end systems run from `processSeason` and report deltas to the `SeasonLedger`.
- **UI.** Four tabs replace five. The floorplan, season plan, card, Senate and person screens follow the mockups for layout; their names and numbers are placeholders.

### The player's commands

The store stays the single owner of persisted state. The v2 surface is a small set of commands: set a block's choice, end the season, choose an option on the current card, make a Senate move, and take or refuse a case. Screens call only these; rules live in engines.

### State and schema

- New persisted state: the block plan, strain, people and obligations, the richer client shape, house condition and furnishing, scheduled follow-ups, running events and cases with their state, and the family's patrician or plebeian rank.
- Every shape change updates the Zod schema and bumps the save version. Older saves are rejected with a clear message.
- The RNG draw for a check is derived from state that survives a reload, so the same choice gives the same result.

### Content format

- Each event or case is one data-only file that the game, the lint and the tool all read. No functions in content.
- A package holds: trigger, conditions, weight and frequency limit, cast roles, state variables, cards (including hubs), choices with cost, requirement, check (base chance and modifiers) and effects per outcome, images, check notes, comments and private notes. The game ignores notes.
- A choice may apply effects **and** lead to another card.
- Loops are allowed only through cards marked as hubs, and every hub must have a way out.
- Randomised truth is a package variable rolled when the event starts and saved with it.
- Existing events are converted selectively. Ordinary private suits use a few reusable templates with a changing cast; big cases are written one by one.

### The event tool

- Desktop only, built slimmer than the storyboard tool in `rdefm/veins-of-london`.
- "Publish to game" means writing valid package files; it refuses while errors remain.
- Its play-through and odds preview run the card runner and its checks run the content lint, so the tool cannot disagree with the game.
- Shot lists and image generation are later. Observation picks are left out.
- Bundling the runner into the tool needs a build script. That is an explicit tooling change to `package.json`.

### Assemblies, Senate entry and war command

Decided in ticket 35. Research: `plans/v2/roman-assemblies-research.md`.

- The Sergii start as junior senators. The Brutii start outside the Senate, and getting in is a goal (ticket 37).
- The centuries elect consuls, the praetor and censors and decide war and capital trials. The tribes elect quaestors and curule aediles and pass laws and fines. The plebs elect Tribunes and pass plebiscites.
- The player has a standing with each voter block. Relationships, clients, ancestors, spoils, money and games built in ordinary play move it, ahead of any vote. Canvassing adds to it.
- A client counts in their own wealth class and district, less if neglected. A favour brings a clan leader's followers. Ancestors and spoils sway the rich; money and games sway the city.
- Elections take one or two seasons of canvassing (midday) and dinners (evening). Laws and war votes resolve in the season they are raised.
- A leader's regard for the player makes them more likely to vote as the player asks, and to argue for the player's side in a speech. Favours owed to the player are granted by specific events. Money sways the city only once spent in public, and fades; coin kept at home does not count.
- Player moves come before the count: speak, call in favours, bribe. A Tribune can veto, an office-holder can use omens, and a man on a capital charge can go into exile mid-count.
- A patrician cannot vote in the plebs. He can influence those votes through his plebeian clients and ties, at much less weight than in other votes.
- Every election uses the one engine, so the family tree counts in all of them. Losing costs what was spent and some standing.
- A passed law applies the effect named on it; a failed one can be raised again the next year. When the people go against the Senate's advice the law still passes, and senators think less of its proposer and backers: those already ill disposed to him, and any who spoke against it (decided in ticket 43, 30 Dec 2026).
- With no action from the player the Senate is divided on aid to the Mamertines and the question goes to the people, whether or not the player answers the envoys (decided 30 Dec 2026).
- A veto is never left to chance (ticket 43). A powerful enemy has a Tribune veto what the player backs and he is against, one such veto a year in all and no leader two years running. The player's own veto, as Tribune, angers those for the measure and pleases those against. A leader's view is the side he took in debate, else his bias.
- There is one praetor at the start; a second arrives around 242 BC.
- The censors' review recurs: it can move the player up the speaking order or strike them off.
- One vote engine counts block by block with a seeded draw. Elections show candidates against the winning line (large boards show only the player's place and the cut-off); laws, war and trials show one yes-or-no bar.
- No minimum age bars a candidate; youth is a penalty.
- The consuls command in war. There is no separate command vote, and extending a command is a Senate question.
- Consuls choose officers, on petition or as a favour. Martial skill, regard, family, service and favours count.
- An officer plays camp and field events and is sometimes given part of the army with orders ([`campaign-spec.md`](campaign-spec.md)).

### Keeping later chapters possible

Money name, charges, institutions, house layout and faction names live in data. Family, house, ancestors and obligations have no chapter-1-only fields.

### Accuracy

- Follow the vision's §2 table. Where accuracy would cost gameplay, ask the design lead case by case.
- Show money as *asses*; no player-facing text may say "denarius". The internal `denarii` identifier may stay.
- Remove "Optimates" and "Populares" from player-facing text and from the faction model.
- Verify items marked **[B]** or **[D]** in the law research before writing player-facing text.

### Repo rules that apply

Models, data and engines stay separated. Field-level store selectors. Theme tokens only. New terms get glossary entries. `SITEMAP.md` is updated with each change, and `tsc` stays at zero errors.

### Suggested delivery order

1. Foundations: remove the v1 tutorial, seeded RNG, package format, card runner, content lint.
2. First playable slice: one Sergii season with the floorplan, four blocks, and one petitioner event with a visible check.
3. House and day in full, including strain.
4. Relationships and clients.
5. Senate, then assemblies once designed.
6. Law cases, starting with the veteran's debt.
7. The Brutii Tribune path.

The event tool can start once the package format exists and does not block hand-written content.

## Testing Decisions

A good test performs what a player or writer would do and checks what they would see. It does not check private helpers or the order of internal calls.

Two seams, confirmed with the design lead:

1. **The store, with a fixed seed.** Issue player commands, end the season, assert the resulting state and ledger. This covers the day, strain, relationships, clients, the Senate, events and cases. Prior art: `p5g.test.ts`, `p5h.test.ts`, `commandTurnSequencer.test.ts` and the tutorial arc suites.
   - The same seed and commands give the same state, including after a save and reload partway through an event.
   - Each seed case can be driven to each of its main endings.
   - A patrician is never offered the Tribunate; a Tribune is never offered a block outside the city.
   - A v1 save is rejected cleanly, extending `saveLoad.test.ts`.
2. **The content lint over package files**, shared with the event tool. It fails on a broken link, an unknown effect token, an unfilled cast role, a hub with no exit, a loop outside a hub, an unreachable card, a missing image, and a choice condition that names undefined state. It should also check that no possible case state leaves a card with no available choice. Prior art: go-live spec 14 and `scripts/eventAudit.ts`.

Screens are checked by hand against the mockups. Balance is not asserted by unit tests; it needs sims once numbers exist.

## Out of Scope

- Chapters 2 and 3, beyond not ruling them out.
- Simulating individual days.
- Building new rooms.
- Standing courts and late-Republic jury trials.
- Shot lists, image generation and observation picks in the event tool.
- A mobile version of the event tool.
- Battle system changes (go-live spec 10).
- Balance numbers of every kind.

## Open decisions

These need the design lead. Work that depends on one is **not** ready for an agent.

### Listed as not yet designed in the vision (§13)

| # | Question | Blocks |
|---|---|---|
| 1 | ~~What does the day look like on campaign, and who runs the house?~~ Closed 31 Dec 2026: see [`campaign-spec.md`](campaign-spec.md) | Stories 34–35 |
| 2 | How does holding an office change the blocks? | Office play, Tribune path |
| 4 | Which Familia sub-tabs exist beyond Family? | Familia layout |
| 5 | Balance numbers: strain, odds, costs, client upkeep, event frequency | Tuning; engines can be built with constants marked as placeholders |

### Found while grounding this spec

| # | Question | Why it matters |
|---|---|---|
| 7 | Which existing actions cost a day block, and which stay free management in other tabs? (office actions, munificence, training, dinners, buying holdings, military orders) | The vision makes blocks the main way to act. This decides how large the change is. |
| 8 | Do the Gens Duilia and Gens Manlia starts ever return? | They leave the picker in v2, which offers the vision's two starts. Their data is kept. |
| 9 | What replaces the guided tutorial? | Its arcs are written for the v1 screens, so they break. |
| 10 | What replaces the bonuses from bought rooms (training, client slots, dinners, Fides) and from house location? | v2 removes them with the floorplan; this decides what, if anything, replaces them. |
| 11 | Which cases still allow execution? | The vision says it is dropped "in most cases". |
| 12 | Do the existing bathhouse assets stay as investments? | Rest moves home, but owning baths is a separate question of accuracy. |

## Further Notes

- **Biggest risk: writing load.** Law cases can become a second game. Build the veteran's debt end to end and judge the cost before writing the others.
- **Second risk: the blocks.** Moving every action into four choices a season changes the game's pace and economy. Settle decision 7 before building the day engine's option list.
- The storyboard tool in `veins-of-london` was not examined for this spec. Read it before designing the event tool.
- The law research rests partly on search summaries and unchecked background knowledge; its own markings say which.
- A patron generally could not bring a formal action in a client's name. The player argues anyway, by design.
- **Tracker:** local markdown under `.scratch/`, as in the veins repo. See `docs/agents/issue-tracker.md`.
