// SPDX-License-Identifier: AGPL-3.0-or-later

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  COORDINATE_FONT_TO_SQUARE_RATIO,
  COORDINATE_PADDING_TO_SQUARE_RATIO,
  COORDINATE_REFERENCE_FONT_PX,
  COORDINATE_REFERENCE_PADDING_PX,
  REFERENCE_SQUARE_PX,
  RESISTANCE_FONT_TO_SQUARE_RATIO,
  RESISTANCE_INSET_TO_SQUARE_RATIO,
  RESISTANCE_REFERENCE_FONT_PX,
  RESISTANCE_REFERENCE_INSET_PX,
  resistanceLabelMetrics,
} from '../src/label-metrics.ts';

function close(actual, expected, epsilon = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} should be within ${epsilon} of ${expected}`);
}

test('resistance digits use the same square-bound size as coordinate labels', () => {
  assert.equal(REFERENCE_SQUARE_PX, 83);
  assert.equal(COORDINATE_REFERENCE_FONT_PX, 12);
  assert.equal(COORDINATE_REFERENCE_PADDING_PX, 4);
  assert.equal(RESISTANCE_REFERENCE_FONT_PX, 12);
  assert.equal(RESISTANCE_REFERENCE_FONT_PX, COORDINATE_REFERENCE_FONT_PX);
  assert.equal(RESISTANCE_REFERENCE_INSET_PX, 3.5);
  close(COORDINATE_FONT_TO_SQUARE_RATIO, 12 / 83, 1e-12);
  close(COORDINATE_PADDING_TO_SQUARE_RATIO, 4 / 83, 1e-12);
  close(RESISTANCE_FONT_TO_SQUARE_RATIO, 12 / 83, 1e-12);
  close(RESISTANCE_FONT_TO_SQUARE_RATIO, COORDINATE_FONT_TO_SQUARE_RATIO, 1e-15);
  close(RESISTANCE_INSET_TO_SQUARE_RATIO, 3.5 / 83, 1e-12);

  for (const square of [44.5, 64, 83, 100, 132.8]) {
    const metrics = resistanceLabelMetrics(square);
    close(metrics.fontPx / square, 12 / 83, 1e-12);
    close(metrics.insetPx / square, 3.5 / 83, 1e-12);
  }
  close(resistanceLabelMetrics(83).fontPx, 12, 1e-12);
  close(resistanceLabelMetrics(83).insetPx, 3.5, 1e-12);
  close(resistanceLabelMetrics(44.5).fontPx, 6.4337349398, 1e-9);
  close(resistanceLabelMetrics(44.5).insetPx, 1.876506024, 1e-9);
  close(resistanceLabelMetrics(100).fontPx, 14.4578313253, 1e-9);
  close(resistanceLabelMetrics(100).insetPx, 4.21686747, 1e-9);
});

test('board CSS derives every coordinate label size and inset from --square-size', () => {
  const css = readFileSync(new URL('../src/board.css', import.meta.url), 'utf8');
  assert.match(css, /font-size:\s*calc\(var\(--square-size, 83px\) \* 0\.1445783133\)/);
  const paddingLiterals = [...css.matchAll(/calc\(var\(--square-size, 83px\) \* 0\.0481927711\)/g)];
  assert.ok(paddingLiterals.length >= 3, 'rank top/right inset and file left inset all follow the square size');
  close(12 / 83, 0.1445783133, 1e-10);
  close(4 / 83, 0.0481927711, 1e-10);
});
