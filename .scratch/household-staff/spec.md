# Spec: Household staff

**Status:** ready-for-agent

Agreed with the design lead on 2027-01-01. Needs [Characters](../characters/spec.md) first: traits, loyalty, personal ambitions, effective skill and the character view.

Points marked **(assumed)** were not put to the design lead. Check them before building the part they affect.

## Problem Statement

I cannot surround myself with capable people. Clients bring votes and small random bonuses, but I cannot hire a teacher for my son, a guard for myself or someone to run my spies. In the field I can only give posts to relatives or to rivals' kinsmen.

## Solution

I can take on named people as **household staff**: a tutor, a bodyguard, a steward, an adviser and a spymaster, one of each. Each has skill, traits, loyalty and a wage. I find them by searching, by luck, or by promoting a client who has proved himself. Experienced soldiers can also serve as **lieutenants** in the army's existing officer posts. Clients remain my political following.

## User Stories

### Roles

1. As a player, I want a tutor who makes lessons succeed more often, so that the next generation is better prepared.
2. As a player, I want a bodyguard who adds to a person's Martial, so that a weak fighter is covered.
3. As a player, I want a bodyguard to make attacks on that person less likely to succeed, so that he does his job.
4. As a player, I want a steward who improves income from the house and its investments, so that good management pays.
5. As a player, I want an adviser who adds to a person's Rhetoric and improves the odds of political actions, so that counsel helps my career.
6. As a player, I want the adviser also to improve my chance of learning someone's ambition, so that an old diplomat's reading of people is useful.
7. As a player, I want a spymaster who adds to my Intrigus and to espionage, so that I can play in the shadows.
8. As a player, I want the spymaster to help uncover ambitions and hostile agents, so that he protects as well as attacks.
9. As a player, I want to assign a tutor, bodyguard or adviser to one family member and change it later, so that help goes where it is needed.
10. As a player, I want one of each household role, so that the choice is about who, not how many.
11. As a player, I want every bonus shown wherever it applies, so that I can see what I pay for.

### Finding people

12. As a player, I want to spend a block and some money searching for a chosen role, so that I can plan.
13. As a player, I want to compare candidates by skill, wage and visible traits, so that I make a real choice.
14. As a player, I want a candidate sometimes to have a trait I cannot see yet, so that hiring carries some risk.
15. As a player, I want to be told that something is hidden, so that the risk is fair.
16. As a player, I want friendly leaders, good clients and army service to bring better candidates, so that my standing matters.
17. As a player, I want to turn all candidates down, so that I am not forced to hire.
18. As a player, I want events to offer unusual people now and then, so that luck plays a part.
19. As a player, I want a veteran who served under me to offer his service, so that campaigns leave a mark.
20. As a player, I want to promote an outstanding client, so that loyalty is rewarded.
21. As a player, I want to know what I lose when a client becomes staff, so that it is a fair trade.

### Keeping them

22. As a player, I want wages in my seasonal income forecast and report, so that the cost is never hidden.
23. As a player, I want unpaid staff to lose loyalty and eventually leave, so that overspending has consequences.
24. As a player, I want a warning before someone leaves, so that I can respond.
25. As a player, I want disloyal staff to do worse, then refuse, then cause trouble, as family do, so that I learn one rule.
26. As a player, I want a disloyal steward to cheat me or a disloyal spymaster to sell secrets, so that trust in these roles matters.
27. As a player, I want staff to have ambitions I can learn, so that I can keep them happy.
28. As a player, I want to dismiss someone, so that I can correct a mistake.
29. As a player, I want staff to age, die or retire, so that they are people.
30. As a player, I want staff to stay with the house when the pater dies, so that my heir inherits them.
31. As a player, I want to see staff in the same character view as everyone else, so that it is familiar.
32. As a player, I want a clear place in Domus that lists my staff and empty roles, so that I can manage them.

### Lieutenants

33. As a commander, I want to give an officer post to a proven soldier in my service, so that I am not limited to relatives.
34. As a commander, I want a lieutenant's skill to help as a kinsman's would, so that he is worth appointing.
35. As a governor on campaign, I want to take a lieutenant as my officer, so that this works outside a consul's army too.
36. As a player, I want Roman rules on posts to hold, so that a freedman cannot be legate.
37. As a player, I want a lieutenant to risk wounds, capture or death, so that taking him to war is a real decision.
38. As a player, I want to see that a man away at war is not serving at home, so that I can plan for it.

### Content

39. As an event writer, I want to require a role, cast a member of staff, and hire, dismiss or change one, so that I can write for them.

## Implementation Decisions

### Who staff are

