// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Interaction wiring adapted from 42ans chess's src/main.ts, used with the
// permission recorded in the project README. Only the parts needed by this
// two-infantry demo remain: Chessground selection/drag/animation, the aligned
// textured canvas, pointer hover and reduced-motion handling.

import '@lichess-org/chessground/assets/chessground.base.css';
import './board.css';
import './styles.css';

import { Chessground } from '@lichess-org/chessground';
import type { Api } from '@lichess-org/chessground/api';
import type { Key } from '@lichess-org/chessground/types';
import { deviceAlignedBoardWidth, squareAtClientPoint } from './board-geometry';
import { BoardSurface } from './board-surface';
import { ResistanceOverlay } from './resistance-overlay';
import {
  applyMove,
  createInitialPosition,
  legalDestinations,
  pieceAt,
  toFen,
  type Position,
  type Side,
} from './rules';

const MOVE_DURATION_MS = 250;
const SIDE_NAMES: Record<Side, string> = { w: '白方', b: '黑方' };

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing page element: #${id}`);
  return element as T;
}

function requireSvgElement(id: string): SVGSVGElement {
  const element = document.getElementById(id);
  if (!(element instanceof SVGSVGElement)) throw new Error(`Missing SVG element: #${id}`);
  return element;
}

const boardEl = requireElement<HTMLDivElement>('board');
const boardSurfaceEl = requireElement<HTMLCanvasElement>('board-surface');
const resistanceLayerEl = requireSvgElement('resistance-layer');
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let motionEnabled = !reducedMotionQuery.matches;
let resistanceOverlay: ResistanceOverlay;
let resistanceDeadline = 0;
let resistanceFrame = 0;

new BoardSurface(boardSurfaceEl);

let position: Position = createInitialPosition();

function cgColor(side: Side): 'white' | 'black' {
  return side === 'w' ? 'white' : 'black';
}

/**
 * Translate the Briscard position into Chessground's public configuration.
 * The engine decides every destination; Chessground only renders and reports
 * user intent for those destinations.
 */
function boardConfig(immediate = false) {
  const interactive = position.winner === null;
  const lastMove: Key[] = position.lastMove ? [position.lastMove[0], position.lastMove[1]] : [];

  return {
    fen: toFen(position),
    orientation: 'white' as const,
    turnColor: cgColor(position.turn),
    lastMove,
    highlight: { lastMove: true, check: false },
    animation: { enabled: !immediate && motionEnabled, duration: MOVE_DURATION_MS },
    movable: {
      free: false,
      color: interactive ? cgColor(position.turn) : undefined,
      dests: interactive ? legalDestinations(position) : new Map<Key, Key[]>(),
      showDests: true,
    },
    drawable: { autoShapes: [] },
  };
}

type ChessgroundPiece = HTMLElement & { cgKey?: Key };

function pieceSide(pieceEl: HTMLElement): Side | undefined {
  if (pieceEl.classList.contains('white')) return 'w';
  if (pieceEl.classList.contains('black')) return 'b';
  return undefined;
}

/**
 * Attach the view-only piece decorations to Chessground's animated nodes.
 *
 * - Chessground only knows standard roles, so each infantry is exposed as a
 *   pawn. `is-line-infantry` makes CSS paint the licensed wI/bI SVG instead.
 * - The resistance is written to `data-resistance`; ResistanceOverlay mirrors
 *   every live piece's glyphs into a moving mask above the inverse-checkerboard
 *   layer, so click moves, dragging, the drag ghost and capture fades all show
 *   the same number as the real Chessground piece.
 *
 * A captured real node keeps its last data value until Chessground removes it.
 * The ghost is a separate node whose classes Chessground resets at drag start;
 * our mousedown/touchstart listeners run just after Chessground's own drag
 * handler so the ghost receives the same class and data for that drag.
 */
function syncPiecePresentation(): void {
  for (const pieceEl of boardEl.querySelectorAll<ChessgroundPiece>('piece')) {
    const side = pieceSide(pieceEl);
    if (!side) continue;

    const isGhost = pieceEl.classList.contains('ghost');
    const piece = isGhost
      ? position.pieces.find((item) => item.side === side)
      : pieceEl.cgKey
        ? pieceAt(position, pieceEl.cgKey)
        : undefined;
    if (!piece || piece.side !== side) continue;

    if (pieceEl.classList.contains('pawn')) pieceEl.classList.add('is-line-infantry');
    pieceEl.dataset.resistance = String(piece.resistance);
  }
  resistanceOverlay.sync();
}

function runResistanceFrame(now: number): void {
  resistanceFrame = 0;
  resistanceOverlay.sync();
  if (now < resistanceDeadline) {
    resistanceFrame = requestAnimationFrame(runResistanceFrame);
  }
}

function keepResistanceInSync(duration = MOVE_DURATION_MS + 180): void {
  resistanceDeadline = Math.max(resistanceDeadline, performance.now() + duration);
  if (!resistanceFrame) resistanceFrame = requestAnimationFrame(runResistanceFrame);
}

function updateBoardLabel(): void {
  const rules = '可点击或拖动己方线列步兵：沿横线或竖线移动到空格，或吃掉相邻八格内的敌子。';
  const pieces = position.pieces
    .map((piece) => `${SIDE_NAMES[piece.side]}线列步兵位于 ${piece.square}，抗性 ${piece.resistance}`)
    .join('；');
  const status = position.winner
    ? `${SIDE_NAMES[position.winner]}吃掉对方最后一枚线列步兵，对局结束。`
    : `轮到${SIDE_NAMES[position.turn]}。`;
  boardEl.setAttribute('aria-label', `棋盘。${pieces}。${status}${position.winner ? '' : rules}`);
}

