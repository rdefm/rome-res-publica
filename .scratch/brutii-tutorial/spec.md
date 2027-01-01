# Spec: Brutii tutorial and save slots

**Status:** ready-for-agent

Agreed with the design lead on 2027-01-01. Save slots can be built at any time. The tutorial needs [Characters](../characters/spec.md) and [Household staff](../household-staff/spec.md) working first.

Takes over v2 ticket 37 (Design the Brutii road to the Senate, as a tutorial).

Points marked **(assumed)** were not put to the design lead. Check them before building the part they affect.

## Problem Statement

The game gives a new player no guidance. There are three tabs, many systems and no order to learn them in. The old guided tutorial was written for screens that no longer exist and has been removed. If I come back after a break, I cannot refresh one topic. I also have only one save, so trying anything else risks my game.

## Solution

A story tutorial about the Junii Bruti. In 267 BC the old pater dies and his son Marcus must hold the house together. Three acts teach the three tabs: **Domus**, then **Roma**, then **Orbis**. Played in order, it is one continuing game. Any chapter can also be started alone from a tutorial menu. The game gains **three save slots**, and the tutorial uses one like any other game.

## User Stories

### Save slots

1. As a player, I want three save slots, so that I can keep several playthroughs.
2. As a player, I want to copy a game to another slot, so that I can keep earlier points of one playthrough.
3. As a player, I want the game to autosave to the slot I am playing, so that I never save to the wrong one.
4. As a player, I want each slot to show house, head of house, date, when it was last played and whether it is a tutorial, so that I can tell them apart.
5. As a player, I want a warning before a slot is overwritten or deleted, so that I do not lose a game by accident.
6. As a player, I want my existing save to appear in slot 1, so that the update loses nothing.
7. As a player, I want a damaged or outdated slot to be reported without affecting the others, so that one problem stays small.
8. As a player, I want Continue to open the game I played last, so that returning is quick.
9. As a player, I want to import and export a chosen slot, so that backups still work.
10. As a player, I want achievements and the Hall of Ancestors shared by all slots, so that my history is in one place.

### Starting and choosing chapters

11. As a new player, I want the tutorial offered clearly at the start, so that I know where to begin.
12. As an experienced player, I want to skip it, so that it never blocks me.
13. As a player, I want a menu of chapters, each saying what it teaches, so that I can find a topic.
14. As a player, I want every chapter available from the beginning, so that I can refresh anything.
15. As a player, I want a chapter started from the menu to begin with a prepared household, so that I can play it without the earlier ones.
16. As a player, I want to choose the slot it uses, so that I stay in control of my saves.
17. As a player, I want finished chapters marked, so that I can see my progress.
18. As a player, I want to carry my own game on from chapter to chapter, so that my choices matter.

### Guidance

19. As a player, I want a current quest with a plain goal, so that I always know what to do next.
20. As a player, I want it to show where to go, so that I do not hunt through tabs.
21. As a player, I want steps completed by really doing the thing, so that I learn by playing.
22. As a player, I want each mechanic explained briefly when I first need it, so that I am not buried in text.
23. As a player, I want to reread an explanation, so that I can check something I skipped.
24. As a player, I want to do things outside the current quest, so that it feels like the real game.
25. As a player, I want a step I have already done to count, so that I am not told to repeat it.
26. As a player, I want never to get stuck, whatever I spend, lose or refuse, so that I can always finish.
27. As a player, I want to leave and resume mid-chapter, so that I can play in short sittings.
28. As a screen-reader user, I want quests and prompts announced, so that the tutorial works for me.

### Act 1: Domus

