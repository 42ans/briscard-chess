// SPDX-License-Identifier: AGPL-3.0-or-later

export type Side = 'w' | 'b';
export type Square = string;
export type ActionKind = 'move' | 'melee' | 'fire' | 'reload';
export type RandomSource = () => number;

export interface LineInfantry {
  readonly id: string;
  readonly side: Side;
  readonly square: Square;
  /** Resistance Y/Z used by both attack formulas. */
  readonly resistance: number;
  /** A loaded infantry may fire once; firing consumes the cartridge. */
  readonly ammo: boolean;
}

export interface Position {
  readonly pieces: readonly LineInfantry[];
  readonly turn: Side;
  readonly lastMove: readonly [Square, Square] | null;
  readonly winner: Side | null;
}

export interface LegalActions {
  readonly moves: readonly Square[];
  readonly melee: readonly Square[];
  readonly fire: readonly Square[];
  readonly reload: boolean;
}

export interface MoveAction {
  readonly kind: 'move';
  readonly from: Square;
  readonly to: Square;
}

export interface MeleeAction {
  readonly kind: 'melee';
  readonly from: Square;
  readonly to: Square;
}

export interface FireAction {
  readonly kind: 'fire';
  readonly from: Square;
  readonly to: Square;
}

export interface ReloadAction {
  readonly kind: 'reload';
  readonly from: Square;
}

export type Action = MoveAction | MeleeAction | FireAction | ReloadAction;

export interface MoveEvent {
  readonly kind: 'move';
  readonly pieceId: string;
  readonly from: Square;
  readonly to: Square;
}

export interface ReloadEvent {
  readonly kind: 'reload';
  readonly pieceId: string;
  readonly from: Square;
}

export interface FireEvent {
  readonly kind: 'fire';
  readonly pieceId: string;
  readonly from: Square;
  readonly to: Square;
  readonly targetId: string;
  readonly targetSide: Side;
  readonly distance: number;
  readonly strength: number;
  readonly killChance: number;
  readonly targetDestroyed: boolean;
}

export interface MeleeEvent {
  readonly kind: 'melee';
  readonly pieceId: string;
  readonly from: Square;
  readonly to: Square;
  readonly targetId: string;
  readonly targetSide: Side;
  readonly strength: number;
  /** A's chance to be destroyed: clamp((X - Y) / 100, 0, 1). */
  readonly targetKillChance: number;
  /** B's counter-attack chance when A survives: clamp(Y - Z, 0, 1). */
  readonly counterKillChance: number;
  readonly targetDestroyed: boolean;
  readonly attackerDestroyed: boolean;
}

export type GameEvent = MoveEvent | ReloadEvent | FireEvent | MeleeEvent;

export interface ActionResult {
  readonly position: Position;
  readonly event: GameEvent;
}

/**
 * Briscard's 16×16 rules
 * ----------------------
 * Every line infantry may perform exactly one action per turn:
 * - move one empty square up, down, left or right;
 * - melee-attack an enemy on one of the four diagonal neighbours at strength 90;
 * - if loaded, fire along an orthogonal ray up to five squares away at the
 *   first piece encountered, using strengths 85/65/45/25/5 by distance;
 * - if unloaded, click the selected infantry again to reload.
 *
 * A ranged hit destroys a resistance-Y target with probability
 * clamp((X - Y) / 100, 0, 1). A melee hit resolves A's destruction first with
 * the same formula; if A survives, B is destroyed with probability
 * clamp(Y - Z, 0, 1). The counter-attack formula intentionally has no /100,
 * exactly as specified in the current brief.
 */

export const BOARD_SIZE = 16;
export const FILES = 'abcdefghijklmnop';
export const INITIAL_WHITE_SQUARE: Square = 'e2';
export const INITIAL_BLACK_SQUARE: Square = 'e7';
export const INITIAL_RESISTANCE = 20;
export const INITIAL_AMMO = false;
export const MELEE_STRENGTH = 90;
export const FIRE_RANGE = 5;
export const FIRE_STRENGTHS = [85, 65, 45, 25, 5] as const;

const ORTHOGONAL_STEPS: readonly (readonly [number, number])[] = [
  [0, 1],
  [0, -1],
  [-1, 0],
  [1, 0],
];
const DIAGONAL_STEPS: readonly (readonly [number, number])[] = [
  [-1, 1],
  [1, 1],
  [-1, -1],
  [1, -1],
];

