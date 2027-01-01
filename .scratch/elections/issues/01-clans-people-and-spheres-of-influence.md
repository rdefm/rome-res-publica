# 01 — Brainstorm: clans, people and spheres of influence

**What to build:** Decisions, not code. A grilling session with the design lead on how clans and people are structured, and so who can stand for office. The outcome is written up, and tickets 02 to 05 are revised to match.

**Blocked by:** None — can start immediately

**Relevant files:** `src/models/{clan,character,client}.ts`, `src/data/{startingClans,electionCandidates}.ts`, `src/engine/{electionEngine,commandEngine,clientEngine,patronEngine,reputationEngine}.ts`

**Type:** grilling

**Status:** needs-info

Ideas from the design lead (2027-01-01):

- The named clans are too few to fill every office. Today outsiders of no great house, who are only a name and a strength, make up the field.
- Either keep candidates from outside the named clans, or move to **spheres of influence**: the paters of the big clans have clients who can run for office. This means clients of every rank, up to senatorial.
- The player could become a client of a big player.
- Rival paters would need rules for whom they put forward, and for which office.

Questions to start from:

- Is an outsider a lasting person, with a career and traits, or a name for one count?
- What does a pater get when a client of theirs wins? What does that client owe?
- How do today's clients relate to senatorial clients?
- Can the player be a client and a patron at once? How does that start and end?
- What happens to regard, favours, secrets and trials for people under a sphere?
- How do existing saves convert?

- [ ] The design lead has decided who can stand for office and where they come from
- [ ] The decisions are written up
- [ ] Tickets 02 to 05 are revised to match, and marked `ready-for-agent` where nothing is left open
