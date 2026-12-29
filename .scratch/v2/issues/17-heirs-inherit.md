# 17 — Heirs inherit

**What to build:** When the *pater familias* dies, the heir takes on the house, clients, friendships, feuds and favours owed and owing. Sons own nothing while their father lives.

**Blocked by:** 14 — People and favours; 16 — Named clients.

**Relevant files:** `src/engine/inheritanceEngine.ts`, `src/models/character.ts`, `src/state/gameStore.ts`, `__tests__/inheritanceEngine.test.ts`

**Status:** ready-for-agent

- [ ] Obligations and feuds pass to the heir, weakened where the tie was personal
- [ ] Clients pass, and some may need winning over
- [ ] The succession summary lists what was inherited
- [ ] No son holds money or property while the father lives

## Comments

**From ticket 12:**
- Summonses (ticket 12) and succession, from reading the code, not tested: a death at season end leaves the heir with no summons in the first season; a mid-season death passes the current one, and any decision to stay away, to the heir. Decide whether that is wanted.
