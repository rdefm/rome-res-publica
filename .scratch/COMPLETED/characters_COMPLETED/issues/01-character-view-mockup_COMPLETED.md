# 01 — Character view mockup

**What to build:** An HTML mockup of the one view used for every person, shown for a relative, a clan leader and a member of staff. Ticket 04 waits for the design lead to approve it.

**Blocked by:** None — can start immediately

**Relevant files:** `plans/v2/mockups/` (`06-familia.html`, `08-relationship.html`, `12-three-tabs.html` for style), `src/components/domus/CharacterActionModal.tsx`, `src/components/forum/LeaderDetailPanel.tsx`, `src/components/forum/PersonMemory.tsx`, `src/utils/theme.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

Starting layout: see "Character view" in the spec.

- [x] All three people are shown on a normal phone size, with the essentials visible without scrolling
- [x] Shows a skill breakdown open, a trait's "i" open, and an ambition unknown, hinted and known
- [x] Shows loyalty for the relative and staff, regard for the leader, and strain for the relative and leader
- [x] Shows a person who is away, captive or ill, and a trait warning
- [x] Shows an action with its chance of agreement and reasons, and a refusal
- [x] Every action available on a relative or leader today has a place
- [x] The design lead has approved it, recorded under `## Comments`

2027-01-01: Mockup at `plans/v2/mockups/14-character-view.html`, **awaiting the design lead's approval** (the ticket stays open until then). The open questions are listed in the mockup under "Please decide".

2027-01-01: **Approved by the design lead**, with two changes, now in the mockup: staff have strain as well as skills, traits and ambitions; no training while ill. Also agreed: "Send to the legions" on a relative's view, refusable training, the pater's layout, no training while captive, and the leader layout.