/**
 * A resize or DPR change moves every cell under a stationary pointer.
 * Snap the frame to whole-square device pixels once and give every visual
 * layer that same box.
 */
function fitBoardToSquareGrid(): void {
  const column = boardEl.closest<HTMLElement>('.board-column');
  const frame = boardEl.parentElement;
  if (!column || !frame) return;
  clearPointerHover();
  const size = deviceAlignedBoardWidth(column.getBoundingClientRect().width, window.devicePixelRatio || 1);
  if (!(size > 0)) return;
  frame.style.width = `${size}px`;
  frame.style.height = `${size}px`;
  if (resistanceOverlay) {
    resistanceOverlay.sync();
    // Chessground redraws piece transforms from its own ResizeObserver after
    // this frame-size change, so keep mirroring for a moment after the last fit.
    keepResistanceInSync(250);
  }
}

fitBoardToSquareGrid();
const boardColumnEl = boardEl.closest<HTMLElement>('.board-column');
if (boardColumnEl) new ResizeObserver(fitBoardToSquareGrid).observe(boardColumnEl);
window.addEventListener('resize', fitBoardToSquareGrid, { passive: true });

const initialConfig = boardConfig(true);
const ground: Api = Chessground(boardEl, {
  ...initialConfig,
  coordinates: true,
  coordinatesOnSquares: false,
  draggable: { enabled: true, showGhost: true },
  selectable: { enabled: true },
  drawable: {
    // User-drawn arrows are off; this demo adds no board annotations.
    enabled: false,
    autoShapes: [],
  },
  disableContextMenu: true,
  movable: {
    ...initialConfig.movable,
    events: { after: onUserMove },
  },
});

resistanceOverlay = new ResistanceOverlay(boardEl, resistanceLayerEl);

// The initial render is intentionally snapped (no setup animation), but the
// animation state must be re-enabled before the first user move. Otherwise
// Chessground keeps the initial `enabled: false` for White's first move and
// only starts sliding on later turns.
ground.set({ animation: { enabled: motionEnabled, duration: MOVE_DURATION_MS } });

boardEl.setAttribute('role', 'group');
syncPiecePresentation();
updateBoardLabel();

type KeyedSquare = HTMLElement & { cgKey?: Key };

function clearPointerHover(): void {
  for (const square of boardEl.querySelectorAll<HTMLElement>('square.hover')) {
    square.classList.remove('hover');
  }
}

/**
 * Drive the green destination tint from real pointer coordinates and
 * Chessground's own hit test, matching the lookup used to accept a move.
 */
function updatePointerHover(event: PointerEvent): void {
  const state = ground.state;
  const boardNode = state.dom.elements.board;
  let next: HTMLElement | undefined;

  if (event.pointerType !== 'touch' && state.selected) {
    const key = squareAtClientPoint(boardNode.getBoundingClientRect(), state.orientation, event.clientX, event.clientY);
    if (key && state.movable.dests?.get(state.selected)?.includes(key)) {
      for (const square of boardNode.querySelectorAll<KeyedSquare>('square.move-dest')) {
        if (square.cgKey === key && square.style.display !== 'none') {
          next = square;
          break;
        }
      }
    }
  }

  for (const square of boardNode.querySelectorAll<HTMLElement>('square.hover')) {
    if (square !== next) square.classList.remove('hover');
  }
  next?.classList.add('hover');
}

boardEl.addEventListener('pointermove', updatePointerHover);
boardEl.addEventListener('pointerleave', clearPointerHover);
boardEl.addEventListener('pointercancel', clearPointerHover);
// Registered after Chessground's own start handler: the ghost now carries the
// new color/role classes and can receive its line-infantry marker and number.
// Starting the mask loop here also puts its first animation frame after
// Chessground's own drag or move frame, keeping glyphs locked to the piece.
function onPiecePointerStart(): void {
  syncPiecePresentation();
  keepResistanceInSync();
}
boardEl.addEventListener('mousedown', onPiecePointerStart);
boardEl.addEventListener('touchstart', onPiecePointerStart, { passive: true });
document.addEventListener('pointermove', (event) => {
  if (event.buttons) keepResistanceInSync();
}, { passive: true });
document.addEventListener('pointerup', () => keepResistanceInSync(), { passive: true });
document.addEventListener('pointercancel', () => keepResistanceInSync(), { passive: true });
window.addEventListener('blur', clearPointerHover);
window.addEventListener('scroll', clearPointerHover, { capture: true, passive: true });

function syncGround(immediate = false): void {
  ground.cancelMove();
  ground.set(boardConfig(immediate));
  ground.selectSquare(null);
  if (immediate) {
    ground.set({ animation: { enabled: motionEnabled, duration: MOVE_DURATION_MS } });
  }
  ground.redrawAll();
  syncPiecePresentation();
  keepResistanceInSync();
  updateBoardLabel();
}

function onUserMove(orig: Key, dest: Key): void {
  const next = applyMove(position, orig, dest);
  if (!next) {
    // An intent outside the engine's destination set is rejected outright.
    syncGround(true);
    return;
  }
  position = next;
  syncGround(false);
}

reducedMotionQuery.addEventListener('change', (event) => {
  motionEnabled = !event.matches;
  ground.set({ animation: { enabled: motionEnabled, duration: MOVE_DURATION_MS } });
});
