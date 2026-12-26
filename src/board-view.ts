// SPDX-License-Identifier: AGPL-3.0-or-later
//
// A dependency-free 8×8 board view. Its click/drag feel, square highlights and
// 250 ms travel follow 42ans chess's Chessground skin, while the reload gesture,
// probabilistic combat presentation and musket choreography are Briscard's.

import { squareAtClientPoint } from './board-geometry';
import {
  FIRE_TIMING,
  LOADED_POSE,
  UNLOADED_POSE,
  fireDirectionFromDelta,
  fireTimeline,
  musketBoxLayout,
  musketTransform,
  reloadTimeline,
} from './musket-animation';
import {
  BOARD_SIZE,
  FILES,
  coordinatesOf,
  type FireEvent,
  type LegalActions,
  type LineInfantry,
  type MeleeEvent,
  type Position,
  type Side,
  type Square,
} from './rules';

export const MOVE_DURATION_MS = 250;
const DRAG_THRESHOLD_PX = 5;
const GUN_BOX = musketBoxLayout();

export interface BoardViewState {
  readonly selected: Square | null;
  readonly actions: LegalActions | null;
  readonly lastMove: readonly [Square, Square] | null;
  readonly interactive: boolean;
  readonly turn: Side;
}

export interface BoardViewCallbacks {
  /** True only for the side-to-move's infantry while input is not locked. */
  readonly canDrag: (square: Square) => boolean;
  /** The user has moved a pickable piece past the drag threshold. */
  readonly onDragStart: (square: Square) => void;
  /** A press and release without a drag. */
  readonly onSquareClick: (square: Square) => void;
  /** A drag was released on one of the currently highlighted destinations. */
  readonly onDrop: (from: Square, to: Square) => void;
  /** Any live transform/opacity change the resistance mask must mirror now. */
  readonly onFrame: () => void;
}

interface PointerSession {
  readonly pointerId: number;
  readonly square: Square;
  readonly startX: number;
  readonly startY: number;
  readonly dragCandidate: boolean;
  readonly pieceEl: HTMLElement | null;
  dragging: boolean;
  ghost: HTMLElement | null;
  grabOffsetX: number;
  grabOffsetY: number;
}

function pieceTransformAt(square: Square): string {
  const coordinates = coordinatesOf(square);
  if (!coordinates) return 'translate(0%, 0%)';
  const [file, rank] = coordinates;
  const column = file * 100;
  const row = (BOARD_SIZE - 1 - rank) * 100;
  return `translate(${column}%, ${row}%)`;
}

function toWebKeyframes(keyframes: readonly { transform: string; offset: number; easing?: string }[]): Keyframe[] {
  return keyframes.map((frame) => ({ ...frame }));
}

export class BoardView {
  private readonly squaresLayer: HTMLDivElement;
  private readonly piecesLayer: HTMLDivElement;
  private readonly squareEls = new Map<Square, HTMLElement>();
  private readonly callbacks: BoardViewCallbacks;
  private readonly viewportEl: HTMLElement | null;
  private selected: Square | null = null;
  private actions: LegalActions | null = null;
  private interactive = false;
  private hovered: Square | null = null;
  private session: PointerSession | null = null;

  constructor(
    private readonly boardEl: HTMLElement,
    callbacks: BoardViewCallbacks,
  ) {
    this.callbacks = callbacks;
    this.viewportEl = boardEl.closest<HTMLElement>('.board-frame');

    this.squaresLayer = document.createElement('div');
    this.squaresLayer.className = 'board-squares';
    this.squaresLayer.setAttribute('aria-hidden', 'true');
    this.piecesLayer = document.createElement('div');
    this.piecesLayer.className = 'board-pieces';
    this.piecesLayer.setAttribute('aria-hidden', 'true');

    for (let row = 0; row < BOARD_SIZE; row += 1) {
      const rank = BOARD_SIZE - 1 - row;
      for (let file = 0; file < BOARD_SIZE; file += 1) {
        const square = `${FILES[file]}${rank + 1}`;
        const squareEl = document.createElement('div');
        squareEl.className = 'square';
        squareEl.dataset.square = square;
        this.squaresLayer.appendChild(squareEl);
        this.squareEls.set(square, squareEl);
      }
    }

    this.boardEl.replaceChildren(this.squaresLayer, this.piecesLayer);
    this.buildCoordinates();

    this.boardEl.addEventListener('pointerdown', this.onPointerDown);
    this.boardEl.addEventListener('pointermove', this.onPointerMove);
    this.boardEl.addEventListener('pointerup', this.onPointerUp);
    this.boardEl.addEventListener('pointercancel', this.onPointerCancel);
    this.boardEl.addEventListener('pointerleave', this.onPointerLeave);
    this.boardEl.addEventListener('contextmenu', (event) => event.preventDefault());
    if (this.viewportEl) {
      this.setViewportSize(this.viewportEl.clientWidth);
    }
  }

