# Rome: Res Publica — v2 Vision

**Status:** agreed direction, not yet a spec · **Date:** 2026-12-29 · **Scope:** Chapter 1 (First Punic War, from 264 BC)

This records what the design lead and Claude agreed in discussion. It sets no balance numbers. Specs and tickets come later. §12 covers law cases, including all the recommendations for the legal revamp.

## 1. The aim

The game should feel like **being the head of one Roman household**, not managing five menus. The house is home, the season is told through the *pater familias*'s day, and political standing is something you can see and feel growing.

**Release:** revise first, ship when the design lead judges it ready. Technical go-live work (`specs/go-live/`) can run alongside. The first-hour redesign spec (`08`) is paused because this revision replaces the screens it would polish.

## 2. Accuracy rule

As historically accurate as possible. Where accuracy would cost gameplay or fun, **flag it and let the design lead decide**, case by case. Evidence for 264 BC is thin (Livy's books for these years are lost), so say when something is reconstruction.

| Item | Decision |
|---|---|
| Public baths | Later habit. Rest happens at home or in the garden. |
| Money | Bronze *asses*. No denarius (introduced c. 211 BC). |
| Factions | Family alliances. No "Optimates" / "Populares" (late Republic). |
| Junior senators | Rarely speak; give them backroom moves. |
| Sons | Own nothing while their father lives (*patria potestas*). |
| Child deaths | Common historically; softened. |
| Tribunes | Ten, one-year terms. |
| Laws | Passed by the people's assemblies, not the Senate. |
| Dining couches | Keep, though how common reclining was in a modest house is uncertain. |
| Senate speaking number | Keep a precise number, though sources don't support that precision. |
| Atrium layout | A typical atrium house, partly based on later examples. |
| Freed slaves as clients | Include plainly; not a reward button. |
| Patron rank ladder | A game invention; keep it recognised as such. |
| Patron arguing a client's private suit | Generally not allowed in formal procedure (unverified). The player argues the case anyway. |

## 3. Two starts

| | Gens Sergia (patrician) | Junii Bruti (plebeian) |
|---|---|---|
| Problem | Old name, faded fortunes | Rising, with something to prove |
| Path | Priesthoods, offices, one of the two consulships | Tribunate, then higher office |
| Power | Ancestry and connections | Veto, proposing laws to the plebs, personal protection |

- "Brutus" as a patrician house is replaced by the Sergii. The Brutii stay as the plebeian, Tribune-focused start.
- Patricians cannot be Tribune of the Plebs.
- A Tribune may not sleep outside the city, and their door stands open to plebeians.

## 4. The house

One house that deepens over generations. Upgrading and moving stays possible but is rare and story-driven (fire, debt, inheritance, a great triumph).

- The home screen is a **floorplan** of an inward-facing atrium house: street door and *tabernae*, atrium with rain basin, shrine and loom, *cubicula*, *alae* with ancestor masks, *tablinum*, dining room, kitchen, stores, *hortus*.
- Rooms have fixed places. The house changes through condition, furnishing, use, occupants and art, not by building new rooms.
- Every room shows who is in it and what needs attention.

## 5. The day

The game does **not** simulate each day. Each season the player sets how the *pater* spent it, one choice per time block.

| Block | Examples | Where |
|---|---|---|
| Morning | Receive clients, hear a petition, give legal advice | Atrium |
| Midday | Senate, court, public meeting, canvassing | Forum |
| Afternoon | Exercise, accounts and investments, the farm, teach a son, rest | Tablinum, garden, Field of Mars |
| Evening | Invite guests: build an alliance or ask a favour | Dining room |

- **One choice per block.**
- Last season's plan is pre-filled; events disrupt it.
- War changes the day: a man on campaign gets camp blocks and someone else runs the house.
- **Strain** builds up and has consequences (illness, poor judgement, early death), so rest is a real choice.
- The day blocks are **the main way the player acts across the whole game**. Other tabs are for looking things up and managing detail.
- Petitioners are the morning block. A Tribune gets the same moment with different visitors.

## 6. Tabs

Five tabs become four.

| Tab | Holds |
|---|---|
| Domus | The floorplan and the season plan |
| Familia | Family, clients, household, ancestors |
| Roma | People, Senate, offices, laws |
| Orbis | War, lands, allies, holdings |

One main button moves the player forward, from planning to ending the season.

## 7. Senate and assemblies

- The Senate **advises** (*senatus consultum*). The assemblies make law, elect and declare war.
- A magistrate puts a question; opinions are asked **in order of rank**.
- The player watches opinions stack up, then backs a speaker, asks to speak (risky), amends, or stays silent.
- A junior senator's power is their vote, attendance and loyalty. A senior one frames the debate and others follow.
- Rising in rank moves the player up the speaking order.
- Big matters go on to an assembly vote, where clients count.
- Opening example: the Senate cannot agree on helping the Mamertines, so the consuls take it to the people.

## 8. Relationships, clients and standing

- Deal with **people**, with clans behind them. Each wants something.
- **Obligations are remembered** (favours owed and owing) and matter more than a score. Old friendships and feuds pass to heirs.
- **Clients are named people** with a need and a use (veteran, freedman, tenant farmer).
- Clients are earned: legal defence, loans in a bad harvest, manumission, leading men in war, inheritance. Later, whole communities.
- Clients have a cost. Neglected ones drift away.
- Rank is visible: more callers at the door, a bigger escort to the Forum, an earlier turn in the Senate.
- A patrician's long goal is to become *princeps senatus*.

## 9. Events

- **Triggered** by day-block choices plus conditions, including delayed follow-ups ("three seasons later").
- **Choices** are free, cost resources, spend a favour, or roll a check.
- **Checks are chance-based with visible odds.** The random seed is fixed so reloading cannot reroll (`specs/go-live/05-seeded-rng.md`).
- **Results** change resources, relationships, clients or traits and can lead to another card. Success and failure can lead to different cards. Failure opens story, not only a penalty.
- About **one or two events a season**.
- Favour reusable events with a changing cast. Content volume is the main cost.
- Existing events are converted **selectively**.

## 10. The event tool

Desktop only. Borrows from the storyboard tool in `rdefm/veins-of-london` (`tools/storyboard.html`), built slimmer.

- **Keep:** branch flowchart, card editor, phone preview, plain-language check notes beside real numbers, comments for Claude and private notes, broken-link checks before publishing, per-card image picker.
- **Add:** trigger and cast editing, relationship and client pickers, odds preview for a sample family.
- **Later:** shot lists and the image-generation pipeline.
- **Leave out:** observation picks. (Hubs are needed for law cases; see §12.)
- Each event is its own file. Typed effects and content lint (`specs/go-live/14-content-lint-and-typed-effects.md`) are a natural foundation.

## 11. Long-term ambition: three chapters

Not in scope now. Recorded so v2 decisions don't rule it out.

1. **First Punic War**
2. **Second Punic War**
3. **Sulla and Marius, and/or the triumvirates**

The player follows one family through all three and lives its saga. Play changes with the times (luxury and mansions, provinces and corruption, standing courts, factional violence).

Implications for now: keep the family, house, ancestors and obligations in a form that can carry forward; keep era-specific content (money, charges, institutions, house layout) in data, not hard-coded.

## 12. Law cases

A prominent pillar. **Rebuild**, reusing the current system where it makes sense. Historical basis: [`roman-law-research.md`](roman-law-research.md).

Law is where clients, favours, enemies and reputation meet.

### Why rebuild
The v1 pipeline (filing, preparation, trial day, verdict) is sound, but as a game:
- Nearly everything adds to one number, so the best play is to buy all you can afford.
- There is no case: no facts to uncover and no question of guilt.
- Responses pass or fail predictably, and auto-resolve picks the best one, so there is no suspense.
- Cases start rarely.
- Standing courts, juries and most of its charges belong to a later era.

Patching it (limited preparation, hidden information, chance) would be cheaper but still would not put a real case in it.

### Principles
- A case is a **large, complex event**: much to uncover, many choices, many different outcomes.
- The player **can learn their client is in the wrong and defend them anyway**. This is the central dilemma.
- Exile stays as a punishment; execution is dropped in most cases.
- **Defence cases** are fleshed out in particular.
- A **Tribune** gets to be the accuser.

### Two kinds of case

| | Private suits | Trials before the people |
|---|---|---|
| How often | A few a year | A few per run |
| Arrives | A client or kinsman at the door | A tribune or aedile accuses someone |
| Decided by | One citizen judge | An assembly, after three public hearings |
| What wins (a judge favours law; a crowd favours standing and emotion) | Law, correct form, witnesses, the patron's weight | Standing, service, sympathy, friends, and the facts |
| Stakes | Clients, money, favours owed | Career, fortune, exile |

### Structure of a case

A case is built in the event tool as one package:

1. **The request.** Who asks, what you owe them, what refusing costs.
2. **Investigation.** A hub of leads. Each costs time (a day block), so not all can be followed. The underlying truth can vary between runs (in the right, in the wrong, somewhere between).
3. **Preparation.** Arguments, witnesses, friends and gifts, unlocked by what was found, who owes you and your ancestors.
4. **Hearings.** You and the opponent answer each other over about three rounds: law, facts, witnesses, character and pity. The audience's mood is visible and shifts. Later options depend on earlier ones.
5. **Judgment.** A judge's ruling or a vote.
6. **Aftermath.** Obligations, enmities and follow-ups that return seasons later.

Ways out along the way: settle, drop the client, get an adjournment (an omen, a veto, a storm), go into exile, or lose control of the crowd.

### Defending
Defence takes three forms: a client (private suit), a kinsman (trial before the people), and a friend or ally whose cause you choose to take up. Choosing whether to take a case is itself a decision.

### Seed cases for writing
- **The veteran's debt** (private, defence): he owes the money, but the interest may be unlawful. Pay, argue the form, find the witness, or let him be taken.
- **The boundary stone** (private, defence): your tenant may have moved it. The neighbour is a Fabian client.
- **The lost fleet** (public, defence): a kinsman blamed for a defeat and an ignored omen. Modelled on Claudius Pulcher, 249 BC.

### Writing load and risk
The risk is a second game inside the game, with a great deal of writing.
- Big cases are written one by one in the event tool.
- Ordinary private suits use a few **reusable templates** with a changing cast.

### What this asks of the event tool
Big cases cannot be plain branching trees; they multiply too fast. They need:
- **Hubs** (return to the same card and pick another lead). An exception to leaving loops out of the event tool.
- **Case state**: clues found, audience leaning, client trust, opponent's position.
- Choices shown or locked according to that state.
- Randomised truth, and a play-through that can start from any state.

### Reuse from v1

| Reuse | Replace |
|---|---|
| Filing and countdown | The single "prep strength" number |
| Secrets as evidence, witnesses, bribes, ancestors | The three drawn courtroom beats |
| Outcome consequences, malicious-prosecution rebound | Deterministic responses and best-pick auto-resolve |
| Jury leaning, as audience leaning | Late Republic charges and jury (keep as data for chapter 3) |

### Accuracy
A patron generally could not bring a formal private action in a client's name (unverified background; see research §1). Strictly followed, the player would only advise and stand beside them. **The player argues the case anyway.** Verify the history before writing player-facing text.

## 13. Not yet designed

- The campaign version of the day.
- How holding an office changes the blocks.
- Assembly votes and elections.
- Familia sub-tabs beyond Family.
- Balance numbers of every kind.
- Save migration from v1.

## 14. Planned spec split

1. House and day.
2. Senate and assemblies.
3. Relationships and clients.
4. Events and the event tool.
5. Law cases.

## 15. Mockups

Concepts only: names and numbers are placeholders. PNGs and standalone HTML copies are in [`mockups/`](mockups/). The editable canvas is at <https://claude.ai/artifact/EE6WNgnY67c8f9LGhRi5cp>.

| # | Screen | PNG | HTML |
|---|---|---|---|
| 1 | The house (home) | [png](mockups/01-house.png) | [html](mockups/01-house.html) |
| 2 | The season plan | [png](mockups/02-season-plan.png) | [html](mockups/02-season-plan.html) |
| 3 | Evening: the cena | [png](mockups/03-cena.png) | [html](mockups/03-cena.html) |
| 4 | Midday: the Senate | [png](mockups/04-senate.png) | [html](mockups/04-senate.html) |
| 5 | Morning block as Tribune | [png](mockups/05-tribune-morning.png) | [html](mockups/05-tribune-morning.html) |
| 6 | Familia tab | [png](mockups/06-familia.png) | [html](mockups/06-familia.html) |
| 7 | Roma tab | [png](mockups/07-roma.png) | [html](mockups/07-roma.html) |
| 8 | A relationship | [png](mockups/08-relationship.png) | [html](mockups/08-relationship.html) |
| 9 | Orbis tab | [png](mockups/09-orbis.png) | [html](mockups/09-orbis.html) |
| 10 | An event card | [png](mockups/10-event-card.png) | [html](mockups/10-event-card.html) |
| 11 | Event tool (desktop) | [png](mockups/11-event-tool.png) | [html](mockups/11-event-tool.html) |

The HTML copies are static: they show layout and links between screens, not the canvas's tap behaviour.
