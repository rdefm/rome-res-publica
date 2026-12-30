// The game's opening question: aid to the Mamertines, 264 BC.
//
// RECONSTRUCTION: no record says who spoke for or against, in what order or in
// what words. The speakers, their positions, their places and the player's
// place are the game's own. Polybius (1.11) says only that the Senate would not
// sanction the aid and that the consuls' case carried with the people.

import type { SenateDebate } from '../models/senate';

export const MAMERTINE_SUMMONS_ID = 'mamertine-debate';

/** The question as it goes to the centuries. */
export const MAMERTINE_QUESTION_ID = 'mamertine-aid';
export const MAMERTINE_QUESTION_NAME = 'Aid to the Mamertines';

export const MAMERTINE_DEBATE: SenateDebate = {
  id: MAMERTINE_QUESTION_ID,
  question: 'Shall Rome aid the Mamertines?',
  putBy: 'the consul Ap. Claudius Caudex',
  speakers: [
    {
      place: 1, leaderId: 'cornelius-scipio', side: 'against',
      quote: 'We punished men like these at Rhegium. Shall we now defend them?',
    },
    {
      place: 2, leaderId: 'claudius-pulcher', side: 'for',
      quote: 'Let Carthage hold Messana and she holds the door to Italy.',
    },
    {
      place: 3, leaderId: 'fabius-maximus', side: 'against',
      quote: 'We have a treaty. Keep it.',
    },
  ],
  others: { places: '4–40', label: 'Former praetors and aediles', quote: 'Split. Most assent to a man above them.' },
};