29. As a player, I want the story to open with the old pater's death, so that I know why I am in charge.
30. As a player, I want to meet each relative and read their traits, loyalty and ambition, so that I learn the character view.
31. As a player, I want to plan a day and end a season, so that I learn the basic loop.
32. As a player, I want relatives who doubt me, so that winning the family over is my first challenge.
33. As a player, I want a younger brother who drinks, so that I see how a trait makes trouble.
34. As a player, I want a real choice about how to deal with him, so that the story is mine.
35. As a player, I want to train my family and teach my son, so that I learn how skills grow.
36. As a player, I want to put the family's money in order, so that I learn income and investment.
37. As a player, I want to gain and keep clients, so that I learn what they are for.
38. As a player, I want to find and hire my first member of staff, so that I learn staff.

### Act 2: Roma

39. As a player, I want to win a friend and owe or earn a favour, so that I learn how to deal with the great families.
40. As a player, I want to uncover a rival's ambition, so that I learn to read people.
41. As a player, I want to stand for Tribune and work for votes, so that I learn elections.
42. As a player, I want an omen before I stand, so that I learn what heeding one means.
43. As a player, I want to propose or block a law, so that I learn how laws are made.
44. As a player, I want to take part in the vote on Messana, so that the First Punic War begins as part of my story.
45. As a player who loses the election, I want the story to go on by another way, so that losing is not the end.

### Act 3: Orbis

46. As a player, I want the years between told briefly, so that Marcus's rise to praetor makes sense.
47. As a player, I want to see what my family became in those years, so that the skip feels like my game.
48. As a player, I want to govern a province, so that I learn cities and policy.
49. As a player, I want to be drawn into a campaign, so that I learn armies and officers.
50. As a player, I want to fight or delegate a battle, so that I see how war is settled.

### Finishing

51. As a player, I want an ending to the story, so that it feels complete.
52. As a player, I want to carry on with the same house as a normal game, so that I keep what I built.
53. As a player, I want to start fresh instead, so that I can use what I learned.

### Development

54. As a writer, I want chapters to be data and event packages, so that the story can change without code.
55. As a developer, I want each chapter played through automatically, so that a later change cannot quietly break it.

## Implementation Decisions

### Save slots

- Three slots, plus a small index with what the slot list shows and which was played last. Everything that saves or loads names a slot. Autosave uses the active one.
- On first run after the update, an existing save moves to slot 1. The old data is removed only after the new copy is read back successfully.
- Starting a game asks for a slot; an occupied one needs confirmation. Copy and delete are offered in the list.
- Import asks which slot to fill. Export uses the chosen one.
- Achievements and the Hall of Ancestors stay outside slots.
- The tutorial takes a normal slot. Starting a chapter from the menu asks which slot to use in the same way, so it can never silently replace a game.

### Setting

- The tutorial starts in spring 267 BC. The **normal Brutii and Sergii games still start in 264 BC**.
- Family in 267: Marcus 39, his wife three years younger than in the normal start, Gaius 14, Julia 12, and a new younger brother with Heavy Drinker. The brother exists only in the tutorial. His name needs the design lead's approval.
- The player is Marcus from the first screen. The father's death has just happened and is told, not played.
- Rules that count years from 264 BC (the road to war, run length, ending records) must behave correctly from 267. Messana must not come up before 264.
- Marcus cannot die of age or illness during the tutorial **(assumed)**.

### Chapters (proposed list; text and exact split to be settled when written)

| # | Act | Chapter | Teaches |
|---|---|---|---|
| 1 | Domus | The Old Man's Chair | The house, character view, the day, ending a season |
| 2 | Domus | A Divided House | Loyalty, refusals, traits, the brother |
| 3 | Domus | Sons and Daughters | Training, lessons, strain and rest |
| 4 | Domus | Coin and Clients | Income, accounts, shops, furnishings, clients |
| 5 | Domus | Good Men Are Hard to Find | Staff, learning ambitions |
| 6 | Roma | The Great Families | Leaders, dinners, favours, secrets |
| 7 | Roma | The People's Candidate | Omens, candidacy, canvassing, the count |
| 8 | Roma | The Tribune's Year | Laws, the veto, the state of the Republic |
| 9 | Roma | Messana | Debate and vote, war begins |
| 10 | Orbis | The Governor | Province, city policy, holdings |
| 11 | Orbis | The Summons to War | Armies, officers, lieutenants, movement |
| 12 | Orbis | The Day of Battle | Battle, aftermath, the ending |

