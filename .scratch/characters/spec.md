# Spec: Characters (traits, loyalty, ambitions, omens, character view)

**Status:** ready-for-agent

Agreed with the design lead on 2027-01-01. First of three specs:

1. **Characters** (this one)
2. [Household staff](../household-staff/spec.md), needs this one
3. [Brutii tutorial](../brutii-tutorial/spec.md), needs both

The points first marked as assumed were agreed on 2027-01-01, with the decisions below. Tickets are in `issues/`.

### Decisions made when writing the tickets

- A loyalty change affects only the person involved. The exception is an execution after a trial, which affects every other member of the house.
- An heir passed over for another loses loyalty; the heir named does not.
- Everyday loyalty sources: lessons, offices and posts, ambitions helped or blocked, and events whose choices build loyalty with one relative.
- *Auctoritas* claims on traits are dropped. Seasonal trait bonuses become real (ticket 05 lists them).
- Legacy milestones that promise a trait grant it to the pater.
- A clan marriage names the relative who marries. The empty Domus marriage action goes.
- A leader's "Wants" line becomes his hidden personal ambition.
- The shrine lowers strain from ill omens.
- The pater's strain still follows his day's blocks. Removing that was considered and put off.

## Problem Statement

The people in my house feel interchangeable. They always do as I say, whatever I have done to them. Most of what the game tells me about them does nothing: the words "aggressive" or "cautious" have no effect, trust is a number nobody acts on, and traits are fixed at birth. I can read everyone's ambitions at once, so there is nothing to find out. When I open a person, I get a long list of buttons instead of a picture of who they are.

## Solution

Every person who matters has a few **traits** that change what they are good at, how they react and what happens to them. Traits are gained and lost through events and through how people live. Members of my house have **loyalty**: as it falls they first do worse, then refuse me, then cause trouble. Each person has a personal **ambition** that I have to learn. **Omens** come before big decisions, and people judge me on whether I heed them. One compact **character view** shows all of this for anyone I open.

## User Stories

### Traits

1. As a player, I want each family member, clan leader and member of staff to have traits, so that people differ in ways I can see.
2. As a player, I want each trait to have an icon and a name, so that I can recognise it at a glance.
3. As a player, I want to tap a small "i" on a trait and read exactly what it does, so that I am never guessing.
4. As a player, I want everything a trait's description claims to really happen, so that I can trust it.
5. As a player, I want a trait to change skills while it is held and stop when it is lost, so that gaining and losing one matters.
6. As a player, I want a Heavy Drinker to lose 1 Rhetoric and gain 1 Intrigus, so that the trait is not purely bad.
7. As a player, I want a Heavy Drinker to cause trouble or get into it through events, so that he is a problem to manage.
8. As a player, I want events that can cure a Heavy Drinker, so that helping him is worthwhile.
9. As a player, I want a Pious person to act on omens more often, so that the trait shows in behaviour.
10. As a player, I want a Pious person to think less of someone who ignores omens, so that my choices have witnesses.
11. As a player, I want a Pious person to suffer strain when they act against an omen or receive an ill one, so that faith has a cost.
12. As a player, I want an Impious opposite who scorns omens, so that there are people on both sides.
13. As a player, I want Ap. Claudius Pulcher to start Impious, so that the man of the sacred chickens is recognisable.
14. As a player, I want opposite traits never to be held together, so that people make sense.
15. As a player, I want to gain and lose traits through event choices, so that stories change people.
16. As a player, I want everyone named in a family, mine or a rival's, to carry strain, so that pressure tells on all of them.
17. As a player, I want traits to grow from behaviour, such as drinking from heavy strain or impiety from ignored omens, so that how I play shapes my family.
18. As a player, I want a warning before someone gains a trait through behaviour, so that I can prevent it.
19. As a player, I want to be told when a trait is gained or lost and why, so that it is never a surprise.
20. As a player, I want children to inherit some traits, as now, so that bloodlines matter.
21. As a player, I want rival leaders' traits to change too, so that the world moves without me.
22. As a player, I want "aggressive", "content", "ambitious" and "cautious" to have real effects, so that the words mean something.
23. As an event writer, I want to require a trait, or cast a person who has one, so that I can write events about a drunk or a pious man.
24. As an event writer, I want an outcome to add or remove a trait, so that events can change people.
25. As an event writer, I want the content check to reject an unknown trait, so that mistakes are caught before play.

