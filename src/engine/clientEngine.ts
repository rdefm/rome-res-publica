import { CLIENT_NAMES } from '../data/clientNames';
import { NEED_BY_TITLE, NEED_BY_TYPE, USE_BY_TYPE } from '../data/clientNeeds';
import { BALANCE } from '../data/balance';
import { CLIENT_VOTE_BY_TITLE, CLIENT_VOTE_BY_TYPE } from '../data/voteStanding';
import type { RngFn } from '../utils/seededRng';
import type { Client, ClientBonus, ClientType } from '../models/client';

// ─── Bonus pool definitions ───────────────────────────────────────────────────

interface BonusOption {
  bonus: ClientBonus;
  weight: number;
}

const BONUS_POOL: Record<ClientType, BonusOption[]> = {
  muscle: [
    { bonus: { martialBonus: 2 },         weight: 30 },
    { bonus: { trialDefenseBonus: 5 },    weight: 25 },
    { bonus: { corruptionShield: 3 },     weight: 20 },
    { bonus: { fides: 2 },                weight: 15 },
    { bonus: { lifetimeDignitas: 2 },     weight: 10 },
  ],
  publicSupport: [
    { bonus: { lifetimeDignitas: 3 },     weight: 30 },
    { bonus: { fides: 3 },                weight: 25 },
    { bonus: { gold: 4 },                 weight: 20 },
    { bonus: { fides: 2 },                weight: 15 },
    { bonus: { corruptionShield: 2 },     weight: 10 },
  ],
  votingSway: [
    { bonus: { fides: 4 },                weight: 30 },
    { bonus: { fides: 3 },                weight: 25 },
    { bonus: { rhetoricalBonus: 2 },      weight: 20 },
    { bonus: { trialDefenseBonus: 4 },    weight: 15 },
    { bonus: { lifetimeDignitas: 2 },     weight: 10 },
  ],
};

const SECONDARY_BONUS_POOL: BonusOption[] = [
  { bonus: { gold: 2 },                   weight: 25 },
  { bonus: { fides: 1 },                  weight: 20 },
  { bonus: { trialDefenseBonus: 3 },      weight: 20 },
  { bonus: { corruptionShield: 2 },       weight: 15 },
  { bonus: { lifetimeDignitas: 1 },       weight: 10 },
  { bonus: { fides: 1 },                  weight: 10 },
];

// ─── Weighted random picker ───────────────────────────────────────────────────

