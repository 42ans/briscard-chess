// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Interaction wiring adapted from 42ans chess's main.ts with permission noted
// in the README. Briscard's 16×16 board, probabilistic combat, ammunition,
// reload gesture and independent musket animation replace the 8×8 Chessground
// integration that this demo started with.

import './board.css';
import './styles.css';

import { deviceAlignedBoardWidth } from './board-geometry';
import { BoardSurface } from './board-surface';
import { BoardView, MOVE_DURATION_MS } from './board-view';
import { ResistanceOverlay } from './resistance-overlay';
import {
  BOARD_SIZE,
  actionForTarget,
  attemptAction,
  coordinatesOf,
  createInitialPosition,
  legalActionsFrom,
  pieceAt,
  squareAt,
  type Action,
  type Position,
  type Side,
  type Square,
} from './rules';

const SIDE_NAMES: Record<Side, string> = { w: '白方', b: '黑方' };
const ACTION_SYNC_MS = 900;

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
let resistanceOverlay: ResistanceOverlay | undefined;
let resistanceDeadline = 0;
let resistanceFrame = 0;

new BoardSurface(boardSurfaceEl);

let position: Position = createInitialPosition();
let selected: Square | null = null;
let busy = false;
let keyboardCursor: Square | null = null;

function isInteractive(): boolean {
  return !busy && position.winner === null;
}

function actionsForSelection() {
  if (!isInteractive() || !selected) return null;
  return legalActionsFrom(position, selected);
}

function runResistanceFrame(now: number): void {
  resistanceFrame = 0;
  resistanceOverlay?.sync();
  if (now < resistanceDeadline) {
    resistanceFrame = requestAnimationFrame(runResistanceFrame);
  }
}

function keepResistanceInSync(duration = MOVE_DURATION_MS + 180): void {
  resistanceDeadline = Math.max(resistanceDeadline, performance.now() + duration);
  if (!resistanceFrame) resistanceFrame = requestAnimationFrame(runResistanceFrame);
}

function updateBoardLabel(): void {
  const rules =
    '拖动空白处或滑动可以平移棋盘视角。可点击或拖动己方线列步兵：向上、下、左、右移动一格，或向左上、右上、左下、右下相邻的敌子发起近战。有弹药时可向上下左右五格内路径上的首个敌子开火；没有弹药时，先选中棋子，再点击棋子本身装弹。键盘可用方向键移动焦点，回车或空格执行选择、移动、攻击或装弹，Esc取消选择。';
  const pieces = position.pieces
    .map(
      (piece) =>
        `${SIDE_NAMES[piece.side]}线列步兵位于 ${piece.square}，抗性 ${piece.resistance}，${piece.ammo ? '已装弹' : '未装弹'}`,
    )
    .join('；');
  const status = position.winner
    ? `${SIDE_NAMES[position.winner]}歼灭对方最后一名线列步兵，对局结束。`
    : `轮到${SIDE_NAMES[position.turn]}。`;
  boardEl.setAttribute(
    'aria-label',
    `${BOARD_SIZE}乘${BOARD_SIZE}棋盘。${pieces}。${status}${position.winner ? '' : rules}`,
  );
}

const boardView = new BoardView(boardEl, {
  canDrag: (square) => isInteractive() && pieceAt(position, square)?.side === position.turn,
  onDragStart: (square) => {
    if (!isInteractive()) return;
    selected = square;
    refreshInteractiveState();
    keepResistanceInSync(500);
  },
  onSquareClick: (square) => handleSquareClick(square),
  onDrop: (from, to) => {
    const action = actionForTarget(position, from, to);
    if (action) void performAction(action);
    else refreshInteractiveState();
  },
  onFrame: () => resistanceOverlay?.sync(),
});

resistanceOverlay = new ResistanceOverlay(boardEl, resistanceLayerEl);

function refreshInteractiveState(): void {
  boardView.setState({
    selected,
    actions: actionsForSelection(),
    lastMove: position.lastMove,
    interactive: isInteractive(),
    turn: position.turn,
  });
  updateBoardLabel();
}

function preferredKeyboardSquare(): Square {
  return (
    keyboardCursor ??
    selected ??
    position.pieces.find((piece) => piece.side === position.turn)?.square ??
    position.pieces[0]?.square ??
    'a1'
  );
}

function showKeyboardCursor(square: Square): void {
  keyboardCursor = square;
  boardView.setKeyboardCursor(square);
  boardView.revealSquare(square);
}