### Loyalty

26. As a player, I want to see each family member's loyalty, so that I know where I stand.
27. As a player, I want to see what has recently raised or lowered it, so that I can act.
28. As a player, I want somewhat disloyal people to do worse at everything, so that neglect costs me before it becomes a crisis.
29. As a player, I want the reduced skill shown with its cause, so that I understand a poor result.
30. As a player, I want disloyal people to be able to refuse what I ask, so that they feel like people.
31. As a player, I want to see how likely someone is to agree, and why, before I ask, so that refusal is fair.
32. As a player, I want traits and ambitions to affect the answer, so that knowing people pays off.
33. As a player, I want a refused request to cost nothing that I would have spent on the action, so that I am not punished twice.
34. As a player, I want very low loyalty to bring events such as scandal, leaked secrets or a break with the house, so that the danger is real.
35. As a player, I want ways to win loyalty back, so that no one is a lost cause.
36. As a player, I want helping someone towards their ambition to raise loyalty, and blocking it to lower it, so that ambitions matter.
37. As a player, I want a new head of the house to have to earn loyalty, so that succession is a test.
38. As a player, I want clan leaders to keep the regard they have now, so that I do not learn two scores for them.

### Ambitions

39. As a player, I want each adult family member, leader and member of staff to have a personal ambition, so that they want things of their own.
40. As a player, I want an ambition I do not know to show as unknown, so that there is something to find out.
41. As a player, I want to learn it in steps, first a hint and then in full, so that learning it feels earned.
42. As a player, I want closeness to reveal ambitions, so that good relations pay off.
43. As a player, I want high Intrigus to reveal ambitions, so that a schemer reads people.
44. As a player, I want to spend a block finding out someone's ambition, so that I can pursue it directly.
45. As a player, I want my own family easier to read than rivals, so that the difference is natural.
46. As a player, I want a disloyal relative to become harder to read again, so that estrangement means something.
47. As a player, I want the view to say what would help me learn more, so that I know what to do next.
48. As a player, I want the ambitions I choose for my house to stay visible to me, so that my own goals are never hidden.

### Omens

49. As a player, I want an omen sometimes to appear before a big decision, so that the gods are part of Roman life.
50. As a player, I want to choose whether to heed or ignore it, so that it is my decision.
51. As a player, I want to see what heeding costs and who will mind if I do not, so that I choose knowingly.
52. As a player, I want ignoring an ill omen sometimes to come back to me in a later event, so that the choice has weight.
53. As a player, I want a good omen to please the pious, so that omens are not only bad news.
54. As a player, I want a finer household shrine to keep softening ill omens, so that what I bought still works.

### Character view

55. As a player, I want one view with portrait, name, role, age, skills, traits, loyalty or regard, strain, and ambition, so that I understand a person without hunting.
56. As a player, I want the essentials visible without scrolling on a normal phone, so that it is quick to use.
57. As a player, I want each skill to show its total, and its make-up when tapped, so that I can see what traits, loyalty and staff do.
58. As a player, I want a person's office, posting, captivity or illness shown, so that I know whether they are free.
59. As a player, I want the things I can do with someone in the same view, clear but secondary, so that I can act from there.
60. As a player, I want the same layout for family, leaders and staff, so that I learn it once.
61. As a player, I want to open it from anywhere a person is shown as tappable today, so that it is always to hand.
62. As a player, I want nothing I can do today to be lost, so that the redesign is not a step back.
63. As a screen-reader user, I want trait icons and stats to have spoken labels, so that I can use the view.

### Saves

64. As a player, I want my existing save to load with its people intact, so that the update does not end my game.

## Implementation Decisions

### One trait system

