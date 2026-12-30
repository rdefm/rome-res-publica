// ─── The Senate in session (v2 ticket 18) ────────────────────────────────────

export type DebateSide = 'for' | 'against';

/** A man whose opinion is heard by name. */
export interface DebateSpeaker {
  /** His number in the speaking order. */
  place: number;
  leaderId: string;
  side: DebateSide;
  quote: string;
}

export interface SenateDebate {
  id: string;
  question: string;
  putBy: string;
  speakers: DebateSpeaker[];
  /** The rest of the house between the last speaker and the player. */
  others: { places: string; label: string; quote: string };
  /** The player's number in the speaking order. */
  playerPlace: number;
}

/** What the player can do when his turn comes. Saying nothing is doing none. */
export type SenateMoveChoice =
  | { kind: 'cross'; speakerId: string }
  | { kind: 'speak'; side: DebateSide };

/** The move he made, kept as what is remembered of the session. */
export interface SenateMove {
  debateId: string;
  turn: number;
  kind: 'cross' | 'speak';
  side: DebateSide;
  /** Whom he crossed to. */
  speakerId?: string;
  /** Whether his speech was well taken. */
  success?: boolean;
}
