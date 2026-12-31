import { describeActionImpact, describeBill, describeEffects } from '../src/engine/actionImpactText';
import { OFFICES } from '../src/data/offices';
import { ALL_TEMPLATES, STARTING_BILLS } from '../src/data/billTemplates';
import { EFFECT_TOKENS } from '../src/engine/effectRegistry';
import type { Bill } from '../src/models/bill';
import { applyEffectString } from '../src/engine/resourceEngine';
import type { GameState } from '../src/state/gameStore';
import type { OfficeAction } from '../src/models/office';

function findAction(officeId: string, actionId: string): OfficeAction {
  const office = OFFICES.find(o => o.id === officeId)!;
  const action = office.inOfficeActions?.find(a => a.id === actionId);
  if (!action) throw new Error(`Fixture action not found: ${officeId}/${actionId}`);
  return action;
}

describe('describeActionImpact', () => {
  test('parses a simple two-token successEffect string', () => {
    // vigintivirate/mint-oversight: successEffect 'gold+15|corruption+2'
    const action = findAction('vigintivirate', 'mint-oversight');
    expect(describeActionImpact(action)).toEqual(['+15 Asses', '+2 Corruption']);
  });

  test('renders a negative delta with its sign', () => {
    // quaestor/... failureEffect not used here; use an action with a negative successEffect token.
    const action: OfficeAction = {
      id: 'test-negative',
      name: 'Test',
      cost: 'Free',
      costVal: 0,
      resource: null,
      desc: 'test',
      successEffect: 'fides-8',
    };
    expect(describeActionImpact(action)).toEqual(['-8 Fides']);
  });

  test('skips setFlag: and other colon-delimited tokens — not a player-facing delta', () => {
    // quaestor/embezzle-treasury: 'gold+60|corruption+8|setFlag:quaestor-embezzled:true'
    const action = findAction('quaestor', 'embezzle-treasury');
    expect(describeActionImpact(action)).toEqual(['+60 Asses', '+8 Corruption']);
  });

  test('appends consequences[].description verbatim after successEffect lines', () => {
    // vigintivirate/road-survey: successEffect '' + one consequence
    const action = findAction('vigintivirate', 'road-survey');
    expect(describeActionImpact(action)).toEqual([
      'Province infrastructure investment recognised',
    ]);
  });

  test('states both effects of Divert Treasury Access', () => {
    const action = findAction('quaestor', 'divert-treasury');
    expect(describeActionImpact(action)).toEqual(['+25 Asses', '+4 Corruption']);
    expect(action.desc).toContain('+25 Asses, +4 Corruption.');
  });

  test('legacy effect-function actions with no successEffect/consequences produce no lines', () => {
    // quaestor/audit-rival: legacy `effect` closure, no successEffect, no consequences.
    const action = findAction('quaestor', 'audit-rival');
    expect(describeActionImpact(action)).toEqual([]);
  });

  test('unrecognised resource keys are silently skipped, not crashed on', () => {
    const action: OfficeAction = {
      id: 'test-unknown',
      name: 'Test',
      cost: 'Free',
      costVal: 0,
      resource: null,
      desc: 'test',
      successEffect: 'unknownResource+5|fides+3',
    };
    expect(describeActionImpact(action)).toEqual(['+3 Fides']);
  });
});

describe('describeEffects', () => {
  const sample = (name: string) => {
    const spec = EFFECT_TOKENS[name];
    if (spec.form === 'delta') return `${name}+2`;
    if (spec.form === 'bare') return name;
    return [name, ...spec.params.map(p => (p.accepts('x-1') ? 'x-1' : '1'))].join(':');
  };

  test('never shows any registry token as written', () => {
    for (const name of Object.keys(EFFECT_TOKENS)) {
      for (const line of describeEffects(sample(name))) {
        expect(line).not.toMatch(/[:|]x|x-1:|undefined|NaN/);
        expect(line).not.toBe(sample(name));
      }
    }
  });

  test('every delta token has a line', () => {
    for (const [name, spec] of Object.entries(EFFECT_TOKENS)) {
      if (spec.form === 'delta') expect(describeEffects(`${name}+2`)).toHaveLength(1);
    }
  });
});

describe('the imperium token', () => {
  test("adds to the family's Imperium, which musters read", () => {
    const state = { imperium: 4, family: [] } as unknown as GameState;
    expect(applyEffectString('imperium+5', state, { rng: () => 0 }).imperium).toBe(9);
  });
});

describe('describeBill', () => {
  const bill = (templateId: string): Bill => ({ ...ALL_TEMPLATES.find(t => t.id === templateId)!, id: 'player-bill-1' });

  test('every template and starting bill says something for both outcomes', () => {
    for (const b of [...ALL_TEMPLATES, ...STARTING_BILLS]) {
      const impact = describeBill(b as Bill);
      expect(impact.pass.length).toBeGreaterThan(0);
      expect(impact.fail.length).toBeGreaterThan(0);
    }
  });

  test('includes the per-season effect and how long it stands', () => {
    expect(describeBill(bill('lex-sempronia-frumentaria')).pass)
      .toEqual(['+15 Plebs Mood', '+3 Stability', 'Each season: -3 Treasury', 'Stands until repealed']);
    expect(describeBill(bill('lex-de-viis')).pass).toEqual(expect.arrayContaining([
      'Each season: -3 Treasury for each of those cities',
      'Stands for 16 seasons, then comes back to the Senate for renewal',
    ]));
  });

  test('a repeal names the law it strikes down', () => {
    const law = { billId: 'lex-oppia', name: 'Lex Oppia', passedOnTurn: 1, repealable: true, renewable: false };
    const repeal: Bill = {
      id: 'repeal-1', name: 'Abrogatio: Lex Oppia', desc: '', type: 'repeal', repeals: 'lex-oppia',
      support: 0, turnsLeft: 3, passEffect: 'stability+3', failEffect: 'stability-3',
    };
    expect(describeBill(repeal, { activeLaws: [law] })).toEqual({
      pass: ['Lex Oppia is struck down', '+3 Stability'],
      fail: ['Lex Oppia stays in force', '-3 Stability'],
    });
  });
});