- The two existing systems (four personality words; ten inheritable traits) merge into one trait list. Each trait has an id, name, icon, description, effects, whether and how strongly it is inherited, and the traits it excludes.
- A person holds one list of traits. Where a trait came from (birth, event, behaviour) is recorded so that the view can say so.
- First roster: the existing fourteen, plus **Heavy Drinker**, **Pious** and **Impious**. Further traits are content and need the design lead's approval.
- Most people have two to four traits. That is a guide for content, not an enforced limit.
- Trait skill changes are **worked out live**, no longer written into the skill at birth. For people who exist already, stored skills are converted so that no displayed skill changes on the day this ships.
- Several existing traits list an *auctoritas* change or seasonal resource bonuses that nothing reads. Each must get a working effect or lose the claim. This changes live play, so the ticket must list each one for the design lead.
- The unused code that weighted Senate votes by personality is not revived. The four words get effects on requests, omens and events instead.
- An ambition reward that grants a trait uses the new "gain a trait" route. Coordinate with v2 ticket 55, which is reviewing ambition rewards.

### Gaining and losing traits

- Two routes: an event outcome, and seasonal behaviour counters. Both go through one function that applies exclusions and reports the change.
- First behaviour rules: long heavy strain leads towards Heavy Drinker; repeatedly ignored ill omens lead towards Impious. Repeatedly heeding them leads towards Pious.
- A behaviour counter gives a warning in the season report and the character view before it takes effect.
- Trait changes are reported in the season ledger.

### Effective skill

- One function gives a person's effective skill: base, plus traits, plus staff (added by the next spec), minus the loyalty penalty, kept between 0 and 10. It also returns the breakdown that the view shows.
- **Every** rule that reads a skill of a family member or leader moves to this function: elections, officer petitions, secrets, trials, governors, battles, lessons, income. The next spec relies on it.
- Training cost and caps keep using the base skill.
- Skill bonuses from clients apply only to event checks today. That stays as it is.

### Loyalty

- Loyalty is 0–100 and replaces the existing, almost unused family trust score. The family's separate relationship score is folded in. Existing events and trial results that change family trust change loyalty.
- It applies to family, and to staff in the next spec. The pater has none. Clan leaders keep regard.
- Four stages: **Loyal**; **Wavering** (effective skills fall); **Defiant** (may refuse as well); **Estranged** (trouble events as well). Thresholds are placeholders in balance data.
- Requests that can be refused: training, standing for office, marriage, military service or a post, commanding an army, and acting as the agent in intrigue.
- The chance of agreement comes from loyalty stage, traits and whether the request helps or hurts their ambition. It is shown with its reasons, using the same odds display as event choices. A Loyal person agrees unless the request clashes with a trait or ambition.
- The roll uses the run's seed for that person, request and season, so asking twice in a season gives the same answer unless the odds have changed.
- A refusal is never a silently disabled button. The reply is shown, and the action's cost is not spent.
- Trouble events are ordinary event packages conditioned on loyalty. A break with the house is always an event with a way to respond, never a silent removal.
- On succession, the new pater's relatives start from their existing loyalty except an heir passed over for another, who takes the "another heir was named" penalty.

### Strain

- Strain exists today only for the pater. It extends to every named person in a family: all members of the player's house, all clan leaders in the other families, and household staff. Agreed with the design lead on 2027-01-01.
- For the player's relatives it comes from events, omens and hard postings. For leaders it comes from events, omens, and the offices, commands and trials they face. It eases each season.
- It feeds the same trait rules for everyone, so a leader under long strain can also take to drink.
- Only the pater's strain causes illness, as now. Extending illness to others needs the design lead's decision.
- A Pious leader who sees an omen ignored loses regard for the one who ignored it. One who acts against an omen himself, or receives an ill one, gains strain.
- A leader who succeeds a dead one starts with no strain.

### Personal ambitions

