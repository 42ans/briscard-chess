// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Adapted from 42ans chess's src/board-geometry.ts, used with the permission
// recorded in the project README. It keeps Chessground's pointer hit test and
// the rendered board geometry in agreement.

import { getKeyAtDomPos } from '@lichess-org/chessground/board';
import type { Key } from '@lichess-org/chessground/types';

export interface PointerBoardBounds {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export type PointerBoardOrientation = 'white' | 'black';

/**
 * Resolve a square from client coordinates using Chessground's own lookup, so
 * destination hover and the actual click/drag use the same geometry.
 */
export function squareAtClientPoint(
  bounds: PointerBoardBounds,
  orientation: PointerBoardOrientation,
  clientX: number,
  clientY: number,
): Key | undefined {
  return getKeyAtDomPos([clientX, clientY], orientation === 'white', bounds as DOMRectReadOnly);
}

/**
 * Largest CSS width not exceeding availableCssWidth whose device-pixel width
 * is a whole multiple of eight. Every rank and file then occupies an equal
 * integral number of device pixels before the browser's own rasterisation.
 */
export function deviceAlignedBoardWidth(availableCssWidth: number, dpr: number): number {
  if (!Number.isFinite(availableCssWidth) || availableCssWidth <= 0 || !Number.isFinite(dpr) || dpr <= 0) {
    return 0;
  }
  const devicePixels = Math.floor((availableCssWidth * dpr) / 8) * 8;
  return devicePixels / dpr;
}
