// SPDX-License-Identifier: AGPL-3.0-or-later

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  BOARD_SIZE,
  FILES,
  FIRE_RANGE,
  FIRE_STRENGTHS,
  INITIAL_AMMO,
  INITIAL_RESISTANCE,
  MELEE_STRENGTH,
  actionForTarget,
  attackKillChance,
  attemptAction,
  clamp01,
  coordinatesOf,
  createInitialPosition,
  legalActionsFrom,
  meleeCounterKillChance,
  pieceAt,
  squareAt,
} from '../src/rules.ts';

/** Build an immutable test position, assigning stable ids and defaults. */
function positionWith(pieces, turn = 'w', winner = null) {
  const counts = { w: 0, b: 0 };
  return {
    pieces: pieces.map((piece) => {
      const index = counts[piece.side]++;
      return {
        id: piece.id ?? `${piece.side}${index}`,
        resistance: INITIAL_RESISTANCE,
        ammo: false,
        ...piece,
      };
    }),
    turn,
    lastMove: null,
    winner,
  };
}

function sequence(...values) {
  let index = 0;
  return () => {
    if (index >= values.length) throw new Error('The engine requested more random rolls than expected');
    return values[index++];
  };
}

describe('8×8 initial position and geometry', () => {
  test('uses files a–h, ranks 1–8, and opens with White e2 against unloaded Black e7', () => {
    assert.equal(BOARD_SIZE, 8);
    assert.equal(FILES, 'abcdefgh');
    assert.equal(squareAt(0, 0), 'a1');
    assert.equal(squareAt(7, 7), 'h8');
    assert.equal(squareAt(8, 0), null);
    assert.equal(squareAt(0, -1), null);
    assert.equal(squareAt(0.5, 0), null);
    assert.deepEqual(coordinatesOf('h8'), [7, 7]);
    assert.deepEqual(coordinatesOf('a1'), [0, 0]);
    assert.equal(coordinatesOf('i1'), null);
    assert.equal(coordinatesOf('a9'), null);
    assert.equal(coordinatesOf('a0'), null);
    assert.equal(coordinatesOf('a1x'), null);

    const position = createInitialPosition();
    assert.deepEqual(position.pieces, [
      { id: 'w0', side: 'w', square: 'e2', resistance: 20, ammo: false },
      { id: 'b0', side: 'b', square: 'e7', resistance: 20, ammo: false },
    ]);
    assert.equal(INITIAL_AMMO, false);
    assert.equal(INITIAL_RESISTANCE, 20);
    assert.equal(position.turn, 'w');
    assert.equal(position.lastMove, null);
    assert.equal(position.winner, null);
  });

  test('an unloaded infantry can step one orthogonal square or reload, but cannot fire or melee yet', () => {
    const position = createInitialPosition();
    assert.deepEqual(legalActionsFrom(position, 'e2'), {
      moves: ['e3', 'e1', 'd2', 'f2'],
      melee: [],
      fire: [],
      reload: true,
    });
    assert.equal(actionForTarget(position, 'e2', 'e2')?.kind, 'reload');
    assert.equal(actionForTarget(position, 'e1', 'e2'), null, 'Black is not selectable on White’s turn');
    assert.deepEqual(legalActionsFrom(position, 'e7'), { moves: [], melee: [], fire: [], reload: false });
  });
});

