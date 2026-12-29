# 19 — Event tool: editing

**What to build:** A desktop tool opens event files, shows the branch flowchart, edits cards and choices, previews them at phone size, keeps check notes, comments and private notes, picks card images, and saves. It runs the same checks as the tests and will not save a broken package over a good one without saying so. Read the veins storyboard tool first and build slimmer.

**Blocked by:** 06 — First card from a data file, with visible odds.

**Favours (from ticket 14):** the writer can make a favour winnable and spendable from the choice editor, without typing effect strings or data.

- **Win:** on a success or failure outcome, add "they owe you" or "you owe them", with the person and the reason. This writes `createObligation:person:theyOwe|youOwe:reason`.
- **Spend as a price:** on a choice, "costs a favour from" a person. This writes `cost.favour`; the game spends it and locks the choice when that person owes nothing.
- **Settle in an outcome:** repay or call in (`spendObligation`), or set aside (`cancelObligation`).
- **Offer at dinner (from ticket 15):** an event can be listed as a favour to ask a guest. This writes `trigger: 'favour'`, a `favour` listing (label, what is gained, optional base chance) and a leader cast role called `guest`.
- The person is a clan leader or a leader cast role from the file. A reason may name a role as `{role}` and may not contain `:` or `|`.

**Relevant files:** `tools/`, `package.json` (build script; an explicit tooling change), the card runner from ticket 06, `plans/v2/mockups/11-event-tool.html`, `C:/Users/richa/Documents/veins/tools/storyboard.html`, `src/models/eventPackage.ts`, `src/engine/effectRegistry.ts`, `src/engine/packageLint.ts`

**Status:** ready-for-agent

- [ ] Opens and saves one file per event with no data lost
- [ ] Flowchart, card editor and phone preview
- [ ] Shows lint errors in plain words and blocks publishing while any remain
- [ ] Image picker per card
- [ ] An event can be offered as a favour at dinner
- [ ] A choice outcome can win a favour, either way round, with a person and a reason
- [ ] A choice can be priced in a favour, and an outcome can spend or set aside one
- [ ] The phone preview shows the favour price and the locked reason
- [ ] No observation picks, shot lists or image generation
