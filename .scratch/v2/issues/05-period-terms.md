# 05 — Period terms: asses, and no Optimates or Populares

**What to build:** Everything the player reads calls money bronze *asses*, and no text says denarius, Optimates or Populares. Factions read as family alliances. Amounts and balance are unchanged.

**Blocked by:** None — can start immediately.

**Relevant files:** `src/data/glossaryTerms.ts`, `src/models/clan.ts`, `src/models/bill.ts`, `src/data/`, `src/components/`, `src/screens/`, `plans/v2/v2_vision.md` section 2

**Status:** ready-for-agent

- [x] No player-facing "denarius", "denarii", "Optimates" or "Populares"
- [x] The money name is defined once in data, so a later chapter can change it
- [x] Glossary covers asses and family alliances
- [x] Internal identifiers may stay; note under Comments which ones do

## Comments

- Names shown to the player live in `src/data/terms.ts`. The design lead chose "Old Houses" and "Plebeian Houses" for the two alliances.
- "Gold" was a second name for the same money, so it now reads "Asses" too. Lowercase "gold" meaning the metal stays.
- Internal identifiers that stay: the `denarii` store and save key, and `*Denarii` fields and balance constants; the `gold` effect token, bonus fields and `goldCost`; the `denarii` / `gold` effect tokens in content; `optimates` / `populares` in `LeaderBias`, `BillType`, `biasAlignment`, `factionReaction`; `optimatesRel` / `popularesRel` / `optimatesRelPerTurn`; `ALL_OPTIMATES_LEADERS` / `ALL_POPULARES_LEADERS`; `denariiColor`; `icon-denarii.png`; event id `denarii-dole`.
- Log lines already written into an existing save keep the old words.
