// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Adapted from 42ans chess's src/board-geometry.ts, used with the permission
// recorded in the project README. Briscard's board is 16×16, but it is viewed
// through an 8×8-square window at the original square size. Pointer mapping
// therefore uses sixteen bands across the pannable world, while the visible
// frame is still snapped to whole eight-device-pixel bands so each square has
// exactly the same device-pixel size as in the original 8×8 demo.

export const BOARD_SIDE = 16;
const FILES = 'abcdefghijklmnop';

export interface PointerBoardBounds {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export type PointerBoardOrientation = 'white' | 'black';

/**
 * Resolve a square from client coordinates. Destination highlighting and
 * click/drop handling share this one lookup so a pointer can never highlight
 * one square and activate another.
 */
export function squareAtClientPoint(
  bounds: PointerBoardBounds,
  orientation: PointerBoardOrientation,
  clientX: number,
  clientY: number,
): string | undefined {
  if (!(bounds.width > 0 && bounds.height > 0)) return undefined;
  const localX = clientX - bounds.left;
  const localY = clientY - bounds.top;
  if (localX < 0 || localY < 0 || localX >= bounds.width || localY >= bounds.height) {
    return undefined;
  }

  const column = Math.min(
    BOARD_SIDE - 1,
    Math.max(0, Math.floor((localX * BOARD_SIDE) / bounds.width)),
  );
  const row = Math.min(
    BOARD_SIDE - 1,
    Math.max(0, Math.floor((localY * BOARD_SIDE) / bounds.height)),
  );
  const file = orientation === 'white' ? column : BOARD_SIDE - 1 - column;
  const rank = orientation === 'white' ? BOARD_SIDE - 1 - row : row;
  return `${FILES[file]}${rank + 1}`;
}

/**
 * Largest CSS width not exceeding availableCssWidth whose device-pixel width
 * is a whole multiple of eight. This is the width of the visible eight-square
 * window; the pannable world is twice as wide, so its sixteen squares each get
 * an integral number of device pixels as well.
 */
export function deviceAlignedBoardWidth(availableCssWidth: number, dpr: number): number {
  if (!Number.isFinite(availableCssWidth) || availableCssWidth <= 0 || !Number.isFinite(dpr) || dpr <= 0) {
    return 0;
  }
  const devicePixels = Math.floor((availableCssWidth * dpr) / 8) * 8;
  return devicePixels / dpr;
}
