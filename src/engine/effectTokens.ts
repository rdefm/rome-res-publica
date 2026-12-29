// The one place effect strings are tokenized. A string is '|'-separated
// segments, each in one of three shapes:
//   key±N            'denarii-15', 'crisis-war+3'
//   name:arg:arg…    'setFlag:secret-burned:false'
//   name             'continueAsCadet'
// Which names exist, and what arguments they take, is effectRegistry.ts.

export type TokenForm = 'delta' | 'colon' | 'bare';

export interface EffectToken {
  form: TokenForm;
  name: string;
  /** Delta form: the single signed amount. Colon form: the arguments. */
  args: string[];
}

const DELTA_TOKEN = /^([a-zA-Z]+(?:-[a-zA-Z]+)*)([+-]\d+)$/;

export function splitEffect(effectStr: string): string[] {
  return effectStr.split('|').map(s => s.trim()).filter(Boolean);
}

export function tokenizeSegment(segment: string): EffectToken {
  if (segment.includes(':')) {
    const [name, ...args] = segment.split(':');
    return { form: 'colon', name, args };
  }
  const delta = segment.match(DELTA_TOKEN);
  if (delta) return { form: 'delta', name: delta[1], args: [delta[2]] };
  return { form: 'bare', name: segment, args: [] };
}

/** The numeric `key±N` segments of a string; everything else is left out. */
export function parseEffect(effectStr: string): Array<{ key: string; delta: number }> {
  return splitEffect(effectStr ?? '')
    .map(tokenizeSegment)
    .filter(t => t.form === 'delta')
    .map(t => ({ key: t.name, delta: parseInt(t.args[0], 10) }));
}
