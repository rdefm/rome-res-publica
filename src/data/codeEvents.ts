// Package events whose consequences live in code (gameStore's
// applyCodeConsequences). Their text and choices are edited in the package;
// this is what the code needs from them.

export interface CodeEvent {
  /** Choice ids of the first card that the code answers. */
  choices: string[];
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
};