function pickWeighted<T extends { weight: number }>(pool: T[], rng: RngFn): T {
  const total = pool.reduce((s, o) => s + o.weight, 0);
  let rand = rng() * total;
  for (const option of pool) {
    rand -= option.weight;
    if (rand <= 0) return option;
  }
  return pool[pool.length - 1];
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Roll a randomised ClientBonus for a given ClientType.
 * Always returns at least one bonus key. 30% chance of a secondary bonus.
 */
export function rollClientBonus(type: ClientType, rng: RngFn): ClientBonus {
  const primary = pickWeighted(BONUS_POOL[type], rng).bonus;
  const primaryKey = Object.keys(primary)[0];

  if (rng() < 0.30) {
    const eligibleSecondary = SECONDARY_BONUS_POOL.filter(
      o => !Object.keys(o.bonus).includes(primaryKey)
    );
    if (eligibleSecondary.length > 0) {
      const secondary = pickWeighted(eligibleSecondary, rng).bonus;
      return { ...primary, ...secondary };
    }
  }

  return primary;
}

/**
 * Compute the aggregate ClientBonus across all clients on the roster.
 */
export function computeTotalClientBonuses(clients: Client[]): ClientBonus {
  const aggregate: ClientBonus = {};
  for (const client of clients) {
    for (const [key, value] of Object.entries(client.bonus) as [keyof ClientBonus, number][]) {
      aggregate[key] = (aggregate[key] ?? 0) + value;
    }
  }
  return aggregate;
}

// ─── Attention and drift ──────────────────────────────────────────────────────

export function clientNeed(client: Client): string {
  return NEED_BY_TITLE[client.flavourTitle] ?? NEED_BY_TYPE[client.type];
}

export function clientUse(client: Client): string {
  return USE_BY_TYPE[client.type];
}

export type ClientStanding = 'attended' | 'waiting' | 'warned' | 'distant';

/** How attended a client is. 'distant' clients need no attention. */
export function clientStanding(client: Client): { standing: ClientStanding; attention: number } {
  const { max, warnAt } = BALANCE.clients.attention;
  const attention = client.attention ?? max;
  if (client.isProvincialClient) return { standing: 'distant', attention: max };
  if (attention <= warnAt) return { standing: 'warned', attention };
  return { standing: attention < max ? 'waiting' : 'attended', attention };
}

/** One at hand in Rome who is not already fully attended, and so has a need a
 *  measure of grain can meet. */
export function isWaitingOnHouse(client: Client): boolean {
  const { standing } = clientStanding(client);
  return standing === 'waiting' || standing === 'warned';
}

const oneMore = (c: Client) => Math.min(BALANCE.clients.promoteSeasons, (c.attendedSeasons ?? 0) + 1);

/** A season with nobody to receive them, the pater being captive: nothing is
 *  worn or lost, but a gift given in it still counts. */
export function creditGifts(clients: Client[], turn: number): Client[] {
  return clients.map(c => (c.giftedOnTurn === turn && !c.isProvincialClient
    ? { ...c, attendedSeasons: oneMore(c) }
    : c));
}

/** Whether a measure of grain would do them any good: it meets the need of one
 *  waiting, and it counts the season for one in Rome not yet proven. */
export function canGiveGrain(client: Client, turn: number): boolean {
  if (client.isProvincialClient) return false;
  const unproven = (client.attendedSeasons ?? 0) < BALANCE.clients.promoteSeasons;
  return isWaitingOnHouse(client) || (unproven && client.giftedOnTurn !== turn);
}

/** One season at the door: receiving keeps every client, neglect wears them
 *  down by `wear`. A season received, or given a gift in, counts towards
 *  promotion; any other starts the count again. `warned` are those now close to
 *  leaving, `left` those who have gone. */
export function tendClients(
  clients: Client[], received: boolean, wear = 1, turn?: number,
): { clients: Client[]; warned: Client[]; left: Client[] } {
  const { max } = BALANCE.clients.attention;
  const tended = clients.map((c): Client => {
    if (c.isProvincialClient) return c;
    const attended = received || (turn !== undefined && c.giftedOnTurn === turn);
    return {
      ...c,
      attention: received ? max : (c.attention ?? max) - wear,
      attendedSeasons: attended ? oneMore(c) : 0,
    };
  });
  // Provincial clients are never worn down, so they never reach 0.
  const gone = (c: Client) => (c.attention ?? max) <= 0;
  const kept = tended.filter(c => !gone(c));
  return {
    clients: kept,
    warned: kept.filter(c => clientStanding(c).standing === 'warned'),
    left: tended.filter(gone),
  };
}

/**
 * Build a new Client object with a rolled bonus.
 */
export function buildClient(
  id: string,
  name: string,
  type: ClientType,
  flavourTitle: string,
  flavourText: string,
  turnNumber: number,
  rng: RngFn,
): Client {
  return {
    id,
    name,
    type,
    flavourTitle,
    flavourText,
    bonus: rollClientBonus(type, rng),
    acquiredTurn: turnNumber,
    ...(CLIENT_VOTE_BY_TITLE[flavourTitle] ?? CLIENT_VOTE_BY_TYPE[type]),
  };
}

export function generateClientName(type: ClientType, existingClients: Client[], rng: RngFn): string {
  const used = new Set(
    existingClients.filter(c => c.type === type).map(c => c.name)
  );
  const available = CLIENT_NAMES[type].filter(n => !used.has(n));
  if (available.length === 0) {
    // Pool exhausted — reuse with suffix rather than crash
    const base = CLIENT_NAMES[type][Math.floor(rng() * CLIENT_NAMES[type].length)];
    return `${base} (the Younger)`;
  }
  return available[Math.floor(rng() * available.length)];
}
