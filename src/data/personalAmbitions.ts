// What relatives and clan leaders want for themselves. The relatives' three
// come from the old ambition types, the leaders' from their written wants and
// the defaults by bias. What helps, hurts, completes and blocks each is read by
// characters tickets 12 and 13. All numbers are placeholders.

import type { PersonalAmbitionDefinition } from '../models/ambition';
import type { LeaderBias } from '../models/clan';

export const PERSONAL_AMBITIONS: PersonalAmbitionDefinition[] = [
  // ─── Relatives ─────────────────────────────────────────────────────────────
  {
    id: 'honour', holder: 'relative',
    want: 'the name of the house raised',
    hint: 'Listens closely whenever the standing of other families is talked of.',
    helps: ['office', 'command', 'embassy', 'marriage'], hurts: [],
    completes: [{ type: 'house-dignitas', atLeast: 100 }],
    impossible: [],
  },
  {
    id: 'safe-house', holder: 'relative',
    want: 'the house kept safe',
    hint: 'Asks after everyone who is late home.',
    helps: ['marriage'], hurts: ['service', 'command', 'intrigue'],
    completes: [{ type: 'seasons-held', seasons: 12 }],
    impossible: [{ type: 'death-in-house' }],
  },
  {
    id: 'own-power', holder: 'man',
    want: 'power in their own right',
    hint: 'Chafes at being spoken of only as one of your household.',
    helps: ['training', 'office', 'service', 'command'], hurts: ['passed-over'],
    completes: [{ type: 'holds-office', officeId: 'consul' }, { type: 'holds-command' }],
    impossible: [{ type: 'age-over', age: 60 }],
  },

  // ─── Household staff ───────────────────────────────────────────────────────
  {
    id: 'one-roof', holder: 'staff',
    want: 'to stay under one roof',
    hint: 'Has arranged their few things as someone does who means not to move them.',
    helps: [], hurts: ['moved', 'charge-taken'],
    completes: [{ type: 'seasons-held', seasons: 12 }],
    impossible: [],
  },
  {
    // A tutor's pupil is too young for office, and the rest serve the house.
    id: 'charge-rises', holder: 'staff', roles: ['bodyguard', 'adviser'],
    want: 'to serve one who rises to office',
    hint: 'Watches the magistrates go by, and counts their attendants.',
    helps: ['given-charge'], hurts: ['charge-taken'],
    completes: [{ type: 'charge-holds-office' }],
    impossible: [],
  },
  {
    id: 'standing-house', holder: 'staff',
    want: 'to serve a house of standing',
    hint: 'Asks the other households’ people what their masters are thought of.',
    helps: [], hurts: [],
    completes: [{ type: 'house-dignitas', atLeast: 100 }],
    impossible: [],
  },
  {
    id: 'money-put-by', holder: 'staff',
    want: 'to put money by',
    hint: 'Counts their wage twice, and then once more.',
    helps: ['gift'], hurts: ['unpaid'],
    completes: [{ type: 'paid-seasons', seasons: 8 }],
    impossible: [],
  },

  // ─── Leaders ───────────────────────────────────────────────────────────────
  {
    id: 'no-new-consuls', holder: 'leader',
    want: 'new men kept out of the consulship',
    hint: 'Can recite the consuls of three generations, and which families were never among them.',
    helps: [], hurts: ['office'],
    completes: [{ type: 'seasons-held', seasons: 20 }],
    impossible: [{ type: 'new-man-consul' }],
  },
  {
    id: 'army-against-carthage', holder: 'leader',
    want: 'an army to lead against Carthage',
    hint: 'Keeps a chart of the Sicilian coast close at hand.',
    helps: [], hurts: [],
    completes: [{ type: 'holds-command' }],
    impossible: [{ type: 'age-over', age: 60 }],
  },
  {
    id: 'no-ill-omened-business', holder: 'leader',
    want: 'no public business done on an ill-omened day',
    hint: 'Is forever consulting the calendar of lawful days.',
    helps: [], hurts: [],
    completes: [{ type: 'seasons-held', seasons: 20 }],
    impossible: [],
  },
  {
    id: 'first-office', holder: 'leader',
    want: 'a first office, and men to vote for him',
    hint: 'Learns the name of every voter he is introduced to.',
    helps: [], hurts: [],
    completes: [{ type: 'holds-office' }],
    impossible: [],
  },
  {
    id: 'grain-and-land', holder: 'leader',
    want: 'grain and land for the city poor',
    hint: 'Knows the price of a measure of grain, which few senators do.',
    helps: [], hurts: [],
    completes: [{ type: 'law-passed', billType: 'populist' }],
    impossible: [],
  },
  {
    id: 'open-sea-lanes', holder: 'leader',
    want: 'the sea lanes to Sicily kept open',
    hint: 'Has many questions for anyone lately come from the harbour.',
    helps: [], hurts: [],
    completes: [{ type: 'war-ended', won: true }],
    impossible: [{ type: 'war-ended', won: false }],
  },
  {
    id: 'quaestorship', holder: 'leader',
    want: 'to be elected quaestor',
    hint: 'Takes a sudden interest in how the treasury is kept.',
    helps: [], hurts: [],
    completes: [{ type: 'holds-office', officeId: 'quaestor' }],
    impossible: [],
  },
  {
    id: 'house-kept-small', holder: 'leader',
    want: 'to see your house stay small',
    hint: 'Smiles a little too warmly when your affairs go badly.',
    helps: [], hurts: ['office', 'command', 'marriage'],
    completes: [{ type: 'seasons-held', seasons: 20 }],
    impossible: [{ type: 'house-dignitas', atLeast: 200 }],
  },
  {
    id: 'public-contracts', holder: 'leader',
    want: 'the public contracts for his friends',
    hint: 'Dines often with the men who bid for roads and supplies.',
    helps: [], hurts: [],
    completes: [{ type: 'holds-office', officeId: 'censor' }],
    impossible: [],
  },
  {
    id: 'a-name-in-war', holder: 'leader',
    want: 'a war in which to win a name',
    hint: 'Speaks of his ancestors’ battles, and never of his own.',
    helps: [], hurts: [],
    completes: [{ type: 'holds-command' }],
    impossible: [{ type: 'war-ended', won: true }],
  },
  {
    id: 'house-answering', holder: 'leader',
    want: 'your house answering to him',
    hint: 'Offers help that nobody asked for, and remembers that he offered it.',
    helps: ['marriage'], hurts: [],
    completes: [{ type: 'bound-to-house' }],
    impossible: [],
  },
  {
    id: 'second-command', holder: 'leader',
    want: 'a second command in the field',
    hint: 'Talks of what he would do differently with another army.',
    helps: [], hurts: [],
    completes: [{ type: 'holds-command', times: 2 }],
    impossible: [{ type: 'age-over', age: 60 }],
  },
  {
    id: 'aedileship', holder: 'leader',
    want: 'the aedileship, ahead of any rival',
    hint: 'Has been pricing beasts for the games.',
    helps: [], hurts: ['office'],
    completes: [{ type: 'holds-office', officeId: 'aedile' }],
    impossible: [],
  },

  // ─── Leaders with nothing written for them, by bias ────────────────────────
  {
    id: 'old-families-first', holder: 'leader',
    want: 'to keep the old families first in the Senate',
    hint: 'Weighs every man by his grandfather.',
    helps: [], hurts: ['office'],
    completes: [{ type: 'seasons-held', seasons: 20 }],
    impossible: [{ type: 'new-man-consul' }],
  },
  {
    id: 'friend-of-plebs', holder: 'leader',
    want: 'a name among the plebs as their friend',
    hint: 'Lingers in the Forum longer than his business needs.',
    helps: [], hurts: [],
    completes: [{ type: 'law-passed', billType: 'populist' }],
    impossible: [],
  },
  {
    id: 'command-and-glory', holder: 'leader',
    want: 'a command and the glory of it',
    hint: 'Grows restless when the talk is of anything but the legions.',
    helps: [], hurts: [],
    completes: [{ type: 'holds-command' }],
    impossible: [{ type: 'age-over', age: 60 }],
  },
  {
    id: 'ancestral-rites', holder: 'leader',
    want: 'the rites and customs of the ancestors kept',
    hint: 'Frowns at any custom done differently from his father’s way.',
    helps: [], hurts: [],
    completes: [{ type: 'seasons-held', seasons: 20 }],
    impossible: [],
  },
  {
    id: 'safe-trade', holder: 'leader',
    want: 'safe seas and roads for trade',
    hint: 'Asks after the roads and the shipping before the news.',
    helps: [], hurts: [],
    completes: [{ type: 'war-ended', won: true }],
    impossible: [{ type: 'war-ended', won: false }],
  },
];

export const LEADER_AMBITION_BY_BIAS: Record<LeaderBias, string> = {
  optimates: 'old-families-first',
  populares: 'friend-of-plebs',
  military: 'command-and-glory',
  tradition: 'ancestral-rites',
  commerce: 'safe-trade',
};