describe('movement: exactly one empty square orthogonally', () => {
  test('does not slide two squares or move diagonally', () => {
    const position = positionWith([
      { side: 'w', square: 'd4' },
      { side: 'b', square: 'h8' },
    ]);
    assert.deepEqual(legalActionsFrom(position, 'd4').moves, ['d5', 'd3', 'c4', 'e4']);
    for (const to of ['d6', 'd2', 'e5', 'c5', 'f4']) {
      assert.equal(actionForTarget(position, 'd4', to), null, `d4→${to} must be rejected`);
    }
    assert.deepEqual(actionForTarget(position, 'd4', 'd4'), { kind: 'reload', from: 'd4' });
  });

  test('edge squares only expose in-bounds steps', () => {
    const position = positionWith([
      { side: 'w', square: 'a1' },
      { side: 'b', square: 'h8' },
    ]);
    assert.deepEqual(legalActionsFrom(position, 'a1').moves, ['a2', 'b1']);
  });

  test('friendly and enemy pieces both block an orthogonal quiet step', () => {
    const position = positionWith([
      { side: 'w', square: 'd4' },
      { side: 'w', square: 'd5' },
      { side: 'b', square: 'e4' },
    ]);
    const actions = legalActionsFrom(position, 'd4');
    assert.deepEqual(actions.moves, ['d3', 'c4']);
    assert.ok(!actions.moves.includes('d5'));
    assert.ok(!actions.moves.includes('e4'));
    assert.deepEqual(actions.melee, [], 'an orthogonal enemy is not a diagonal melee target');
    assert.deepEqual(actions.fire, [], 'unloaded infantry cannot shoot an adjacent enemy');
  });

  test('a quiet step passes the turn, records lastMove, and preserves id/resistance/ammo', () => {
    const position = positionWith([
      { id: 'white-hero', side: 'w', square: 'e2', resistance: 37, ammo: true },
      { side: 'b', square: 'e7' },
    ]);
    const result = attemptAction(position, { kind: 'move', from: 'e2', to: 'e3' }, sequence());
    assert.ok(result);
    assert.deepEqual(result.event, { kind: 'move', pieceId: 'white-hero', from: 'e2', to: 'e3' });
    assert.deepEqual(result.position.pieces, [
      { id: 'white-hero', side: 'w', square: 'e3', resistance: 37, ammo: true },
      { id: 'b0', side: 'b', square: 'e7', resistance: 20, ammo: false },
    ]);
    assert.equal(result.position.turn, 'b');
    assert.deepEqual(result.position.lastMove, ['e2', 'e3']);
    assert.equal(result.position.winner, null);
    assert.deepEqual(legalActionsFrom(result.position, 'e3'), { moves: [], melee: [], fire: [], reload: false });
  });
});

describe('probability formulas', () => {
  test('attack destruction uses (strength − resistance)/100 clamped to [0, 1]', () => {
    assert.equal(attackKillChance(90, 20), 0.7);
    assert.equal(attackKillChance(85, 20), 0.65);
    assert.equal(attackKillChance(65, 20), 0.45);
    assert.equal(attackKillChance(45, 20), 0.25);
    assert.equal(attackKillChance(25, 20), 0.05);
    assert.equal(attackKillChance(5, 20), 0);
    assert.equal(attackKillChance(5, 100), 0);
    assert.equal(attackKillChance(85, -20), 1);
    assert.equal(attackKillChance(85, 0.5), 0.845);
  });

  test('melee counter-attack uses raw Y − Z capped at 1, without dividing by 100', () => {
    assert.equal(meleeCounterKillChance(20, 20), 0);
    assert.equal(meleeCounterKillChance(21, 20), 1);
    assert.equal(meleeCounterKillChance(20.5, 20), 0.5);
    assert.equal(meleeCounterKillChance(20, 19), 1);
    assert.equal(meleeCounterKillChance(20, 25), 0);
    assert.equal(meleeCounterKillChance(120, 20), 1);
  });

  test('clamp01 handles negatives, values above one and NaN', () => {
    assert.equal(clamp01(-0.2), 0);
    assert.equal(clamp01(0.37), 0.37);
    assert.equal(clamp01(12), 1);
    assert.equal(clamp01(Number.NaN), 0);
  });
});

