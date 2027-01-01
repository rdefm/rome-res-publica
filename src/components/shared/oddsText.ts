// How odds are made up, as event choices and requests to relatives say it.

const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}`;

export const oddsText = (base: number, factors: { label: string; bonus: number }[], baseLabel = 'Base') =>
  [`${baseLabel} ${base}`, ...factors.map(f => `${f.label} ${signed(f.bonus)}`)].join(' · ');
