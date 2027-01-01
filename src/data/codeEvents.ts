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
  /** Code writes the first card's body, and often its title, as it raises the
   *  event, so the package's own are never read in play. */
  writesText?: boolean;
}

/** Notices whose wording is built from what happened. */
const WORDED_BY_CODE: CodeEvent = { fills: {}, writesText: true };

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
  // Queued as an ill omen is gone against (omenEngine.answerOmen).
  'evt-omen-remembered': {
    fills: {},
    state: { undertaking: ['candidacy', 'battle', 'campaign', 'marriage'] },
  },
  'evt-succession-death': WORDED_BY_CODE,
  'evt-succession-no-heir': WORDED_BY_CODE,
  'evt-succession-inheritance': WORDED_BY_CODE,
  'evt-succession-regency-ends': WORDED_BY_CODE,
  'evt-family-death-natural': WORDED_BY_CODE,
  'evt-cadet-succession': WORDED_BY_CODE,
  'evt-war-outcome-victory': WORDED_BY_CODE,
  'evt-war-outcome-exhaustion': WORDED_BY_CODE,
  'evt-war-outcome-humbled': WORDED_BY_CODE,
  'evt-war-treaty-ratified': WORDED_BY_CODE,
  'evt-war-dictated-terms': WORDED_BY_CODE,
  'evt-war-threshold-notice': WORDED_BY_CODE,
  'evt-patron-tier-up': WORDED_BY_CODE,
  'evt-leader-death': WORDED_BY_CODE,
  'evt-munificence-grand-act': WORDED_BY_CODE,
  'evt-wounded-notice': WORDED_BY_CODE,
  'evt-battle-death-notice': WORDED_BY_CODE,
  'evt-ransom-demand-notice': WORDED_BY_CODE,
  'evt-dictator-named': WORDED_BY_CODE,
  'evt-command-lapsed': WORDED_BY_CODE,
  'evt-command-lapsed-death': WORDED_BY_CODE,
  'evt-npc-consul-opposes': WORDED_BY_CODE,
};

/** Events that are now a card of another: saves may still hold the old id. */
export const FORMER_EVENTS: Record<string, { defId: string; cardId: string }> = {
  'evt-claud-02': { defId: 'evt-claud-01', cardId: 'charge' },
  'evt-gracchan-aftermath': { defId: 'evt-gracchan-moment', cardId: 'aftermath' },
  'evt-autumn-repayment': { defId: 'evt-spring-planting', cardId: 'repayment' },
};
