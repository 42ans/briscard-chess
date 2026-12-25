// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The resistance digits are a moving SVG mask over one stationary inverse
// checkerboard. Reading the real Chessground pieces keeps click moves, drags,
// the drag ghost and capture fades in sync without touching its animation code.

const SVG_NS = 'http://www.w3.org/2000/svg';
const BOARD_UNITS = 8;
const MIN_FONT_PX = 14;
const MAX_FONT_PX = 24;
const FONT_TO_SQUARE_RATIO = 0.29;
const DIGIT_CAP_HEIGHT_RATIO = 0.72;
const X_INSET_RATIO = 0.05;
const Y_INSET_RATIO = 0.05;
const MIN_INSET_PX = 4.5;

export class ResistanceOverlay {
  private readonly digits: SVGGElement;
  private readonly textByPiece = new Map<HTMLElement, SVGTextElement>();

  constructor(
    private readonly boardEl: HTMLElement,
    svgEl: SVGSVGElement,
  ) {
    const digits = svgEl.querySelector<SVGGElement>('#resistance-digits');
    if (!digits) throw new Error('Missing resistance digit mask layer');
    this.digits = digits;
  }

  /**
   * Copy each live line-infantry node's position, opacity and resistance into
   * the mask. The checkerboard fill itself never moves; only the glyphs do.
   */
  sync(): void {
    const boardRect = this.boardEl.getBoundingClientRect();
    if (!(boardRect.width > 0 && boardRect.height > 0)) {
      this.clear();
      return;
    }

    const square = Math.min(boardRect.width, boardRect.height) / 8;
    const scaleX = BOARD_UNITS / boardRect.width;
    const scaleY = BOARD_UNITS / boardRect.height;
    const fontPx = Math.min(MAX_FONT_PX, Math.max(MIN_FONT_PX, square * FONT_TO_SQUARE_RATIO));
    const insetX = Math.max(MIN_INSET_PX, square * X_INSET_RATIO);
    const insetY = Math.max(MIN_INSET_PX, square * Y_INSET_RATIO);
    const fontUnits = fontPx * scaleY;
    const live = new Set<HTMLElement>();

    for (const piece of this.boardEl.querySelectorAll<HTMLElement>(
      'piece.is-line-infantry[data-resistance]',
    )) {
      const resistance = piece.dataset.resistance;
      const rect = piece.getBoundingClientRect();
      const opacity = Number.parseFloat(getComputedStyle(piece).opacity);
      if (!resistance || !(rect.width > 0 && rect.height > 0) || !(opacity > 0)) continue;

      let text = this.textByPiece.get(piece);
      if (!text) {
        text = document.createElementNS(SVG_NS, 'text');
        text.setAttribute('class', 'resistance-digit');
        text.setAttribute('text-anchor', 'end');
        this.digits.appendChild(text);
        this.textByPiece.set(piece, text);
      }
      if (text.textContent !== resistance) text.textContent = resistance;

      const x = (rect.right - boardRect.left - insetX) * scaleX;
      // Sit in the upper-right corner of the occupied square, clear of the
      // line infantry's coat and base. The mask's top edge is its cap line.
      const y = (rect.top - boardRect.top + insetY + fontPx * DIGIT_CAP_HEIGHT_RATIO) * scaleY;
      text.setAttribute('x', x.toFixed(3));
      text.setAttribute('y', y.toFixed(3));
      text.setAttribute('font-size', fontUnits.toFixed(3));
      text.setAttribute('opacity', opacity.toFixed(3));
      live.add(piece);
    }

    for (const [piece, text] of this.textByPiece) {
      if (live.has(piece)) continue;
      text.remove();
      this.textByPiece.delete(piece);
    }
  }

  private clear(): void {
    for (const text of this.textByPiece.values()) text.remove();
    this.textByPiece.clear();
  }
}
