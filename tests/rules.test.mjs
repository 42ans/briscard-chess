// SPDX-License-Identifier: AGPL-3.0-or-later

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  INITIAL_RESISTANCE,
  applyMove,
  createInitialPosition,
  legalDestinations,
  legalMovesFrom,
  toFen,
} from '../src/rules.ts';

/** Build an immutable test position with the same shape as createInitialPosition. */
function positionWith(pieces, turn = 'w', winner = null) {
  return {
    pieces: pieces.map((piece) => ({ resistance: INITIAL_RESISTANCE, ...piece })),
    turn,
    lastMove: null,
    winner,
  };
}

describe('initial Briscard position', () => {
  test('is white at e2 against black at e7, with White to move', () => {
    const position = createInitialPosition();
    assert.deepEqual(position.pieces, [
      { side: 'w', square: 'e2', resistance: INITIAL_RESISTANCE },
      { side: 'b', square: 'e7', resistance: INITIAL_RESISTANCE },
    ]);
    assert.equal(INITIAL_RESISTANCE, 20);
    assert.equal(position.turn, 'w');
    assert.equal(position.lastMove, null);
    assert.equal(position.winner, null);
    assert.equal(toFen(position), '8/4p3/8/8/8/8/4P3/8 w - - 0 1');
  });

  test('White may slide horizontally or vertically to empty squares only', () => {
    const moves = legalMovesFrom(createInitialPosition(), 'e2');
    assert.deepEqual(
      [...moves].sort(),
      ['a2', 'b2', 'c2', 'd2', 'e1', 'e3', 'e4', 'e5', 'e6', 'f2', 'g2', 'h2'].sort(),
    );
    assert.ok(!moves.includes('e7'), 'a non-adjacent enemy on the same file is not a capture');
  });

  test('only the side to move owns selectable pieces and destinations', () => {
    const position = createInitialPosition();
    assert.deepEqual(legalMovesFrom(position, 'e7'), []);
    assert.deepEqual([...legalDestinations(position).keys()], ['e2']);
  });

  test('an ordinary move passes the turn, records last move and updates the board', () => {
    const next = applyMove(createInitialPosition(), 'e2', 'e4');
    assert.ok(next);
    assert.deepEqual(next.pieces, [
      { side: 'b', square: 'e7', resistance: 20 },
      { side: 'w', square: 'e4', resistance: 20 },
    ]);
    assert.equal(next.turn, 'b');
    assert.deepEqual(next.lastMove, ['e2', 'e4']);
    assert.equal(next.winner, null);
    assert.equal(toFen(next), '8/4p3/8/8/4P3/8/8/8 b - - 0 1');
    assert.deepEqual(legalMovesFrom(next, 'e4'), [], 'White may not move twice in a row');
  });

  test('an enemy in line blocks the ray at any distance and can only be taken when adjacent', () => {
    const far = positionWith([
      { side: 'w', square: 'e2' },
      { side: 'b', square: 'e7' },
    ]);
    assert.ok(!legalMovesFrom(far, 'e2').includes('e7'));

    const adjacent = positionWith([
      { side: 'w', square: 'e5' },
      { side: 'b', square: 'e6' },
    ]);
    const moves = legalMovesFrom(adjacent, 'e5');
    assert.ok(moves.includes('e6'), 'the adjacent enemy is captured');
    assert.ok(!moves.includes('e7') && !moves.includes('e8'), 'the capture never slides beyond it');
  });

  test('a piece cannot pass through or land on a friendly piece', () => {
    const position = positionWith([
      { side: 'w', square: 'd4' },
      { side: 'w', square: 'd6' },
      { side: 'b', square: 'h8' },
    ]);
    const moves = legalMovesFrom(position, 'd4');
    assert.ok(moves.includes('d5'));
    assert.ok(!moves.includes('d6'));
    assert.ok(!moves.includes('d7'));
    assert.ok(!moves.includes('d8'));
  });
});