describe('ranged fire: orthogonal ray, five squares, first piece only', () => {
  const strengths = [85, 65, 45, 25, 5];
  assert.deepEqual([...FIRE_STRENGTHS], strengths);
  assert.equal(FIRE_RANGE, 5);

  for (const [index, strength] of strengths.entries()) {
    const distance = index + 1;
    test(`distance ${distance} uses strength ${strength} and the stated kill chance`, () => {
      const targetSquare = `${String.fromCharCode('a'.charCodeAt(0) + distance)}8`;
      const position = positionWith([
        { side: 'w', square: 'a8', ammo: true },
        { side: 'b', square: targetSquare },
      ]);
      const actions = legalActionsFrom(position, 'a8');
      assert.deepEqual(actions.fire, [targetSquare]);
      assert.deepEqual(actions.moves, distance === 1 ? ['a7'] : ['a7', 'b8']);

      const chance = attackKillChance(strength, 20);
      const killRoll = Math.max(0, chance - 0.001);
      const hit = attemptAction(position, { kind: 'fire', from: 'a8', to: targetSquare }, sequence(killRoll));
      assert.ok(hit);
      assert.equal(hit.event.kind, 'fire');
      assert.equal(hit.event.distance, distance);
      assert.equal(hit.event.strength, strength);
      assert.equal(hit.event.killChance, chance);
      assert.equal(hit.event.targetDestroyed, chance > 0);
      assert.equal(hit.position.pieces[0].ammo, false, 'firing consumes the shooter’s ammunition');
      assert.equal(hit.position.turn, 'b');
      assert.deepEqual(hit.position.lastMove, ['a8', targetSquare]);
      if (chance > 0) {
        assert.equal(pieceAt(hit.position, targetSquare), undefined, 'the target is removed on a successful resistance roll');
        assert.equal(hit.position.pieces.length, 1);
        assert.equal(hit.position.winner, 'w');
      } else {
        assert.equal(pieceAt(hit.position, targetSquare)?.side, 'b');
        assert.equal(hit.position.pieces.length, 2);
        assert.equal(hit.position.winner, null);
      }

      if (chance > 0) {
        const miss = attemptAction(position, { kind: 'fire', from: 'a8', to: targetSquare }, sequence(chance));
        assert.ok(miss);
        assert.equal(miss.event.targetDestroyed, false, 'roll equal to chance is a miss');
        assert.equal(miss.position.pieces.length, 2);
        assert.equal(miss.position.pieces.find((piece) => piece.side === 'b')?.square, targetSquare);
        assert.equal(miss.position.pieces.find((piece) => piece.side === 'w')?.ammo, false);
        assert.equal(miss.position.winner, null);
        assert.deepEqual(miss.position.lastMove, ['a8', targetSquare]);
      } else {
        const guaranteedMiss = attemptAction(position, { kind: 'fire', from: 'a8', to: targetSquare }, sequence());
        assert.ok(guaranteedMiss);
        assert.equal(guaranteedMiss.event.targetDestroyed, false);
        assert.equal(guaranteedMiss.event.killChance, 0);
      }
    });
  }

  test('a piece beyond five squares is out of range', () => {
    const position = positionWith([
      { side: 'w', square: 'a8', ammo: true },
      { side: 'b', square: 'g8' },
    ]);
    assert.deepEqual(legalActionsFrom(position, 'a8').fire, []);
    assert.equal(attemptAction(position, { kind: 'fire', from: 'a8', to: 'g8' }, sequence()), null);
  });

  test('the first piece blocks every farther piece in that direction', () => {
    const position = positionWith([
      { side: 'w', square: 'a8', ammo: true },
      { side: 'b', square: 'c8' },
      { side: 'b', square: 'd8' },
    ]);
    const actions = legalActionsFrom(position, 'a8');
    assert.deepEqual(actions.fire, ['c8']);
    assert.equal(actionForTarget(position, 'a8', 'd8'), null, 'the farther enemy cannot be selected through the first');
  });

  test('a friendly first piece blocks the ray and is never a target', () => {
    const position = positionWith([
      { side: 'w', square: 'a8', ammo: true },
      { side: 'w', square: 'c8' },
      { side: 'b', square: 'd8' },
    ]);
    assert.deepEqual(legalActionsFrom(position, 'a8').fire, []);
  });

  test('all four orthogonal directions are selectable and consume the turn', () => {
    const position = positionWith([
      { side: 'w', square: 'd4', ammo: true },
      { side: 'b', square: 'd7' },
      { side: 'b', square: 'd1' },
      { side: 'b', square: 'a4' },
      { side: 'b', square: 'g4' },
    ], 'w');
    assert.deepEqual([...legalActionsFrom(position, 'd4').fire].sort(), ['a4', 'd1', 'd7', 'g4'].sort());
    for (const target of ['d7', 'd1', 'a4', 'g4']) {
      const result = attemptAction(position, { kind: 'fire', from: 'd4', to: target }, () => 0.999);
      assert.ok(result, `d4→${target} should fire`);
      assert.equal(result.position.turn, 'b');
      assert.equal(result.position.winner, null);
      assert.equal(pieceAt(result.position, 'd4')?.ammo, false);
    }
  });

  test('a loaded infantry cannot fire without ammunition and a shot cannot target a friendly piece', () => {
    const unloaded = positionWith([
      { side: 'w', square: 'd4', ammo: false },
      { side: 'b', square: 'e4' },
    ]);
    assert.deepEqual(legalActionsFrom(unloaded, 'd4').fire, []);
    assert.equal(attemptAction(unloaded, { kind: 'fire', from: 'd4', to: 'e4' }, sequence()), null);

    const loaded = positionWith([
      { side: 'w', square: 'd4', ammo: true },
      { side: 'w', square: 'e4' },
      { side: 'b', square: 'h8' },
    ]);
    assert.deepEqual(legalActionsFrom(loaded, 'd4').fire, []);
    assert.equal(attemptAction(loaded, { kind: 'fire', from: 'd4', to: 'e4' }, sequence()), null);
  });

  test('the target’s resistance changes the chance: a resistance-0 target has 0.85 kill chance at range 1', () => {
    const position = positionWith([
      { side: 'w', square: 'd4', ammo: true },
      { side: 'b', square: 'e4', resistance: 0 },
    ]);
    const result = attemptAction(position, { kind: 'fire', from: 'd4', to: 'e4' }, sequence(0.849));
    assert.ok(result);
    assert.equal(result.event.killChance, 0.85);
    assert.equal(result.event.targetDestroyed, true, 'a roll below 0.85 destroys a resistance-0 target');
  });
});