export function createInitialPosition(): Position {
  return {
    pieces: [
      {
        id: 'w0',
        side: 'w',
        square: INITIAL_WHITE_SQUARE,
        resistance: INITIAL_RESISTANCE,
        ammo: INITIAL_AMMO,
      },
      {
        id: 'b0',
        side: 'b',
        square: INITIAL_BLACK_SQUARE,
        resistance: INITIAL_RESISTANCE,
        ammo: INITIAL_AMMO,
      },
    ],
    turn: 'w',
    lastMove: null,
    winner: null,
  };
}

export function otherSide(side: Side): Side {
  return side === 'w' ? 'b' : 'w';
}

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Chance for either ranged fire or the primary melee strike to destroy a target. */
export function attackKillChance(strength: number, targetResistance: number): number {
  return clamp01((strength - targetResistance) / 100);
}

/**
 * Chance that B is destroyed after B's melee attack failed to destroy A.
 * The current brief gives Y - Z directly, with only a [0, 1] clamp.
 */
export function meleeCounterKillChance(
  targetResistance: number,
  attackerResistance: number,
): number {
  return clamp01(targetResistance - attackerResistance);
}

/** Enumerate every square key as `file + rank`, e.g. a1 … p16. */
export function squareAt(file: number, rank: number): Square | null {
  if (!Number.isInteger(file) || !Number.isInteger(rank)) return null;
  if (file < 0 || file >= BOARD_SIZE || rank < 0 || rank >= BOARD_SIZE) return null;
  return `${FILES[file]}${rank + 1}`;
}

export function coordinatesOf(square: Square): readonly [file: number, rank: number] | null {
  const file = FILES.indexOf(square[0] ?? '');
  const rank = Number(square.slice(1)) - 1;
  if (file < 0 || !Number.isInteger(rank) || rank < 0 || rank >= BOARD_SIZE) return null;
  return [file, rank];
}

export function isSquare(square: string): square is Square {
  return coordinatesOf(square) !== null;
}

export function pieceAt(position: Position, square: Square): LineInfantry | undefined {
  return position.pieces.find((piece) => piece.square === square);
}

const NO_ACTIONS: LegalActions = { moves: [], melee: [], fire: [], reload: false };

/**
 * Every action available to the piece on `from`, in board geometry. An empty
 * set also covers pieces that are absent, belong to the waiting side, or are
 * in a finished game.
 */
export function legalActionsFrom(position: Position, from: Square): LegalActions {
  if (position.winner !== null) return NO_ACTIONS;

  const piece = pieceAt(position, from);
  if (!piece || piece.side !== position.turn) return NO_ACTIONS;

  const coordinates = coordinatesOf(from);
  if (!coordinates) return NO_ACTIONS;
  const [file, rank] = coordinates;
  const occupied = new Map(position.pieces.map((item) => [item.square, item] as const));
  const moves: Square[] = [];
  const melee: Square[] = [];
  const fire: Square[] = [];

  // Quiet moves: exactly one step orthogonally into an empty square.
  for (const [stepFile, stepRank] of ORTHOGONAL_STEPS) {
    const next = squareAt(file + stepFile, rank + stepRank);
    if (next && !occupied.has(next)) moves.push(next);
  }

  // Melee: one step diagonally onto an enemy.
  for (const [stepFile, stepRank] of DIAGONAL_STEPS) {
    const next = squareAt(file + stepFile, rank + stepRank);
    if (!next) continue;
    const target = occupied.get(next);
    if (target && target.side !== piece.side) melee.push(next);
  }

  // Fire: only while loaded; the first piece in each orthogonal ray blocks
  // anything behind it. A friendly first piece blocks the shot and is not a target.
  if (piece.ammo) {
    for (const [stepFile, stepRank] of ORTHOGONAL_STEPS) {
      for (let distance = 1; distance <= FIRE_RANGE; distance += 1) {
        const next = squareAt(file + stepFile * distance, rank + stepRank * distance);
        if (!next) break;
        const target = occupied.get(next);
        if (!target) continue;
        if (target.side !== piece.side) fire.push(next);
        break;
      }
    }
  }

  return { moves, melee, fire, reload: !piece.ammo };
}

/** Resolve a click/drop target into one concrete action, or null when illegal. */
export function actionForTarget(position: Position, from: Square, to: Square): Action | null {
  const actions = legalActionsFrom(position, from);
  if (!actions.reload && actions.moves.length === 0 && actions.melee.length === 0 && actions.fire.length === 0) {
    return null;
  }
  if (to === from) return actions.reload ? { kind: 'reload', from } : null;
  if (actions.moves.includes(to)) return { kind: 'move', from, to };
  if (actions.fire.includes(to)) return { kind: 'fire', from, to };
  if (actions.melee.includes(to)) return { kind: 'melee', from, to };
  return null;
}

function rollSucceeds(chance: number, rng: RandomSource): boolean {
  if (!(chance > 0)) return false;
  if (chance >= 1) return true;
  return rng() < chance;
}

