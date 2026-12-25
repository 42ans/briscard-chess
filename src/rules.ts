// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Key } from '@lichess-org/chessground/types';

export type Side = 'w' | 'b';
export type Square = Key;

export interface LineInfantry {
  readonly side: Side;
  readonly square: Square;
  /** Orange number shown at the square's lower-right; no combat rule uses it yet. */
  readonly resistance: number;
}

export interface Position {
  readonly pieces: readonly LineInfantry[];
  readonly turn: Side;
  readonly lastMove: readonly [Square, Square] | null;
  readonly winner: Side | null;
}

/**
 * Briscard's first demo rules
 * ---------------------------
 * - A line infantry may move, without capturing, to any empty square on its
 *   rank or file until another piece blocks the way. It never jumps.
 * - It captures an enemy on any of the eight immediately adjacent squares:
 *   four orthogonal and four diagonal. Captures do not slide.
 * - White and black alternate; White opens. Capturing the opposing side's
 *   last piece ends the demo.
 *
 * The board artwork is deliberately separate from these rules: Chessground
 * receives standard pawns in the FEN, and the view swaps their artwork for
 * the line-infantry SVGs. The rules here never depend on that rendering choice.
 */

const FILES = 'abcdefgh';
const ORTHOGONAL_STEPS: readonly (readonly [number, number])[] = [
  [0, 1],
  [0, -1],
  [-1, 0],
  [1, 0],
];
const CAPTURE_STEPS: readonly (readonly [number, number])[] = [
  [0, 1],
  [0, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [1, 1],
  [-1, -1],
  [1, -1],
];

export const INITIAL_WHITE_SQUARE: Square = 'e2';
export const INITIAL_BLACK_SQUARE: Square = 'e7';
export const INITIAL_RESISTANCE = 20;

export function createInitialPosition(): Position {
  return {
    pieces: [
      { side: 'w', square: INITIAL_WHITE_SQUARE, resistance: INITIAL_RESISTANCE },
      { side: 'b', square: INITIAL_BLACK_SQUARE, resistance: INITIAL_RESISTANCE },
    ],
    turn: 'w',
    lastMove: null,
    winner: null,
  };
}

export function otherSide(side: Side): Side {
  return side === 'w' ? 'b' : 'w';
}

function squareAt(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}` as Square;
}

function coordinatesOf(square: Square): readonly [file: number, rank: number] {
  return [FILES.indexOf(square[0]), square.charCodeAt(1) - '1'.charCodeAt(0)];
}

export function pieceAt(position: Position, square: Square): LineInfantry | undefined {
  return position.pieces.find((piece) => piece.square === square);
}

/**
 * Every legal destination for the piece on `from`, in board geometry rather
 * than in Chessground state. An empty list also covers pieces that are not on
 * the board, belong to the waiting side, or are in a finished game.
 */
export function legalMovesFrom(position: Position, from: Square): Square[] {
  if (position.winner !== null) return [];

  const piece = pieceAt(position, from);
  if (!piece || piece.side !== position.turn) return [];

  const occupied = new Map(position.pieces.map((item) => [item.square, item] as const));
  const [file, rank] = coordinatesOf(from);
  const moves: Square[] = [];

  // Quiet moves: rook-like travel along the current rank or file. The first
  // occupied square stops the ray, whether it holds a friend or an enemy.
  for (const [stepFile, stepRank] of ORTHOGONAL_STEPS) {
    for (let distance = 1; ; distance += 1) {
      const next = squareAt(file + stepFile * distance, rank + stepRank * distance);
      if (!next) break;
      const occupant = occupied.get(next);
      if (occupant) break;
      moves.push(next);
    }
  }

  // Captures: exactly one square, in each of the eight adjacent directions.
  for (const [stepFile, stepRank] of CAPTURE_STEPS) {
    const next = squareAt(file + stepFile, rank + stepRank);
    if (!next) continue;
    const target = occupied.get(next);
    if (target && target.side !== piece.side) moves.push(next);
  }

  return moves;
}

/** Chessground's `movable.dests` for the side whose turn it is. */
export function legalDestinations(position: Position): Map<Square, Square[]> {
  const destinations = new Map<Square, Square[]>();
  if (position.winner !== null) return destinations;

  for (const piece of position.pieces) {
    if (piece.side !== position.turn) continue;
    const moves = legalMovesFrom(position, piece.square);
    if (moves.length > 0) destinations.set(piece.square, moves);
  }
  return destinations;
}

/**
 * Returns the next immutable position, or null if the requested move is not
 * legal. A legal destination occupied by an enemy is a capture; the enemy is
 * removed before checking whether either side has run out of infantry.
 */
export function applyMove(position: Position, from: Square, to: Square): Position | null {
  if (!legalMovesFrom(position, from).includes(to)) return null;

  const mover = pieceAt(position, from);
  if (!mover) return null;

  const pieces = position.pieces
    .filter((piece) => piece.square !== from && piece.square !== to);
  pieces.push({ side: mover.side, square: to, resistance: mover.resistance });

  const nextSide = otherSide(mover.side);
  const opponentRemains = pieces.some((piece) => piece.side === nextSide);

  return {
    pieces,
    turn: nextSide,
    lastMove: [from, to],
    winner: opponentRemains ? null : mover.side,
  };
}

/**
 * A conventional FEN for Chessground. Line infantry are shown through the
 * standard pawn role (`P` / `p`); the view replaces that artwork with the
 * licensed line-infantry sprites.
 */
export function toFen(position: Position): string {
  const board = new Map(position.pieces.map((piece) => [piece.square, piece] as const));
  const rows: string[] = [];

  for (let rank = 7; rank >= 0; rank -= 1) {
    let row = '';
    let empty = 0;
    for (let file = 0; file < 8; file += 1) {
      const square = squareAt(file, rank);
      const piece = square ? board.get(square) : undefined;
      if (!piece) {
        empty += 1;
        continue;
      }
      if (empty > 0) {
        row += String(empty);
        empty = 0;
      }
      row += piece.side === 'w' ? 'P' : 'p';
    }
    if (empty > 0) row += String(empty);
    rows.push(row);
  }

  return `${rows.join('/')} ${position.turn} - - 0 1`;
}