describe('melee: diagonal neighbour, strength 90, primary strike then counter-attack', () => {
  test('only enemy pieces on the four adjacent diagonals are melee targets', () => {
    const position = positionWith([
      { side: 'w', square: 'd4', ammo: true },
      { side: 'b', square: 'c5' },
      { side: 'b', square: 'e5' },
      { side: 'b', square: 'c3' },
      { side: 'b', square: 'e3' },
      { side: 'b', square: 'f6' },
      { side: 'b', square: 'd5' },
    ]);
    const actions = legalActionsFrom(position, 'd4');
    assert.deepEqual([...actions.melee].sort(), ['c3', 'c5', 'e3', 'e5'].sort());
    assert.ok(!actions.melee.includes('d5'), 'orthogonal pieces are never melee targets');
    assert.ok(!actions.melee.includes('f6'), 'diagonal melee cannot reach two squares');
    // The orthogonal enemy blocks the quiet step north; with ammo it can
    // instead be shot along that ray.
    assert.ok(actions.fire.includes('d5'));
    assert.deepEqual(actions.moves, ['d3', 'c4', 'e4']);
  });

  test('if A is destroyed, B advances to A’s square and no counter-attack is rolled', () => {
    const position = positionWith([
      { side: 'w', square: 'd4', ammo: true, resistance: 20 },
      { side: 'b', square: 'c5', resistance: 20 },
    ]);
    let calls = 0;
    const rng = () => {
      calls += 1;
      return 0.699;
    };
    const result = attemptAction(position, { kind: 'melee', from: 'd4', to: 'c5' }, rng);
    assert.ok(result);
    assert.equal(calls, 1, 'only the primary strike roll is needed');
    assert.deepEqual(result.event, {
      kind: 'melee',
      pieceId: 'w0',
      from: 'd4',
      to: 'c5',
      targetId: 'b0',
      targetSide: 'b',
      strength: MELEE_STRENGTH,
      targetKillChance: 0.7,
      counterKillChance: 0,
      targetDestroyed: true,
      attackerDestroyed: false,
    });
    assert.deepEqual(result.position.pieces, [
      { id: 'w0', side: 'w', square: 'c5', resistance: 20, ammo: true },
    ]);
    assert.equal(result.position.turn, 'b');
    assert.deepEqual(result.position.lastMove, ['d4', 'c5']);
    assert.equal(result.position.winner, 'w');
  });

  test('a roll equal to 0.7 leaves A alive; with equal resistances B also survives on a 0 counter chance', () => {
    const position = positionWith([
      { side: 'w', square: 'd4', resistance: 20, ammo: false },
      { side: 'b', square: 'c5', resistance: 20, ammo: true },
    ], 'b');
    let calls = 0;
    const result = attemptAction(
      position,
      { kind: 'melee', from: 'c5', to: 'd4' },
      () => {
        calls += 1;
        return 0.7;
      },
    );
    assert.ok(result);
    assert.equal(calls, 1, 'a zero counter chance needs no random roll');
    assert.equal(result.event.targetDestroyed, false);
    assert.equal(result.event.attackerDestroyed, false);
    assert.equal(result.event.targetKillChance, 0.7);
    assert.equal(result.event.counterKillChance, 0);
    assert.deepEqual(result.position.pieces, [
      { id: 'w0', side: 'w', square: 'd4', resistance: 20, ammo: false },
      { id: 'b0', side: 'b', square: 'c5', resistance: 20, ammo: true },
    ]);
    assert.equal(result.position.turn, 'w');
    assert.deepEqual(result.position.lastMove, ['c5', 'd4']);
    assert.equal(result.position.winner, null);
  });

  test('if A survives with Y − Z ≥ 1, B is certainly destroyed — raw difference, no /100', () => {
    const position = positionWith([
      { side: 'w', square: 'd4', resistance: 21 },
      { side: 'b', square: 'c5', resistance: 20, ammo: true },
    ], 'b');
    let calls = 0;
    const result = attemptAction(
      position,
      { kind: 'melee', from: 'c5', to: 'd4' },
      () => {
        calls += 1;
        return 0.7; // A's kill chance is 0.69, so A survives.
      },
    );
    assert.ok(result);
    assert.equal(calls, 1, 'counter chance 1 needs no uncertain roll');
    assert.equal(result.event.targetDestroyed, false);
    assert.equal(result.event.attackerDestroyed, true);
    assert.equal(result.event.targetKillChance, 0.69);
    assert.equal(result.event.counterKillChance, 1);
    assert.deepEqual(result.position.pieces, [
      { id: 'w0', side: 'w', square: 'd4', resistance: 21, ammo: false },
    ]);
    assert.equal(result.position.turn, 'w');
    assert.equal(result.position.winner, 'w');
    assert.deepEqual(result.position.lastMove, ['c5', 'd4']);
  });

  test('a fractional Y − Z counter chance uses one roll after A survives', () => {
    const position = positionWith([
      { id: 'defender', side: 'w', square: 'd4', resistance: 20.5 },
      { id: 'attacker', side: 'b', square: 'c5', resistance: 20, ammo: false },
    ], 'b');
    assert.ok(Math.abs(attackKillChance(90, 20.5) - 0.695) < 1e-12);
    const counterKilled = attemptAction(
      position,
      { kind: 'melee', from: 'c5', to: 'd4' },
      sequence(0.7, 0.499),
    );
    assert.ok(counterKilled);
    assert.equal(counterKilled.event.counterKillChance, 0.5);
    assert.ok(Math.abs(counterKilled.event.targetKillChance - 0.695) < 1e-12);
    assert.equal(counterKilled.event.targetDestroyed, false);
    assert.equal(counterKilled.event.attackerDestroyed, true);
    assert.deepEqual(counterKilled.position.pieces.map((piece) => piece.id), ['defender']);

    const bothAlive = attemptAction(
      position,
      { kind: 'melee', from: 'c5', to: 'd4' },
      sequence(0.7, 0.5),
    );
    assert.ok(bothAlive);
    assert.equal(bothAlive.event.targetDestroyed, false);
    assert.equal(bothAlive.event.attackerDestroyed, false);
    assert.deepEqual(bothAlive.position.pieces.map((piece) => piece.id), ['defender', 'attacker']);
  });

  test('higher attacker resistance Z yields a negative Y − Z, clamped to zero', () => {
    const position = positionWith([
      { side: 'w', square: 'd4', resistance: 20 },
      { side: 'b', square: 'c5', resistance: 25 },
    ], 'b');
    assert.equal(meleeCounterKillChance(20, 25), 0);
    const result = attemptAction(position, { kind: 'melee', from: 'c5', to: 'd4' }, sequence(0.7));
    assert.ok(result);
    assert.equal(result.event.targetDestroyed, false);
    assert.equal(result.event.attackerDestroyed, false);
    assert.equal(result.event.counterKillChance, 0);
  });

  test('Black uses the same movement, melee and counter-attack rules', () => {
    const position = positionWith([
      { side: 'w', square: 'c5', resistance: 30 },
      { side: 'b', square: 'd4', resistance: 20 },
    ], 'b');
    const result = attemptAction(position, { kind: 'melee', from: 'd4', to: 'c5' }, () => 0);
    assert.ok(result);
    assert.equal(result.event.strength, 90);
    assert.equal(result.event.targetDestroyed, true);
    assert.equal(result.position.winner, 'b');
    assert.deepEqual(result.position.pieces, [
      { id: 'b0', side: 'b', square: 'c5', resistance: 20, ammo: false },
    ]);
  });
});

