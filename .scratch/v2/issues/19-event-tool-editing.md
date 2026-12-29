# 19 — Event tool: editing

**What to build:** A desktop tool opens event files, shows the branch flowchart, edits cards and choices, previews them at phone size, keeps check notes, comments and private notes, picks card images, and saves. It runs the same checks as the tests and will not save a broken package over a good one without saying so. Read the veins storyboard tool first and build slimmer.

**Blocked by:** 06 — First card from a data file, with visible odds.

**Relevant files:** `tools/`, `package.json` (build script; an explicit tooling change), the card runner from ticket 06, `plans/v2/mockups/11-event-tool.html`, `C:/Users/richa/Documents/veins/tools/storyboard.html`

**Status:** ready-for-agent

- [ ] Opens and saves one file per event with no data lost
- [ ] Flowchart, card editor and phone preview
- [ ] Shows lint errors in plain words and blocks publishing while any remain
- [ ] Image picker per card
- [ ] No observation picks, shot lists or image generation
