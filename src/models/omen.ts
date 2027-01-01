import type { OfficeId } from './office';

export type OmenKind = 'good' | 'ill';

/** An ill omen is heeded or ignored; a good one is only accepted. */
export type OmenAnswer = 'heed' | 'ignore' | 'accept';

export interface Omen {
  /** The decision it came before, e.g. `candidacy:pc-1`. */
  key: string;
  kind: OmenKind;
  text: string;
}

/** Who an omen touches, by id. */
export interface OmenParties {
  /** Those whose undertaking it is: they receive the omen. */
  subjects: string[];
  /** Those who choose what to do about it. */
  deciders: string[];
  /** Relatives and clan leaders who would know of it. */
  relatives: string[];
  leaders: string[];
}

export interface PendingOmen {
  omen: Omen;
  /** What goes ahead unless the omen is heeded. */
  action: { kind: 'candidacy'; characterId: string; officeId: OfficeId };
}
