# 38 — The vote engine

**What to build:** A pure engine that counts any vote block by block for one of three assemblies (centuries, tribes, plebs), with a seeded draw, for elections with several candidates and seats and for yes-or-no questions. It stops when the result is certain.

**Blocked by:** none.

**Relevant files:** `.scratch/v2/spec.md` (Assemblies, Senate entry and war command), `plans/v2/roman-assemblies-research.md`, `src/engine/electionEngine.ts`, `src/engine/commandEngine.ts`, `src/utils/seededRng.ts`

**Status:** ready-for-agent

- [ ] Blocks and their weights are data. Centuries: 193 units, with cavalry (18) and first class (80) voting first. Tribes: 33 units in city and country groups. Plebs: tribes without patricians
- [ ] Each block has a lean, and the overall odds can be read before the count
- [ ] The count returns block-by-block steps and can be stopped mid-count (exile)
- [ ] The same seed and state give the same result after a reload
- [ ] Weights and leans are marked as placeholders
