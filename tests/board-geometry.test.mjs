// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Geometry checks carried over from 42ans chess, used with permission, and
// extended for Briscard's 16×16 board.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOARD_SIDE, deviceAlignedBoardWidth, squareAtClientPoint } from '../src/board-geometry.ts';

test('visible frame width stays within the column on whole eight-device-pixel bands', () => {
  for (const dpr of [1, 1.1, 1.25, 1.5, 1.75, 2, 2.5]) {
    for (const available of [360, 392.4, 632, 792, 793.333]) {
      const width = deviceAlignedBoardWidth(available, dpr);
      assert.ok(width > 0 && width <= available + 1e-9, `width ${width} exceeds ${available} at dpr ${dpr}`);
      const devicePixels = width * dpr;
      assert.ok(Math.abs(devicePixels - Math.round(devicePixels)) < 1e-7, `non-integral device width ${devicePixels}`);
      assert.equal(Math.round(devicePixels) % 8, 0, `visible frame device width ${devicePixels} is not divisible by eight`);
    }
  }
  assert.equal(BOARD_SIDE, 16);
  assert.equal(deviceAlignedBoardWidth(792, 1), 792);
  assert.equal(deviceAlignedBoardWidth(800, 1), 800);
  assert.equal(deviceAlignedBoardWidth(792, 1.25), 787.2);
  assert.equal(deviceAlignedBoardWidth(664, 1), 664);
  assert.equal(deviceAlignedBoardWidth(0, 1), 0);
  assert.equal(deviceAlignedBoardWidth(792, 0), 0);
  assert.equal(deviceAlignedBoardWidth(Number.NaN, 1), 0);
});

test('pointer hit test matches every square centre for both orientations', () => {
  const bounds = { left: 150.40625, top: 115.5, width: 787.1875, height: 787.1875 };
  const files = 'abcdefghijklmnop';
  for (const orientation of ['white', 'black']) {
    for (let row = 0; row < 16; row += 1) {
      for (let column = 0; column < 16; column += 1) {
        const x = bounds.left + ((column + 0.5) * bounds.width) / 16;
        const y = bounds.top + ((row + 0.5) * bounds.height) / 16;
        const file = orientation === 'white' ? column : 15 - column;
        const rank = orientation === 'white' ? 15 - row : row;
        assert.equal(squareAtClientPoint(bounds, orientation, x, y), `${files[file]}${rank + 1}`);
      }
    }
  }
});

test('edges belong to the nearer square and points outside the board are rejected', () => {
  const bounds = { left: 100, top: 50, width: 800, height: 800 };
  // Each cell is 50×50; a16 is light at the top-left.
  assert.equal(squareAtClientPoint(bounds, 'white', 100, 50), 'a16');
  assert.equal(squareAtClientPoint(bounds, 'white', 149.999, 99.999), 'a16');
  assert.equal(squareAtClientPoint(bounds, 'white', 150, 100), 'b15');
  assert.equal(squareAtClientPoint(bounds, 'white', 899.999, 849.999), 'p1');
  assert.equal(squareAtClientPoint(bounds, 'black', 100, 50), 'p1');
  assert.equal(squareAtClientPoint(bounds, 'black', 899.999, 849.999), 'a16');
  assert.equal(squareAtClientPoint(bounds, 'white', 900, 400), undefined);
  assert.equal(squareAtClientPoint(bounds, 'white', 400, 850), undefined);
  assert.equal(squareAtClientPoint(bounds, 'white', 99.999, 400), undefined);
  assert.equal(squareAtClientPoint(bounds, 'white', 400, 49.999), undefined);
  assert.equal(squareAtClientPoint({ left: 0, top: 0, width: 0, height: 0 }, 'white', 0, 0), undefined);
});
