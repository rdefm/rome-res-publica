# 06 — The event format covers old events, proven on secret demands

**What to build:** The package format, card runner and event tool can express everything the old TypeScript events do. The two secret demands, including "The Price of Silence", are converted and can be opened and edited in the tool.

**Blocked by:** None — can start immediately

**Relevant files:** `src/models/event.ts`, `src/models/eventPackage.ts`, `src/engine/{packageLint,cardRunner,eventEngine,secretEngine}.ts`, `src/data/secretEvents.ts`, `src/data/packages/`, `src/data/eventPools.ts`, `tools/event-tool/`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Supports fixed skill-threshold checks (succeed if skill meets the number, bonuses included) alongside percentage checks; old checks keep their behaviour
- [ ] Supports outcome result text, client requirements, follow-ups, seasons, weights and code-injected notices whose title or body is filled in at runtime
- [ ] Where consequences live in code, text and choices are editable and the consequences are unchanged
- [ ] Both secret demands appear in the tool and play in the game as before
- [ ] Old and new events both keep working until ticket 11
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
