# 01 — Brainstorm: schemes by the player and by NPCs

**What to do:** Talk through with the design lead what schemes are in this game, before any spec is written. The output is a set of decisions to write a spec from. Nothing is built.

**Status:** ready-for-human

**Relevant files:** `src/engine/secretEngine.ts`, `src/engine/trialEngine.ts` (`canFileProsecution`, `shouldTriggerTrial`), `src/engine/npcConsulEngine.ts`, `src/models/clan.ts` (`ClanLeader`), `src/data/offices.ts`, `src/data/packages/` (`loy-leak`, `rivals-agent-*`, `assassination-attempt`, `compromise-*`)

## The gap

The player cannot set out to undermine someone, turn two people against each other, trick them into a scandal or swindle them. NPCs cannot do this to one another, and do little of it to the player.

## What exists today (checked 2027-01-02; not an exhaustive audit)

**Rivals against the player**
- Hostile leaders gather secrets on relatives (`npcGatherTick`) or find out compromising choices (`latentSecretDiscoveryTick`), then leverage, extort or expose them (`npcSecretDecision`).
- Hostile clans bring prosecutions (`shouldTriggerTrial`).
- The other consul can oppose the family's bills (`npcConsulEngine`).
- Scripted events, for example an assassination attempt and an agent in the household.

**The player against rivals**
- Gather intelligence and Audit a Rival, then leverage, extort or burn the secret.
- Prosecution.
- Hostile office powers, for example blacklisting from the courts, the Censor's mark, summoning to account and proscription.

**Not found**
- Any regard or quarrel between two NPCs. `ClanLeader.relationship` is towards the player only.
- Any scheme with stages: planned, worked over several seasons, open to discovery or interruption.
- Any way to fabricate a scandal or swindle someone.

## Questions to settle

1. Which schemes? Candidates: undermine a standing, sour a relationship, engineer a scandal, swindle, steal a client or ally, sabotage a candidacy or command.
2. Is a scheme one roll, like gathering, or a thing that runs over seasons with stages? What does it cost: blocks, money, Fides, an agent's time?
3. Who can be targeted, and who can carry it out: family, clients, staff?
4. What happens when it is found out?
5. Do NPCs need regard for each other? Without it, "worsen their relationship with someone" can only mean their relationship with the player. This is likely the largest single piece of work.
6. Which NPCs scheme, how often, and how does the player learn of it and answer?
7. How does this fit with secrets, trials and elections (`.scratch/elections/`), so that there is one system and not two?
8. What part do Intrigus, the spymaster and loyalty (disloyal family or staff helping a rival) play?

## Carried over from household staff ticket 09

The spymaster does not yet help with these. Decide here, or split off sooner:
- Rivals discovering compromising choices (`latentSecretDiscoveryTick`) ignores the spymaster's defence.
- Audit a Rival and Discredit get no spymaster bonus of their own (only the pater's added Intrigus).

## Comments
