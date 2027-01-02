// ─── Seeded RNG ──────────────────────────────────────────────────────────────
// Deterministic PRNG (mulberry32) — same seed always produces the same
// sequence. Used by the battle engine (src/engine/battle/*) so battles are
// reproducible from a seed alone, for exact-match tests and replays.

export type RngFn = () => number; // [0, 1)

export function makeSeededRng(seed: number): RngFn {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max], inclusive both ends. */
export function rngInt(rng: RngFn, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/** A d100-style percentile roll, 1–100 inclusive — the battle engine's most
 *  common check shape (feint success, amok, character risk). */
export function rngPercent(rng: RngFn): number {
  return rngInt(rng, 1, 100);
}

// ─── Run seed & per-system streams ───────────────────────────────────────────
// Every roll draws from a stream derived from (run seed, turn,
// system). Nothing mutable is persisted beyond the seed itself, and an extra
// roll in one system cannot shift the outcomes of another.

export type RngStream =
  | 'careers' | 'elections' | 'command' | 'campaignAi' | 'senate' | 'bills'
  | 'unrest' | 'laws' | 'campaign' | 'npcConsul'
  | 'leaderMortality' | 'city' | 'war' | 'secretGather' | 'latentSecrets'
  | 'extortion' | 'secretBurn' | 'childGrowth' | 'familyMortality' | 'cadet'
  | 'events' | 'trials' | 'trialFiling' | 'leaderCorruption' | 'marriage'
  | 'staffReveal' | 'staffStrain' | 'staffAge' | 'staffTrouble' | 'births' | 'patron' | 'portraits' | 'seasonPlan' | 'roof' | 'summons'
  | 'battleFates' | 'ambitions' | 'tabernaFire' | 'censure' | 'strain' | 'grain' | 'debate'
  /** Assembly counts, keyed by the vote. */
  | `vote:${string}`
  /** An omen, keyed by the decision it comes before. */
  | `omen:${string}`
  /** Mid-season player actions, keyed by what was attempted. */
  | `action:${string}`;

/** A fresh run seed, set once at new game. The one deliberately
 *  non-deterministic source in the seeded path. */
export function newRunSeed(): number {
  return Math.floor(Math.random() * 4294967296);
}

export function deriveRng(runSeed: number, turnNumber: number, stream: RngStream): RngFn {
  // FNV-1a over the three parts, so neighbouring seeds/turns don't correlate.
  const key = `${runSeed}:${turnNumber}:${stream}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193);
  }
  return makeSeededRng(hash);
}