  /**
   * Ranks sit in the upper-right corner of each row's h-file square; files sit
   * along the bottom edge. Colours are the original 8×8 scheme: h8 and a1 are
   * dark squares, so rank 8 and file a get the light-on-dark tone, and the
   * tones alternate exactly as in the original demo.
   */
  private buildCoordinates(): void {
    const ranks = document.createElement('div');
    ranks.className = 'coords ranks';
    ranks.setAttribute('aria-hidden', 'true');
    const files = document.createElement('div');
    files.className = 'coords files';
    files.setAttribute('aria-hidden', 'true');

    for (let row = 0; row < BOARD_SIZE; row += 1) {
      const coord = document.createElement('span');
      coord.className = 'coord';
      coord.textContent = String(BOARD_SIZE - row);
      coord.classList.add(row % 2 === 0 ? 'coord-dark' : 'coord-light');
      ranks.appendChild(coord);
    }

    for (let file = 0; file < BOARD_SIZE; file += 1) {
      const coord = document.createElement('span');
      coord.className = 'coord';
      coord.textContent = FILES[file];
      coord.classList.add(file % 2 === 0 ? 'coord-dark' : 'coord-light');
      files.appendChild(coord);
    }

    this.boardEl.append(ranks, files);
  }

  private createPieceElement(piece: LineInfantry, ghost = false): HTMLElement {
    const el = document.createElement('div');
    el.className = `piece is-line-infantry ${piece.side === 'w' ? 'white' : 'black'}${ghost ? ' drag-ghost' : ''}`;
    el.dataset.pieceId = ghost ? `${piece.id}-drag` : piece.id;
    el.dataset.side = piece.side;
    el.dataset.square = piece.square;
    el.dataset.resistance = String(piece.resistance);
    el.dataset.ammo = String(piece.ammo);

    const musket = document.createElement('div');
    musket.className = 'musket';
    musket.style.left = GUN_BOX.left;
    musket.style.top = GUN_BOX.top;
    musket.style.width = GUN_BOX.width;
    musket.style.height = GUN_BOX.height;
    musket.style.transformOrigin = `${GUN_BOX.originX} ${GUN_BOX.originY}`;
    musket.style.transform = musketTransform(piece.ammo ? LOADED_POSE : UNLOADED_POSE);
    el.appendChild(musket);

    el.style.transform = pieceTransformAt(piece.square);
    return el;
  }

  /** Rebuild the live piece nodes from an immutable engine position. */
  renderPosition(position: Position): void {
    this.finishDragVisual(false);
    this.piecesLayer.replaceChildren();
    for (const piece of position.pieces) {
      this.piecesLayer.appendChild(this.createPieceElement(piece));
    }

    for (const [square, element] of this.squareEls) {
      const ownPiece = position.pieces.some(
        (piece) => piece.square === square && piece.side === position.turn && piece.side !== position.winner,
      );
      element.classList.toggle('own-piece', ownPiece && position.winner === null);
    }
    this.boardEl.dataset.turn = position.turn;
  }

