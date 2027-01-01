import type { OmenKind } from '../models/omen';

// The signs themselves. They name no kind of undertaking, so that any big
// decision can draw on them.
export const OMEN_SIGNS: Record<OmenKind, string[]> = {
  ill: [
    'A crow calls on your left as you leave the house.',
    'An owl is seen sitting on the Capitol in broad daylight.',
    'The sacred fire on your hearth gutters and dies.',
    'Lightning strikes the road before you out of a clear sky.',
    'The liver of the morning’s victim is found to be misshapen.',
  ],
  good: [
    'An eagle crosses the sky on your right hand.',
    'The morning’s offering burns high and clean.',
    'Thunder sounds from the left in a clear sky, as the augurs would wish.',
    'A swarm of bees settles on your doorpost.',
  ],
};
