# 17 — Heirs inherit

**What to build:** When the *pater familias* dies, the heir takes on the house, clients, friendships, feuds and favours owed and owing. Sons own nothing while their father lives.

**Blocked by:** 14 — People and favours; 16 — Named clients.

**Relevant files:** `src/engine/inheritanceEngine.ts`, `src/models/character.ts`, `src/state/gameStore.ts`, `__tests__/inheritanceEngine.test.ts`

**Status:** ready-for-agent

- [x] Obligations and feuds pass to the heir, weakened where the tie was personal
- [x] Clients pass, and some may need winning over
- [x] The succession summary lists what was inherited
- [x] No son holds money or property while the father lives

## Comments

**From ticket 12:**
- Summonses (ticket 12) and succession, from reading the code, not tested: a death at season end leaves the heir with no summons in the first season; a mid-season death passes the current one, and any decision to stay away, to the heir. Decide whether that is wanted.

**Decided in ticket 17:**
- Weakened: each leader's regard is halved and open favours show as fading. Clan standing passes whole.
- Each local client has a 1 in 3 chance (placeholder) of starting warned.
- Summonses: the heir starts clean. A dealt summons stands but the choice to stay away is cleared; a season-end death still gives none that season.

**Left open for the design lead:**
- Halved regard under 25 counts as hostile for the yearly drift (`reputationEngine.deriveRelationshipAnchor`), so most warm leaders sink to 15 afterwards.
- Settled after the ticket: `married` and `alliance` bonds pass unchanged, as ties between houses.
