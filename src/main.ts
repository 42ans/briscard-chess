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
import {
  applyMove,
  createInitialPosition,
  legalDestinations,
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

const boardEl = requireElement<HTMLDivElement>('board');
const boardSurfaceEl = requireElement<HTMLCanvasElement>('board-surface');
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let motionEnabled = !reducedMotionQuery.matches;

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

/**
 * Mark every pawn node as line infantry. Chessground only knows standard
 * roles, so the rules expose each infantry as a pawn and CSS paints the
 * licensed wI/bI SVG on the real animated node. Marking pawn nodes (rather
 * than only currently occupied squares) also covers the captured piece while
 * Chessground fades it out.
 */
function markLineInfantryPieces(): void {
  for (const pieceEl of boardEl.querySelectorAll<HTMLElement>('piece.pawn')) {
    pieceEl.classList.add('is-line-infantry');
  }
}

function updateBoardLabel(): void {
  const rules = '可点击或拖动己方线列步兵：沿横线或竖线移动到空格，或吃掉相邻八格内的敌子。';
  const status = position.winner
    ? `${SIDE_NAMES[position.winner]}吃掉对方最后一枚线列步兵，对局结束。`
    : `轮到${SIDE_NAMES[position.turn]}。`;
  boardEl.setAttribute('aria-label', `棋盘。${status}${position.winner ? '' : rules}`);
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

boardEl.setAttribute('role', 'group');
markLineInfantryPieces();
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
  markLineInfantryPieces();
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