  /** Update selection, last-action and destination hints without touching pieces. */
  setState(state: BoardViewState): void {
    this.selected = state.selected;
    this.actions = state.actions;
    this.interactive = state.interactive;
    this.boardEl.dataset.interactive = String(state.interactive);
    this.boardEl.dataset.turn = state.turn;

    for (const element of this.squareEls.values()) {
      element.classList.remove('selected', 'last-move', 'move-dest', 'attack-dest', 'hover');
    }
    this.hovered = null;

    if (state.lastMove) {
      this.squareEls.get(state.lastMove[0])?.classList.add('last-move');
      this.squareEls.get(state.lastMove[1])?.classList.add('last-move');
    }
    if (state.selected) {
      this.squareEls.get(state.selected)?.classList.add('selected');
    }
    if (state.interactive && state.actions) {
      for (const destination of state.actions.moves) {
        this.squareEls.get(destination)?.classList.add('move-dest');
      }
      for (const destination of [...state.actions.melee, ...state.actions.fire]) {
        this.squareEls.get(destination)?.classList.add('attack-dest');
      }
    }
  }

  /** Bind label sizing to the device-aligned 8-square frame width. */
  setViewportSize(width: number): void {
    if (!(width > 0)) return;
    this.viewportEl?.style.setProperty('--square-size', `${width / BOARD_SIZE}px`);
  }

  /** Show the keyboard focus cursor on one square, or hide it with null. */
  setKeyboardCursor(square: Square | null): void {
    for (const [candidate, element] of this.squareEls) {
      element.classList.toggle('keyboard-cursor', candidate === square);
    }
  }

  private squareAtClient(clientX: number, clientY: number): Square | undefined {
    return squareAtClientPoint(this.boardEl.getBoundingClientRect(), 'white', clientX, clientY);
  }

  private pieceElementAt(square: Square): HTMLElement | null {
    for (const element of this.piecesLayer.querySelectorAll<HTMLElement>('.piece:not(.drag-ghost)')) {
      if (element.dataset.square === square) return element;
    }
    return null;
  }

  private pieceElement(id: string): HTMLElement | null {
    for (const element of this.piecesLayer.querySelectorAll<HTMLElement>('.piece:not(.drag-ghost)')) {
      if (element.dataset.pieceId === id) return element;
    }
    return null;
  }

  private isDestination(square: Square): boolean {
    const actions = this.actions;
    if (!actions) return false;
    return (
      actions.moves.includes(square) ||
      actions.melee.includes(square) ||
      actions.fire.includes(square)
    );
  }

  private setHover(square: Square | null): void {
    if (this.hovered === square) return;
    if (this.hovered) this.squareEls.get(this.hovered)?.classList.remove('hover');
    this.hovered = square;
    if (square) this.squareEls.get(square)?.classList.add('hover');
  }

  private updateHover(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    if (!this.interactive || !this.selected) {
      this.setHover(null);
      return;
    }
    const square = this.squareAtClient(event.clientX, event.clientY);
    this.setHover(square && square !== this.selected && this.isDestination(square) ? square : null);
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (this.session) return;
    const square = this.squareAtClient(event.clientX, event.clientY);
    if (!square) return;

    const pieceEl = this.pieceElementAt(square);
    const dragCandidate = Boolean(pieceEl && this.interactive && this.callbacks.canDrag(square));
    this.session = {
      pointerId: event.pointerId,
      square,
      startX: event.clientX,
      startY: event.clientY,
      dragCandidate,
      pieceEl,
      dragging: false,
      ghost: null,
      grabOffsetX: 0,
      grabOffsetY: 0,
    };
    try {
      this.boardEl.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is a convenience; normal bubbled events still work.
    }
    event.preventDefault();
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const session = this.session;
    if (!session || session.pointerId !== event.pointerId) {
      this.updateHover(event);
      return;
    }
    if (session.dragging) {
      this.updateDragGhost(session, event);
      return;
    }
    const distance = Math.hypot(event.clientX - session.startX, event.clientY - session.startY);
    if (distance < DRAG_THRESHOLD_PX) return;
    if (session.dragCandidate && session.pieceEl) {
      this.startDrag(session, event);
    }
  };

