# 04 — Effect checking: a mistyped effect fails the tests

**What to build:** A content writer who mistypes an effect or points a choice at a missing event gets a failing test naming the file, event, choice and bad token, instead of a choice that silently does nothing. Valid effects behave exactly as before.

**Blocked by:** None — can start immediately.

**Relevant files:** `specs/go-live/14-content-lint-and-typed-effects.md`, `src/engine/resourceEngine.ts`, `src/models/bill.ts`, `src/data/events.ts`, `scripts/eventAudit.ts`

**Status:** ready-for-agent

- [x] One registry of effect tokens that the resolver dispatches through
- [x] Unknown token throws in tests and dev, logs and skips in production
- [x] A lint test covers every content source and every event reference
- [x] A before-and-after test shows identical results for every effect string in content
- [x] Typos found are fixed only where the intent is unambiguous; the rest are listed under Comments

## Comments

First lint run and review. All three finds had unambiguous intent and are fixed; all change what a player sees:

- `tableRefuseMamertineBill` (`warEvents.ts`, evt-messana-appeal 'refuse') was silently dropped: the resolver only looked for it among colon tokens. Refusing Messana now tables the motion.
- `evt-command-lapsed` and `evt-command-lapsed-death` (`turnSequencer.ts`) had no EventDef, so the notice never rendered. Both defs added to `events.ts`.

- Ending a local war (ratified treaty or dictated terms) injected ids suffixed with the war id (`warEngine.ts`), which no def could match, so the notice never rendered. Now static ids with defs in `warEvents.ts`.

Not changed, worth a later look: the `blackmail` token reads clans from the pre-effect state, so it would overwrite an earlier clan change in the same string (no content does this).

No mistyped tokens in content; nothing left ambiguous.

Not in this ticket (spec 14 items): event-cycle detection, flag read/write cross-check, terminal-choice text check, typed builders, splitting `events.ts`. City-event effects keep their own grammar (linted, but `resolveCityEventEffect` still skips bad tokens at runtime).
