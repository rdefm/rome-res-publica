import { enactLaws, lawIdOf, migrateLawIds } from '../src/engine/lawEngine';
import { checkMilitaryBillPressure } from '../src/engine/crisisEngine';
import type { CrisisState } from '../src/models/crisis';
import { ALL_TEMPLATES, buildRepealBill } from '../src/data/billTemplates';
import type { Bill } from '../src/models/bill';

const issued = (templateId: string, id: string): Bill => ({
  ...ALL_TEMPLATES.find(t => t.id === templateId)!, id,
});

describe('enactLaws', () => {
  test('files a passed bill under its template id, whatever id it was issued with', () => {
    const [law] = enactLaws([], [issued('lex-de-viis', 'player-bill-1')], 10);
    expect(law).toMatchObject({ billId: 'lex-de-viis', passedOnTurn: 10, expiresOnTurn: 26 });
  });

  test('passing a law already in force starts it afresh', () => {
    const first = enactLaws([], [issued('lex-de-viis', 'a')], 1);
    const again = enactLaws(first, [issued('lex-de-viis', 'b')], 5);
    expect(again).toHaveLength(1);
    expect(again[0].expiresOnTurn).toBe(21);
  });

  test('a repeal reverses the law and strikes it out, without becoming a law itself', () => {
    const laws = enactLaws([], [issued('lex-frumentaria', 'auto-3')], 1);
    const repeal = buildRepealBill(laws[0]);
    expect(repeal.passEffect).toBe('plebs-10|stability-3');
    expect(enactLaws(laws, [repeal], 2)).toEqual([]);
  });
});

describe('a passed military bill', () => {
  test('is recognised by the war pressure check whatever id it was issued with', () => {
    const war = { war: { tier: 3 } } as unknown as CrisisState;
    expect(checkMilitaryBillPressure(war, [issued('lex-militaria', 'auto-7')].map(lawIdOf))).toBe(0);
    expect(checkMilitaryBillPressure(war, [issued('lex-frumentaria', 'auto-8')].map(lawIdOf))).toBe(8);
  });
});

describe('migrateLawIds', () => {
  test('refiles old laws and repairs a repeal waiting against one', () => {
    const old = { billId: 'player-bill-9', name: 'Lex Frumentaria', passedOnTurn: 1, repealable: true, renewable: true };
    const pending = { ...buildRepealBill(old), passEffect: 'stability-2' };
    const out = migrateLawIds([old], [pending]);
    expect(out.activeLaws[0].billId).toBe('lex-frumentaria');
    expect(out.bills[0]).toMatchObject({ repeals: 'lex-frumentaria', passEffect: 'plebs-10|stability-3' });
  });
});
