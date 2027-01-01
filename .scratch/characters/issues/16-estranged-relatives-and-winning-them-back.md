# 16 — Estranged relatives, and winning them back

**What to build:** Estranged relatives bring trouble through events: scandal, leaked secrets, a break with the house. Other events let the player build loyalty with a particular relative through the choices made.

**Blocked by:** 06, 09

**Relevant files:** `src/data/packages/` and its `index.ts`, `plans/rome-event-writing-guide.md`, `src/engine/{effectRegistry,secretEngine,castEngine}.ts`, `tools/event-tool/`, `__tests__/{contentLint,randomPackages}.test.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Everything here is an ordinary event package. Loyalty changes only for the relative involved.
- Loyalty-building events are for relatives at any stage, not only for repair, and each should have choices that gain, lose or hold loyalty. Asked for by the design lead on 2027-01-01.
- A break with the house always comes as an event with a way to respond, never a silent removal.
- *Aggressive*, *content*, *ambitious* and *cautious* should open or change some choices here.

- [ ] Scandal, leaked secret and break-with-the-house events can happen to an Estranged relative and not to a Loyal one
- [ ] A break can be answered, and leaves the family consistent if it happens, including heirs and posts
- [ ] Several events let choices raise or lower one relative's loyalty, at any stage
- [ ] An Estranged relative can be brought back to Loyal through play
- [ ] Each of the four personality traits matters in at least one event, and its description says so
- [ ] The commit message says what changes in play
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
