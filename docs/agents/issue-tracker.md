# Issue tracker: Local Markdown

Issues and specs (you may know a spec as a PRD) for this repo live as markdown files in `.scratch/`.

Same convention as the veins repo. The older `specs/go-live/` specs stay where they are.

v2 work happens on the `v2` branch.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01` — never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- A **Relevant files** field lists real file paths the ticket is expected to touch or needs to read, plus specific `SITEMAP.md` section headers where useful — capture these live during exploration, since that's cheaper than a downstream fresh-context `implement` session re-deriving them from scratch, even though some will drift over time
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` (creating the directory if needed).

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Completion

The five canonical triage roles (see `triage-labels.md`) are pre-work routing only — none of them mean "done." When a ticket's work lands, mark it done by renaming the file, appending `_COMPLETED` to the end of the filename, before the `.md` extension — e.g. `01-districts-data-travel-rule.md` → `01-districts-data-travel-rule_COMPLETED.md`. This renamed-file signal replaces a `Status: done` line; use `Status: wontfix` on the (unrenamed) file instead if a ticket is abandoned rather than completed. The file stays in the same directory — only the filename changes, never move it elsewhere or delete it. Git history is the audit trail; `ls .scratch/<feature-slug>/issues/` should always reflect the current backlog, with `_COMPLETED` tickets visibly closed out in place rather than removed.

**Commit as one.** Rename the file in the same commit as the implementation it closes out — stage the rename alongside the code changes, one commit, not a separate "mark ticket completed" commit afterward. Two commits per ticket was the old pattern (see git history before this note); it's needless commit overhead for a rename that has no reason to stand alone.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` — the Notes / Decisions-so-far / Fog body.
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