  private startDrag(session: PointerSession, event: PointerEvent): void {
    const pieceEl = session.pieceEl;
    if (!pieceEl) return;
    const from = session.square;
    this.callbacks.onDragStart(from);
    const ghost = pieceEl.cloneNode(true) as HTMLElement;
    ghost.classList.add('drag-ghost');
    ghost.dataset.pieceId = `${pieceEl.dataset.pieceId ?? 'piece'}-drag`;
    ghost.removeAttribute('data-square');
    this.piecesLayer.appendChild(ghost);
    pieceEl.classList.add('drag-origin');
    const layerRect = this.piecesLayer.getBoundingClientRect();
    const coordinates = coordinatesOf(from);
    const squareSize = layerRect.width / BOARD_SIZE;
    const originLeft = layerRect.left + (coordinates?.[0] ?? 0) * squareSize;
    const originTop = layerRect.top + (BOARD_SIZE - 1 - (coordinates?.[1] ?? 0)) * squareSize;
    session.dragging = true;
    session.ghost = ghost;
    session.grabOffsetX = session.startX - originLeft;
    session.grabOffsetY = session.startY - originTop;
    this.boardEl.classList.add('is-dragging');
    this.updateDragGhost(session, event);
  }

  private updateDragGhost(session: PointerSession, event: PointerEvent): void {
    const ghost = session.ghost;
    if (!ghost) return;
    const layerRect = this.piecesLayer.getBoundingClientRect();
    const left = event.clientX - layerRect.left - session.grabOffsetX;
    const top = event.clientY - layerRect.top - session.grabOffsetY;
    ghost.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0)`;
    if (this.interactive && this.selected) {
      const square = this.squareAtClient(event.clientX, event.clientY);
      this.setHover(square && square !== session.square && this.isDestination(square) ? square : null);
    }
    this.callbacks.onFrame();
  }

  private finishDragVisual(notify = true): void {
    if (this.session?.ghost) this.session.ghost.remove();
    this.session?.pieceEl?.classList.remove('drag-origin');
    this.session = null;
    this.boardEl.classList.remove('is-dragging');
    this.setHover(null);
    if (notify) this.callbacks.onFrame();
  }

  private readonly onPointerUp = (event: PointerEvent): void => {
    const session = this.session;
    if (!session || session.pointerId !== event.pointerId) return;
    if (this.boardEl.hasPointerCapture(event.pointerId)) {
      this.boardEl.releasePointerCapture(event.pointerId);
    }

    if (session.dragging) {
      const drop = this.squareAtClient(event.clientX, event.clientY);
      const accepted = Boolean(
        drop && drop !== session.square && this.interactive && this.isDestination(drop),
      );
      this.finishDragVisual();
      if (accepted && drop) this.callbacks.onDrop(session.square, drop);
      return;
    }

    this.session = null;
    const square = this.squareAtClient(event.clientX, event.clientY) ?? session.square;
    if (square) this.callbacks.onSquareClick(square);
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    const session = this.session;
    if (!session || session.pointerId !== event.pointerId) return;
    this.finishDragVisual();
  };

  private readonly onPointerLeave = (event: PointerEvent): void => {
    if (!this.session && event.pointerType !== 'touch') this.setHover(null);
  };

  /** A quiet one-square step slides over the same 250 ms used by 42ans chess. */
  async playMove(pieceId: string, from: Square, to: Square, animated: boolean): Promise<void> {
    if (!animated) return;
    const element = this.pieceElement(pieceId);
    if (!element) return;
    const animation = element.animate(
      [{ transform: pieceTransformAt(from) }, { transform: pieceTransformAt(to) }],
      { duration: MOVE_DURATION_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' },
    );
    await animation.finished.catch(() => undefined);
  }

  /** Loaded: upright on the midline, compress downward, rebound, tilt diagonally. */
  async playReload(pieceId: string, animated: boolean): Promise<void> {
    if (!animated) return;
    const musket = this.pieceElement(pieceId)?.querySelector<HTMLElement>('.musket');
    if (!musket) return;
    const timeline = reloadTimeline();
    const animation = musket.animate(toWebKeyframes(timeline.keyframes), {
      duration: timeline.duration,
      fill: 'forwards',
    });
    await animation.finished.catch(() => undefined);
  }

  /** Fire: swing to aim, hold, quick recoil/rebound, hold, then return unloaded. */
  async playFire(event: FireEvent, animated: boolean): Promise<void> {
    if (!animated) return;
    const attacker = this.pieceElement(event.pieceId);
    const musket = attacker?.querySelector<HTMLElement>('.musket');
    if (!attacker || !musket) return;

    const from = coordinatesOf(event.from);
    const to = coordinatesOf(event.to);
    const direction =
      from && to ? fireDirectionFromDelta(to[0] - from[0], to[1] - from[1]) ?? 'up' : 'up';
    const timeline = fireTimeline(direction);
    const animations: Promise<unknown>[] = [];
    const shot = musket.animate(toWebKeyframes(timeline.keyframes), {
      duration: timeline.duration,
      fill: 'forwards',
    });
    animations.push(shot.finished.catch(() => undefined));

    if (event.targetDestroyed) {
      const target = this.pieceElement(event.targetId);
      if (target) {
        const fade = target.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          { duration: 190, delay: FIRE_TIMING.recoilStart, easing: 'ease-out', fill: 'forwards' },
        );
        animations.push(fade.finished.catch(() => undefined));
      }
    }
    await Promise.all(animations);
  }

  /**
   * Melee: A fades while B advances if A falls; if A survives, B may fall on
   * the counter-attack, or both exchange a short unsuccessful lunge.
   */
  async playMelee(event: MeleeEvent, animated: boolean): Promise<void> {
    if (!animated) return;
    const attacker = this.pieceElement(event.pieceId);
    const target = this.pieceElement(event.targetId);
    if (!attacker) return;

    const animations: Promise<unknown>[] = [];
    if (event.targetDestroyed) {
      if (target) {
        animations.push(
          target
            .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' })
            .finished.catch(() => undefined),
        );
      }
      animations.push(this.playMove(event.pieceId, event.from, event.to, true));
    } else if (event.attackerDestroyed) {
      const from = coordinatesOf(event.from);
      const to = coordinatesOf(event.to);
      if (from && to) {
        const fromCol = from[0];
        const fromRow = BOARD_SIZE - 1 - from[1];
        const toCol = to[0];
        const toRow = BOARD_SIZE - 1 - to[1];
        const lunge = `translate(${(fromCol + (toCol - fromCol) * 0.34) * 100}%, ${(fromRow + (toRow - fromRow) * 0.34) * 100}%)`;
        const base = pieceTransformAt(event.from);
        animations.push(
          attacker
            .animate(
              [
                { transform: base, opacity: 1, offset: 0 },
                { transform: lunge, opacity: 1, offset: 0.42 },
                { transform: base, opacity: 0, offset: 1 },
              ],
              { duration: 290, easing: 'ease-in-out', fill: 'forwards' },
            )
            .finished.catch(() => undefined),
        );
      }
      if (target) {
        animations.push(
          target
            .animate([{ opacity: 1 }, { opacity: 0.72, offset: 0.42 }, { opacity: 1 }], {
              duration: 290,
              easing: 'ease-in-out',
              fill: 'none',
            })
            .finished.catch(() => undefined),
        );
      }
    } else {
      const from = coordinatesOf(event.from);
      const to = coordinatesOf(event.to);
      if (from && to) {
        const fromCol = from[0];
        const fromRow = BOARD_SIZE - 1 - from[1];
        const toCol = to[0];
        const toRow = BOARD_SIZE - 1 - to[1];
        const lunge = `translate(${(fromCol + (toCol - fromCol) * 0.28) * 100}%, ${(fromRow + (toRow - fromRow) * 0.28) * 100}%)`;
        const base = pieceTransformAt(event.from);
        animations.push(
          attacker
            .animate(
              [
                { transform: base, offset: 0 },
                { transform: lunge, offset: 0.45 },
                { transform: base, offset: 1 },
              ],
              { duration: 280, easing: 'ease-in-out', fill: 'none' },
            )
            .finished.catch(() => undefined),
        );
      }
    }
    await Promise.all(animations);
  }
}