function finishAction(
  pieces: LineInfantry[],
  actedSide: Side,
  lastMove: readonly [Square, Square],
): Position {
  const whiteAlive = pieces.some((piece) => piece.side === 'w');
  const blackAlive = pieces.some((piece) => piece.side === 'b');
  let winner: Side | null = null;
  if (whiteAlive && !blackAlive) winner = 'w';
  else if (blackAlive && !whiteAlive) winner = 'b';

  return {
    pieces,
    turn: otherSide(actedSide),
    lastMove,
    winner,
  };
}

/**
 * Apply one already-chosen action and resolve any randomness immediately.
 * Returns null when the action is not legal for the current position. The
 * caller supplies `rng` so combat outcomes can be made deterministic in tests.
 */
export function attemptAction(
  position: Position,
  action: Action,
  rng: RandomSource = Math.random,
): ActionResult | null {
  const actions = legalActionsFrom(position, action.from);
  const mover = pieceAt(position, action.from);
  if (!mover || mover.side !== position.turn) return null;

  if (action.kind === 'move') {
    if (!actions.moves.includes(action.to)) return null;
    const pieces = position.pieces.map((piece) =>
      piece.id === mover.id ? { ...piece, square: action.to } : { ...piece },
    );
    return {
      position: finishAction(pieces, mover.side, [action.from, action.to]),
      event: { kind: 'move', pieceId: mover.id, from: action.from, to: action.to },
    };
  }

  if (action.kind === 'reload') {
    if (!actions.reload) return null;
    const pieces = position.pieces.map((piece) =>
      piece.id === mover.id ? { ...piece, ammo: true } : { ...piece },
    );
    return {
      position: finishAction(pieces, mover.side, [action.from, action.from]),
      event: { kind: 'reload', pieceId: mover.id, from: action.from },
    };
  }

  if (action.kind === 'fire') {
    if (!actions.fire.includes(action.to)) return null;
    const target = pieceAt(position, action.to);
    if (!target) return null;
    const fromCoordinates = coordinatesOf(action.from);
    const targetCoordinates = coordinatesOf(action.to);
    if (!fromCoordinates || !targetCoordinates) return null;
    const distance = Math.abs(fromCoordinates[0] - targetCoordinates[0]) + Math.abs(fromCoordinates[1] - targetCoordinates[1]);
    if (distance < 1 || distance > FIRE_RANGE) return null;

    const strength = FIRE_STRENGTHS[distance - 1];
    const killChance = attackKillChance(strength, target.resistance);
    const targetDestroyed = rollSucceeds(killChance, rng);
    const pieces = position.pieces
      .filter((piece) => !(targetDestroyed && piece.id === target.id))
      .map((piece) =>
        piece.id === mover.id ? { ...piece, ammo: false } : { ...piece },
      );

    return {
      position: finishAction(pieces, mover.side, [action.from, action.to]),
      event: {
        kind: 'fire',
        pieceId: mover.id,
        from: action.from,
        to: action.to,
        targetId: target.id,
        targetSide: target.side,
        distance,
        strength,
        killChance,
        targetDestroyed,
      },
    };
  }

  // Melee: A (the target) is resolved first. Only if A survives does B risk
  // the counter-attack; a dead A never gets to strike back.
  if (!actions.melee.includes(action.to)) return null;
  const target = pieceAt(position, action.to);
  if (!target) return null;

  const targetKillChance = attackKillChance(MELEE_STRENGTH, target.resistance);
  const targetDestroyed = rollSucceeds(targetKillChance, rng);
  const counterKillChance = meleeCounterKillChance(target.resistance, mover.resistance);
  const attackerDestroyed = !targetDestroyed && rollSucceeds(counterKillChance, rng);

  let pieces: LineInfantry[];
  if (targetDestroyed) {
    pieces = position.pieces
      .filter((piece) => piece.id !== target.id)
      .map((piece) =>
        piece.id === mover.id ? { ...piece, square: action.to } : { ...piece },
      );
  } else if (attackerDestroyed) {
    pieces = position.pieces
      .filter((piece) => piece.id !== mover.id)
      .map((piece) => ({ ...piece }));
  } else {
    pieces = position.pieces.map((piece) => ({ ...piece }));
  }

  return {
    position: finishAction(pieces, mover.side, [action.from, action.to]),
    event: {
      kind: 'melee',
      pieceId: mover.id,
      from: action.from,
      to: action.to,
      targetId: target.id,
      targetSide: target.side,
      strength: MELEE_STRENGTH,
      targetKillChance,
      counterKillChance,
      targetDestroyed,
      attackerDestroyed,
    },
  };
}
