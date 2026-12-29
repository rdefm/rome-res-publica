# 04 — Effect checking: a mistyped effect fails the tests

**What to build:** A content writer who mistypes an effect or points a choice at a missing event gets a failing test naming the file, event, choice and bad token, instead of a choice that silently does nothing. Valid effects behave exactly as before.

**Blocked by:** None — can start immediately.

**Relevant files:** `specs/go-live/14-content-lint-and-typed-effects.md`, `src/engine/resourceEngine.ts`, `src/models/bill.ts`, `src/data/events.ts`, `scripts/eventAudit.ts`

**Status:** ready-for-agent

- [ ] One registry of effect tokens that the resolver dispatches through
- [ ] Unknown token throws in tests and dev, logs and skips in production
- [ ] A lint test covers every content source and every event reference
- [ ] A before-and-after test shows identical results for every effect string in content
- [ ] Typos found are fixed only where the intent is unambiguous; the rest are listed under Comments