describe('reload, turn order and rejected intents', () => {
  test('reloading without ammo is an action that loads, passes the turn and records the square', () => {
    const position = createInitialPosition();
    const result = attemptAction(position, { kind: 'reload', from: 'e2' }, sequence());
    assert.ok(result);
    assert.deepEqual(result.event, { kind: 'reload', pieceId: 'w0', from: 'e2' });
    assert.deepEqual(result.position.pieces[0], {
      id: 'w0',
      side: 'w',
      square: 'e2',
      resistance: 20,
      ammo: true,
    });
    assert.equal(result.position.pieces[1].ammo, false);
    assert.equal(result.position.turn, 'b');
    assert.deepEqual(result.position.lastMove, ['e2', 'e2']);
    assert.equal(result.position.winner, null);
    assert.equal(legalActionsFrom(result.position, 'e2').reload, false);
    assert.equal(actionForTarget(result.position, 'e2', 'e2'), null, 'a loaded piece deselects instead of reloading');
    assert.equal(attemptAction(result.position, { kind: 'reload', from: 'e2' }, sequence()), null);
  });

  test('the opponent cannot act on the waiting side’s pieces', () => {
    const position = positionWith([
      { side: 'w', square: 'd4', ammo: true },
      { side: 'b', square: 'e4' },
    ], 'w');
    for (const piece of position.pieces) {
      if (piece.side === 'w') continue;
      for (const action of [
        { kind: 'move', from: piece.square, to: 'e5' },
        { kind: 'reload', from: piece.square },
        { kind: 'fire', from: piece.square, to: 'd4' },
        { kind: 'melee', from: piece.square, to: 'd5' },
      ]) {
        assert.equal(attemptAction(position, action, sequence()), null, `${action.kind} by waiting side must fail`);
      }
    }
  });

  test('illegal requests leave the original position untouched', () => {
    const position = createInitialPosition();
    const snapshot = structuredClone(position);
    for (const action of [
      { kind: 'move', from: 'e2', to: 'e4' },
      { kind: 'move', from: 'e2', to: 'd3' },
      { kind: 'move', from: 'e2', to: 'e7' },
      { kind: 'move', from: 'e2', to: 'e2' },
      { kind: 'move', from: 'e7', to: 'e6' },
      { kind: 'fire', from: 'e2', to: 'e7' },
      { kind: 'fire', from: 'e2', to: 'd2' },
      { kind: 'melee', from: 'e2', to: 'd3' },
      { kind: 'melee', from: 'e2', to: 'e7' },
      { kind: 'reload', from: 'e7' },
      { kind: 'reload', from: 'z99' },
    ]) {
      assert.equal(attemptAction(position, action, sequence()), null, `${JSON.stringify(action)} must be rejected`);
    }
    assert.deepEqual(position, snapshot);
  });

  test('attemptAction rejects a mismatched action kind even when the target is listed elsewhere', () => {
    const position = positionWith([
      { side: 'w', square: 'd4', ammo: true },
      { side: 'b', square: 'e4' },
      { side: 'b', square: 'e5' },
    ]);
    assert.equal(attemptAction(position, { kind: 'move', from: 'd4', to: 'e4' }, sequence()), null);
    assert.equal(attemptAction(position, { kind: 'melee', from: 'd4', to: 'e4' }, sequence()), null);
    assert.equal(attemptAction(position, { kind: 'fire', from: 'd4', to: 'e5' }, sequence()), null);
    assert.equal(attemptAction(position, { kind: 'move', from: 'd4', to: 'e5' }, sequence()), null);
  });

  test('a finished game has no destinations and rejects every later action', () => {
    const finished = positionWith([
      { side: 'w', square: 'd4', ammo: true },
    ], 'b', 'w');
    assert.deepEqual(legalActionsFrom(finished, 'd4'), { moves: [], melee: [], fire: [], reload: false });
    assert.equal(actionForTarget(finished, 'd4', 'd5'), null);
    assert.equal(actionForTarget(finished, 'd4', 'd4'), null);
    assert.equal(attemptAction(finished, { kind: 'move', from: 'd4', to: 'd5' }, sequence()), null);
    assert.equal(attemptAction(finished, { kind: 'reload', from: 'd4' }, sequence()), null);
  });
});