describe('capture rule: one square in any of eight directions', () => {
  const directions = [
    ['north', 0, 1],
    ['south', 0, -1],
    ['west', -1, 0],
    ['east', 1, 0],
    ['north-east', 1, 1],
    ['north-west', -1, 1],
    ['south-east', 1, -1],
    ['south-west', -1, -1],
  ];
  const files = 'abcdefgh';
  function at(file, rank) {
    return `${files[file]}${rank + 1}`;
  }

  for (const [name, stepFile, stepRank] of directions) {
    test(`White can capture an adjacent enemy to the ${name}`, () => {
      const target = at(3 + stepFile, 3 + stepRank); // White starts on d4.
      const position = positionWith([
        { side: 'w', square: 'd4' },
        { side: 'b', square: target },
      ]);
      assert.ok(legalMovesFrom(position, 'd4').includes(target));

      const next = applyMove(position, 'd4', target);
      assert.ok(next, `${target} should be a legal capture`);
      assert.deepEqual(next.pieces, [{ side: 'w', square: target, resistance: 20 }]);
      assert.equal(next.turn, 'b');
      assert.deepEqual(next.lastMove, ['d4', target]);
      assert.equal(next.winner, 'w');
    });
  }

  test('all eight adjacent enemies are legal targets at once', () => {
    const enemies = directions.map(([, df, dr]) => ({ side: 'b', square: at(3 + df, 3 + dr) }));
    const position = positionWith([{ side: 'w', square: 'd4' }, ...enemies]);
    const moves = legalMovesFrom(position, 'd4');
    for (const enemy of enemies) assert.ok(moves.includes(enemy.square));
  });

  test('diagonal captures do not turn into diagonal sliding, and orthogonals do not slide through', () => {
    const position = positionWith([
      { side: 'w', square: 'd4' },
      { side: 'b', square: 'e4' },
      { side: 'b', square: 'e5' },
      { side: 'b', square: 'f6' },
    ]);
    const moves = legalMovesFrom(position, 'd4');
    assert.ok(moves.includes('e4'));
    assert.ok(moves.includes('e5'));
    assert.ok(!moves.includes('f4'), 'cannot move beyond the adjacent enemy on the rank');
    assert.ok(!moves.includes('f5') && !moves.includes('f6'), 'cannot slide diagonally');
    assert.ok(!moves.includes('e6') && !moves.includes('e7'), 'cannot jump the adjacent diagonal enemy');
  });

  test('Black uses the same movement and capture rules', () => {
    const afterWhite = applyMove(createInitialPosition(), 'e2', 'e4');
    assert.ok(afterWhite);

    const blackMoves = legalMovesFrom(afterWhite, 'e7');
    assert.deepEqual(
      [...blackMoves].sort(),
      ['a7', 'b7', 'c7', 'd7', 'e5', 'e6', 'e8', 'f7', 'g7', 'h7'].sort(),
    );
    assert.ok(!blackMoves.includes('e4'), 'White is still three squares away');
    assert.deepEqual([...legalDestinations(afterWhite).keys()], ['e7']);

    const capture = applyMove(
      positionWith([
        { side: 'w', square: 'd4' },
        { side: 'b', square: 'e3' },
      ], 'b'),
      'e3',
      'd4',
    );
    assert.ok(capture);
    assert.deepEqual(capture.pieces, [{ side: 'b', square: 'd4', resistance: 20 }]);
    assert.equal(capture.winner, 'b');
  });
});

describe('finished games and rejected intents', () => {
  test('resistance is a per-piece attribute preserved by quiet moves and captures', () => {
    const white20 = positionWith([
      { side: 'w', square: 'd4', resistance: 20 },
      { side: 'b', square: 'e5', resistance: 31 },
    ]);

    const quiet = applyMove(white20, 'd4', 'd5');
    assert.ok(quiet);
    assert.deepEqual(
      quiet.pieces.find((piece) => piece.side === 'w'),
      { side: 'w', square: 'd5', resistance: 20 },
    );
    assert.deepEqual(
      quiet.pieces.find((piece) => piece.side === 'b'),
      { side: 'b', square: 'e5', resistance: 31 },
    );

    const capture = applyMove(white20, 'd4', 'e5');
    assert.ok(capture);
    assert.deepEqual(capture.pieces, [{ side: 'w', square: 'e5', resistance: 20 }]);
    assert.notEqual(white20.pieces[0], quiet.pieces.find((piece) => piece.side === 'w'));
  });

  test('capturing the last enemy ends the demo, clears destination hints and rejects further moves', () => {
    const position = positionWith([
      { side: 'w', square: 'd4' },
      { side: 'b', square: 'e5' },
    ]);
    const finished = applyMove(position, 'd4', 'e5');
    assert.ok(finished);
    assert.equal(finished.winner, 'w');
    assert.deepEqual(legalDestinations(finished), new Map());
    assert.deepEqual(legalMovesFrom(finished, 'e5'), []);
    assert.equal(applyMove(finished, 'e5', 'd5'), null);
  });

  test('illegal requests leave the position untouched', () => {
    const position = createInitialPosition();
    for (const [from, to] of [
      ['e2', 'e7'], // not adjacent, so blocked rather than capturable
      ['e2', 'f3'], // normal chess pawn diagonal is not a legal destination here
      ['e2', 'd3'], // nor is a one-square diagonal quiet move
      ['e2', 'e2'],
      ['e7', 'e5'], // Black is not to move
      ['a1', 'a2'], // no piece
    ]) {
      assert.equal(applyMove(position, from, to), null, `${from}-${to} must be rejected`);
    }
    assert.deepEqual(position, createInitialPosition());
  });
});
