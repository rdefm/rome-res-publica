import { effectiveSkill, skillBreakdown } from '../src/engine/skillEngine';

const man = (rhetoric: number) => ({ skills: { rhetoric, martial: 4, intrigus: 6 } });

describe('effectiveSkill', () => {
  it('is the base skill', () => {
    expect(effectiveSkill(man(7), 'rhetoric')).toBe(7);
    expect(effectiveSkill(man(7), 'intrigus')).toBe(6);
  });

  it('is kept between 0 and 10', () => {
    expect(effectiveSkill(man(13), 'rhetoric')).toBe(10);
    expect(effectiveSkill(man(-2), 'rhetoric')).toBe(0);
  });

  it('is 0 when there is no one', () => {
    expect(effectiveSkill(undefined, 'martial')).toBe(0);
  });
});

describe('skillBreakdown', () => {
  it('returns the total and what it is made of', () => {
    expect(skillBreakdown(man(7), 'rhetoric')).toEqual({
      total: 7,
      parts: [{ source: 'base', label: 'Base', value: 7 }],
    });
  });
});
