import { describe, expect, it } from 'vitest';
import {
  createTauntFlow,
  planEnemyTurnTaunts,
  recordCorrect,
  recordMiss,
  type TauntFlow,
} from '../src/systems/taunts';

describe('kwestie wroga po pudle (W-78)', () => {
  it('pudło na ostatniej karcie, potem trafienie wroga → dokładnie jedna kwestia', () => {
    let flow: TauntFlow = createTauntFlow();
    const said: string[] = [];

    // Pudło na ostatniej karcie: wróg mówi kwestię z pudła (W-77).
    flow = recordMiss(flow);
    said.push('pudło');

    // Tura kończy się sama (brak kart) i wróg przechodzi do swojej tury.
    const plan = planEnemyTurnTaunts(flow);
    flow = plan.flow;
    expect(plan.waitForMissTaunt).toBe(true);
    expect(plan.tauntAfterHit).toBe(false);

    // Wróg trafia bohatera, ale nie mówi drugiej kwestii.
    if (plan.tauntAfterHit) said.push('cios');
    expect(said).toEqual(['pudło']);

    // Kolejna tura gracza zaczyna się z czystym stanem.
    expect(flow).toEqual(createTauntFlow());
  });

  it('tura bez pudła: tura wroga nie czeka i wróg przechwala się po ciosie (W-76)', () => {
    const plan = planEnemyTurnTaunts(createTauntFlow());
    expect(plan.waitForMissTaunt).toBe(false);
    expect(plan.tauntAfterHit).toBe(true);
  });

  it('poprawna karta po pudle przywraca przechwałkę po ciosie wroga', () => {
    const flow = recordCorrect(recordMiss(createTauntFlow()));
    const plan = planEnemyTurnTaunts(flow);
    expect(plan.waitForMissTaunt).toBe(false);
    expect(plan.tauntAfterHit).toBe(true);
  });

  it('kolejne pudło w tej samej turze nadal oznacza jedną kwestię na turę wroga', () => {
    const flow = recordMiss(recordMiss(createTauntFlow()));
    expect(flow.missedThisTurn).toBe(true);
    const plan = planEnemyTurnTaunts(flow);
    expect(plan.waitForMissTaunt).toBe(true);
    expect(plan.tauntAfterHit).toBe(false);
  });
});