- Staff are a new kind of person: id, name, age, role, skills, traits, loyalty, strain, ambition, wage, whom they serve, and where they came from.
- Staff strain works as it does for relatives, with the same trait rules (design lead, 2027-01-01). They are neither family nor clients, take no client place and cannot inherit.
- Lives in a new pure engine, with role definitions in data. The characters engine supplies traits, loyalty, refusal and effective skill.

### Household roles

| Role | Serves | Effect |
|---|---|---|
| Tutor | One young family member | Raises the chance that lessons take and improves growth |
| Bodyguard | One family member | Adds Martial; reduces harm from attacks on that person |
| Steward | The house | Raises income from house, shops and investments |
| Adviser | One family member | Adds Rhetoric; improves that person's political odds; improves the chance to learn ambitions |
| Spymaster | The house | Adds to the pater's Intrigus; improves espionage and its defence; improves the chance to learn ambitions |

- The tutor is a learned freedman or a Greek from southern Italy, and the text treats him as a novelty for the time (design lead, 2027-01-01).
- Defiant staff may refuse a change of whom they serve, and a military post (design lead, 2027-01-01).
- One person per role. The limit otherwise is wages. **No other cap.**
- Size of effect depends on the person's own skill and loyalty. Skill bonuses go through the effective-skill function, so they reach every rule at once.
- "Political odds" means speeches, canvassing, favours and petitions made by the person advised.
- A bodyguard applies to events that mark themselves as an attack on a person. The existing assassination event is the first.
- The spymaster is never required for the espionage that exists today.

### Finding staff

- Searching is a day option for a chosen role. It costs a block and money, and gives a small set of candidates that season. They leave at the season's end. Searches have no limit beyond blocks and money (design lead, 2027-01-01).
- Candidate quality depends on regard of allied leaders, clients and army service. Hidden traits are flagged as "something is not clear" and come out through time, the spymaster or an event.
- Hiring when the role is filled asks the player to replace the present holder.
- Chance offers are event packages.
- A client can be promoted after four seasons in a row without being neglected (design lead, 2027-01-01). He leaves the client list with his bonus, and starts with high loyalty.

### Wages and leaving

- Wages are due each season end and appear as their own ledger line and in the forecast.
- If the house cannot pay everyone, the player is warned, unpaid staff lose loyalty, and those at the lowest stage may leave.
- Staff age at the yearly rollover with the family, using the same mortality approach.
- On succession staff stay, and all of them lose a little loyalty (design lead, 2027-01-01).

### Lieutenants

- A lieutenant is staff without a household role. There is no fixed number: posts and wages limit them. He is found by search or through events after service.
- He fills the existing posts: military tribune or prefect in a consul's command, and the officer place in a governor's campaign. The same service requirements apply. Legate stays for senators only.
- A bodyguard or other member of staff with army service may take a post too, and gives no household bonus while away.
- Results, rewards and losses for officers follow the existing rules and apply to staff. Open v2-revisions tickets 22 (dead or captive men leave the campaign) and 23 (officers receive their rewards) should land first.

### Interface

- The first ticket is an HTML mockup. **Nothing is built until the design lead approves it.**
- Domus gains a Household row under its Family section, opening a sheet with five role places and a list of lieutenants **(assumed placement; the mockup in ticket 01 settles it)**. It shows a gold mark when someone is unpaid, about to leave or has candidates waiting.
- People open in the shared character view.
- Glossary entries for staff, each role, wage and lieutenant.

### Other

- The existing "steward" wording (letters to the steward while away) stays. With a steward hired, his name is used.
- The existing events about a house tutor and a steward's request are revised so they do not contradict the new roles.
- New persisted fields need the save schema. Existing saves start with no staff.
- All numbers are placeholders in balance data.

## Testing Decisions

A good test does what a player would do and checks what they would see.

The existing two seams are enough, as agreed with the design lead:

1. **The store, with a fixed seed.** Prior art: client, officer and season suites. Cases:
   - Search, compare, hire, and see the bonus in the action it affects, for each role.
   - Reassigning moves the bonus from one person to the other.
   - Unpaid wages lower loyalty, warn, then lose the person.
   - A promoted client leaves the client list and becomes staff.
   - A lieutenant takes a post, gives no bonus at home while away, and cannot be legate.
   - Staff survive succession and a save and reload.
   - With a tutor, the shown lesson odds match the rule.
2. **The event content check**, extended for roles, casting and staff effects.

Screens are checked by hand. Balance is not asserted by unit tests.

## Out of Scope

- Ordinary slaves and servants of the house.
- Staff for clan leaders.
- New officer posts or changes to battle rules.
- More than one person per household role.
- A day of their own for staff.

## Further Notes

- The v2 campaign spec has a freedman steward run the house when no relative is at home. When that is built, a hired steward should be that man.