const boardFrameEl = boardEl.closest<HTMLElement>('.board-frame');
boardEl.addEventListener('focus', () => {
  boardFrameEl?.classList.add('is-keyboard-focused');
  showKeyboardCursor(preferredKeyboardSquare());
});
boardEl.addEventListener('blur', () => {
  boardFrameEl?.classList.remove('is-keyboard-focused');
  boardView.setKeyboardCursor(null);
  keyboardCursor = null;
});
boardEl.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape') {
    selected = null;
    refreshInteractiveState();
    return;
  }

  const steps: Record<string, readonly [number, number]> = {
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  const step = steps[event.key];
  if (step) {
    event.preventDefault();
    const current = keyboardCursor ?? preferredKeyboardSquare();
    const coordinates = coordinatesOf(current) ?? [0, 0];
    const next = squareAt(
      Math.min(BOARD_SIZE - 1, Math.max(0, coordinates[0] + step[0])),
      Math.min(BOARD_SIZE - 1, Math.max(0, coordinates[1] + step[1])),
    );
    if (next) showKeyboardCursor(next);
    return;
  }

  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    const square = keyboardCursor ?? preferredKeyboardSquare();
    showKeyboardCursor(square);
    handleSquareClick(square);
  }
});

function handleSquareClick(square: Square): void {
  if (!isInteractive()) return;
  const clickedPiece = pieceAt(position, square);

  if (selected === null) {
    if (clickedPiece && clickedPiece.side === position.turn) {
      selected = square;
      refreshInteractiveState();
    }
    return;
  }

  if (square === selected) {
    const action = actionForTarget(position, selected, square);
    if (action?.kind === 'reload') {
      void performAction(action);
      return;
    }
    selected = null;
    refreshInteractiveState();
    return;
  }

  const action = actionForTarget(position, selected, square);
  if (action) {
    void performAction(action);
    return;
  }
  if (clickedPiece && clickedPiece.side === position.turn) {
    selected = square;
    refreshInteractiveState();
    return;
  }
  selected = null;
  refreshInteractiveState();
}

async function performAction(action: Action): Promise<void> {
  if (busy) return;
  const result = attemptAction(position, action);
  if (!result) {
    selected = null;
    refreshInteractiveState();
    return;
  }

  const animated = motionEnabled;
  busy = true;
  selected = null;
  boardView.setState({
    selected: null,
    actions: null,
    lastMove: position.lastMove,
    interactive: false,
    turn: position.turn,
  });
  boardEl.setAttribute('aria-busy', 'true');
  updateBoardLabel();
  keepResistanceInSync(ACTION_SYNC_MS);

  try {
    const event = result.event;
    if (event.kind === 'move') {
      await boardView.playMove(event.pieceId, event.from, event.to, animated);
    } else if (event.kind === 'reload') {
      await boardView.playReload(event.pieceId, animated);
    } else if (event.kind === 'fire') {
      await boardView.playFire(event, animated);
    } else {
      await boardView.playMelee(event, animated);
    }
  } finally {
    position = result.position;
    busy = false;
    boardEl.removeAttribute('aria-busy');
    boardView.renderPosition(position);
    refreshInteractiveState();
    if (document.activeElement === boardEl) {
      const nextPiece =
        position.pieces.find((piece) => piece.side === position.turn) ?? position.pieces[0];
      if (nextPiece) showKeyboardCursor(nextPiece.square);
    }
    resistanceOverlay?.sync();
    keepResistanceInSync(250);
  }
}

/**
 * A resize or DPR change moves every cell under a stationary pointer. Snap
 * the frame to whole-square device pixels once and give every visual layer
 * that same box.
 */
function fitBoardToSquareGrid(): void {
  const column = boardEl.closest<HTMLElement>('.board-column');
  const frame = boardEl.closest<HTMLElement>('.board-frame');
  if (!column || !frame) return;
  const size = deviceAlignedBoardWidth(column.getBoundingClientRect().width, window.devicePixelRatio || 1);
  if (!(size > 0)) return;
  frame.style.width = `${size}px`;
  frame.style.height = `${size}px`;
  boardView.setViewportSize(size, size);
  boardView.setState({
    selected,
    actions: actionsForSelection(),
    lastMove: position.lastMove,
    interactive: isInteractive(),
    turn: position.turn,
  });
  resistanceOverlay?.sync();
  keepResistanceInSync(250);
}

boardEl.setAttribute('role', 'group');
boardView.renderPosition(position);
refreshInteractiveState();
fitBoardToSquareGrid();
resistanceOverlay.sync();

const boardColumnEl = boardEl.closest<HTMLElement>('.board-column');
if (boardColumnEl) new ResizeObserver(fitBoardToSquareGrid).observe(boardColumnEl);
window.addEventListener('resize', fitBoardToSquareGrid, { passive: true });

reducedMotionQuery.addEventListener('change', (event) => {
  motionEnabled = !event.matches;
});
