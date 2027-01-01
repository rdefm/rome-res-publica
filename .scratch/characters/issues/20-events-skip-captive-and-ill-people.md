# 20 — Events do not cast captive or ill people

**What to build:** An event does not cast a relative who is captive or ill, so a prisoner cannot be smashing up a tavern in Rome.

**Blocked by:** none

**Relevant files:** `src/engine/castEngine.ts` (`candidates`, `isGone`, `dueFollowUps`), `src/engine/characterViewEngine.ts` (`unfitReason`), `src/engine/eventEngine.ts` (`isEventEligible`), `src/data/packages/`, `tools/event-tool/`, `__tests__/castFollowUps.test.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

Found in the review of ticket 06. `castEngine.candidates` checks role, age, regard and traits, but not `captivity` or `illSeasons`. This was true of events before ticket 06. The drinking events (`data/packages/drink-*.json`) make it more visible: a captive can break a tavern counter or come home sober from a physician.

- Before changing the filter, check whether any event casts a captive or ill person on purpose. If one does, it needs a way to keep doing so.
- A follow-up card whose cast member has since been captured or fallen ill needs a decision from the design lead: show the fallback (as for someone gone), wait, or show it anyway.
- Ask the design lead whether someone who is away (governing, ambassador, with an army) should be skipped too.
- The paterfamilias is never cast. Events about him, such as `drink-cure-pater` and `drink-trouble-pater`, are limited by conditions, so a captive or ill pater needs checking there as well.

- [ ] A captive or ill relative is not cast, and an event whose role can then not be filled is not eligible
- [ ] The design lead has decided the follow-up and "away" cases above, and they work that way
- [ ] Events about the paterfamilias do not arrive when he is not able to take part
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