- Each adult family member, leader and member of staff has at most one personal ambition. This replaces the overlapping ambition fields on a person. House ambitions chosen by the player are separate and always visible.
- What the player knows is stored per person: **unknown**, **hinted** or **known**.
- Knowledge moves forward through closeness (loyalty for family, regard for leaders), the pater's Intrigus, or a block spent investigating. The next spec adds the spymaster and the adviser.
- For family, falling to Defiant takes knowledge back one step. A leader's ambition, once known, stays known unless it changes.
- A completed or impossible ambition is replaced over time, and the new one starts unknown.

### Omens

- When the player commits to a battle, a candidacy, a marriage or setting out on campaign, there is a chance of an omen, good or ill.
- **Heed** an ill omen: the action is put off and nothing is spent. **Ignore** it: the action goes ahead.
- The omen does not change the odds of the action. Its effects are on people: the loyalty or regard of Pious and Impious people who would know of it, strain, and sometimes a later event.
- Pious leaders and commanders put off their own action on an ill omen more often, and Impious ones less.
- This is separate from *naming* an ill omen to put off a vote, which keeps its rules. Naming one also counts as respect or abuse of omens only if an event says so.
- "Omen before battle" in the v2 campaign spec should use this system, not a second one.

### Character view

- The first ticket is an HTML mockup in the style of the existing v2 mockups, with a family member, a leader and a member of staff. **Nothing is built until the design lead approves it.**
- Starting layout for the mockup:
  - Top: portrait beside name, role, age, house and current status.
  - Three skills in one row; tapping one shows its breakdown.
  - Loyalty or regard as a single labelled bar, with the latest causes. Strain as a smaller bar beneath it.
  - Traits as chips: icon, name, small "i".
  - Ambition: unknown, hint or full, with what would reveal more.
  - Actions in a compact list below. Training becomes one row per skill.
- The approved layout is `plans/v2/mockups/14-character-view.html`. A relative's view also offers "Send to the legions".
- A person who is ill or captive cannot be trained. A person who is away still can.
- It replaces the family action sheet, and becomes the top of the leader sheet. Leader-only content (favours, secrets, memories) stays below it.

### Other

- New event support: conditions on a trait, loyalty stage or strain; casting by trait; outcomes that change traits, loyalty, strain or ambition knowledge. The event tool and the choice-impact text must handle all of them.
- New persisted fields need the save schema and a conversion of existing saves.
- Glossary entries: Trait, Loyalty, Strain (extended), Ambition (personal), Omen, and each loyalty stage.
- All numbers are placeholders in balance data.

## Testing Decisions

A good test does what a player would do and checks what they would see. It does not check private helpers or call order.

The two existing seams are enough, as agreed with the design lead:

1. **The store, with a fixed seed.** Prior art: the season, command and save suites. Cases:
   - Gaining then losing a trait returns the skill to where it was.
   - A Wavering governor, candidate and agent each do worse than a Loyal one from the same seed.
   - A Defiant son can refuse; nothing is spent; the shown odds match the rule.
   - Each behaviour rule warns first and then takes effect, for a relative and for a clan leader.
   - Strain rises and eases for a relative and for a clan leader, and survives a save and reload.
   - Heeding an ill omen puts the action off; ignoring it moves a Pious witness and not a neutral one.
   - An ambition goes unknown, hinted, known by each route.
   - An existing save loads with the same displayed skills.
   - The same seed and commands give the same state after a save and reload.
2. **The event content check**, extended for the new conditions, casting and effects.

The character view is checked by hand against the approved mockup. Balance is not asserted by unit tests.

## Out of Scope

- Household staff and the tutorial (own specs).
- Loyalty for clan leaders or clients.
- Skills beyond the existing three.
- Leaders acting on their ambitions beyond the effects above.
- Final trait icon art. Simple placeholder icons will do.

## Further Notes

- Refusals, live traits and loyalty penalties change how every game plays, not just the tutorial. Commit messages must say so.
- Historical: the sacred chickens story belongs to Publius Claudius Pulcher at Drepana in 249 BC. The game's Claudian leader is Ap. Claudius Pulcher, so giving him the trait is a nod, not a claim about him.
