import type { ClientType } from '../models/client';

// ─── What a client needs of you, and what they are good for ───────────────────
//
// A need goes by the kind of person the client is (their `flavourTitle`); a
// client of no listed kind has the need of their type.

export const NEED_BY_TITLE: Record<string, string> = {
  'Veteran':       'Someone to speak for their plot when a neighbour disputes it.',
  'Freedman':      'Their patron\'s name behind them in trade.',
  'Tenant farmer': 'Seed and patience when a harvest fails.',
  'Potter':        'A word to the neighbours when they need credit.',
};

export const NEED_BY_TYPE: Record<ClientType | 'provincial', string> = {
  muscle:        'A patron who stands by them when trouble comes.',
  publicSupport: 'Help in a hard season.',
  votingSway:    'A hearing for their suit and a greeting by name.',
  provincial:    'A voice for their people in Rome.',
};

export const USE_BY_TYPE: Record<ClientType | 'provincial', string> = {
  muscle:        'Stands beside you in a quarrel or at a trial.',
  publicSupport: 'Speaks well of the house in the streets.',
  votingSway:    'Votes as you ask.',
  provincial:    'Carries your interest in their province.',
};
