import type { AssemblyId, VoteBlockId, VoteType } from '../models/vote';
import type { ClientType, ClientWealthClass, VoterDistrict } from '../models/client';

// What the player can be voted on, which assembly decides each, and where a
// client votes. PLACEHOLDER: every number here is a stand-in until balance work.

export const VOTE_TYPES: { id: VoteType; name: string; assembly: AssemblyId }[] = [
  { id: 'consul',      name: 'Consuls, praetor, censors', assembly: 'centuries' },
  { id: 'war',         name: 'War',                       assembly: 'centuries' },
  { id: 'capital',     name: 'Capital trials',            assembly: 'centuries' },
  { id: 'quaestor',    name: 'Quaestors, curule aediles', assembly: 'tribes' },
  { id: 'law',         name: 'Laws and fines',            assembly: 'tribes' },
  { id: 'tribune',     name: 'Tribunes',                  assembly: 'plebs' },
  { id: 'plebiscite',  name: 'Plebiscites',               assembly: 'plebs' },
];

interface ClientVote {
  wealthClass: ClientWealthClass;
  district: VoterDistrict;
}

/** By the kind of person the client is (their `flavourTitle`)... */
export const CLIENT_VOTE_BY_TITLE: Record<string, ClientVote> = {
  'Veteran':       { wealthClass: 'third',   district: 'country' },
  'Freedman':      { wealthClass: 'fourth',  district: 'city' },
  'Tenant farmer': { wealthClass: 'fifth',   district: 'country' },
  'Potter':        { wealthClass: 'unarmed', district: 'city' },
};

/** ...and otherwise by their type. */
export const CLIENT_VOTE_BY_TYPE: Record<ClientType, ClientVote> = {
  muscle:        { wealthClass: 'fourth', district: 'city' },
  publicSupport: { wealthClass: 'fifth',  district: 'city' },
  votingSway:    { wealthClass: 'second', district: 'country' },
};

/** How much of each source reaches each block, 0–1. A block left out gets none.
 *  Ancestors and spoils sway the rich; money and games sway the city, which in
 *  the centuries means the poorer classes. */
export const RICH_BLOCKS: Partial<Record<VoteBlockId, number>> = {
  cavalry: 1, first: 1, second: 0.5, country: 0.5,
};

export const CITY_BLOCKS: Partial<Record<VoteBlockId, number>> = {
  fourth: 0.5, fifth: 0.5, unarmed: 1, city: 1,
};
