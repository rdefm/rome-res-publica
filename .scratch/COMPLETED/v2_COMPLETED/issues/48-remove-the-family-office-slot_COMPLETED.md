# 48 — Remove the single family office slot

**What to build:** No change in play. The single office slot and its holder and term fields are deleted, so nothing can fall back to them.

**Blocked by:** 47 — Office powers follow the men who hold them.

**Relevant files:** `src/state/gameStore.ts`, `src/state/saveLoad.ts` (save version), `__tests__/` fixtures, `__tests__/fixtures/effect-golden.json`, `SITEMAP.md`

**Status:** ready-for-agent

- [ ] `currentOffice`, `officeSeasons` and `officeHolderId` are gone from the store and the save
- [ ] Older saves are refused with the usual message
- [ ] Tests set offices on the man who holds them
