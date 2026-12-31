// Package events whose consequences live in code (gameStore's
// applyCodeConsequences). Their text and choices are edited in the package;
// this is what the code needs from them.

export interface CodeEvent {
  /** Choice ids of the first card that the code answers. Absent when the code
   *  only fills text or sets state. */
  choices?: string[];
  /** Choice ids the code answers on other cards, by card id. */
  later?: Record<string, string[]>;
  /** Code-answered choices that also lead on: choice id → the card. */
  links?: Record<string, string>;
  /** {placeholders} code fills on the instance's `values`, each with what reads
   *  in its place when nothing was supplied. */
  fills: Record<string, string>;
  /** Choice variables code sets on the instance, with the options it uses. */
  state?: Record<string, string[]>;
}

export const CODE_EVENTS: Record<string, CodeEvent> = {
  'evt-secret-demand-leverage': {
    choices: ['comply', 'defy'],
    fills: { leader: 'A clan leader', bill: 'the bill before the Senate' },
    state: { demand: ['bill', 'election'] },
  },
  'evt-secret-demand-extortion': {
    choices: ['comply', 'defy'],
    fills: { leader: 'A clan leader' },
  },
  'evt-claud-01': {
    choices: ['comply', 'wait', 'defy'],
    later: { charge: ['so-be-it'] },
    links: { defy: 'charge' },
    fills: { leader: 'Ap. Claudius Pulcher', bill: 'the vote' },
  },
  // Who speaks for Messana, set as the appeal is dealt (turnSequencer).
  'evt-messana-appeal': {
    fills: {},
    state: { envoy: ['stranger', 'vibius', 'afterDebate'] },
  },
};

/** Events that are now a card of another: saves may still hold the old id. */
export const FORMER_EVENTS: Record<string, { defId: string; cardId: string }> = {
  'evt-claud-02': { defId: 'evt-claud-01', cardId: 'charge' },
};