- Act 1 covers 267 to early 265. Act 2 covers 265 and 264: the Tribunate is counted in winter 265 and held in 264.
- Act 3 is several years later, with Marcus newly out of the praetorship. The exact year is set when written.

### How a chapter works

- A chapter has a title, what it teaches, a prepared start, an ordered list of quests, and its story events.
- A quest has a goal in plain words, where to go, a short explanation, and a condition on game state that completes it. Conditions look at state, so earlier or unusual ways of doing it count.
- Story beats are ordinary event packages. Quests are a new, small data format checked by the same content check.
- Tutorial progress is stored in the game's save. Which chapters have ever been finished is stored outside slots.
- During the tutorial the random event draw gives way to story events. Random events that could derail the current chapter are held back.
- Tabs and actions stay **open** throughout. The quest points the way; it does not lock the rest.
- Quests and prompts wait behind event cards, reports and other full-screen windows, as the agenda does.

### Never stuck

- Every quest has a way through if the player lacks money, time or people. Either the story supplies it, or the quest accepts failure and moves on.
- Losing the Tribune election leads to another route: Marcus works for an allied Tribune. Chapters 8 and 9 then teach the same things through him and the assembly.
- If Rome votes against Messana, the story says the question returned and war came the next year, so Act 3 always has its war.
- If a relative in the story has died or left, the event uses another person or a version without them.

### The skip to Act 3

- In sequence, family, traits, loyalty, staff, clients, money, possessions and ties carry over. Ages advance. Marcus's offices and Senate seat are filled in. The war and the map are set to the prepared position for that year.
- A short scene tells what happened, including each relative, based on their state.
- Started from the menu, the act uses its prepared household.

### Ending

- After the last chapter the player can carry on in the same slot as a normal game or return to the menu. Carrying on ends all tutorial handling, including Marcus's protection and the held-back events.
- A tutorial chapter started alone offers the next chapter when it ends.
- A tutorial game does not enter the Hall of Ancestors unless it is carried on **(assumed)**.

### Dependencies

- Act 3 relies on campaigns ending correctly. v2-revisions tickets 20 to 22 should land first.
- Governor days (v2 ticket 56) and the new camp days (the v2 campaign spec) are not built. Chapters 10 to 12 teach what exists when they are written. If that work is close, write Act 3 after it.

## Testing Decisions

A good test does what a player would do and checks what they would see.

The existing two seams are enough, as agreed with the design lead:

1. **The store, with a fixed seed.** Prior art: the season and save suites, and the removed tutorial's arc suites in git history.
   - Each chapter is played from its prepared start to its end, and every quest completes.
   - All twelve are played in sequence in one game, across both act changes.
   - A lost election, a No on Messana, an empty treasury and a dead relative each still reach the end.
   - Doing a step early counts.
   - Save and reload mid-chapter resumes in the same place.
   - Carrying on leaves a normal game with no tutorial handling.
   - Slots: an old save moves to slot 1; playing one slot leaves the others unchanged; a damaged slot does not stop the rest loading; copying gives two independent games.
2. **The content check**, extended to chapters and quests: every condition, destination, event and person named must exist.

Guidance and the slot list are checked by hand, then with a few real new players.

## Out of Scope

- A tutorial for the Sergii.
- A 267 BC start for normal games.
- More than three slots, or cloud saves.
- Voice-over and new art. Events without art use the plain panel.
- Teaching every late-game system: censor, dictator, peace terms and endless play are left to the glossary.

## Further Notes

- From v2 ticket 37: in this period the Tribunate alone did not make a man a senator, and censors enrolled senators. So the Roma act does not put Marcus in the Senate. His seat comes during the skip, after curule office, and the scene should say so.
- History: a governorship after a praetorship is how this game works, not firm history for the 250s BC. The tutorial should not present it as fact.
