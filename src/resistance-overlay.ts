// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The resistance digits are a moving SVG mask over one stationary inverse
// checkerboard. Reading the live board pieces keeps moves, drags, the drag
// ghost and destruction fades in sync with the board view.

import { resistanceLabelMetrics } from './label-metrics';

const SVG_NS = 'http://www.w3.org/2000/svg';
const BOARD_UNITS = 8;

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

    const square = Math.min(boardRect.width, boardRect.height) / BOARD_UNITS;
    const scaleX = BOARD_UNITS / boardRect.width;
    const scaleY = BOARD_UNITS / boardRect.height;
    const { fontPx, insetPx } = resistanceLabelMetrics(square);
    const fontUnits = fontPx * scaleY;
    const live = new Set<HTMLElement>();

    for (const piece of this.boardEl.querySelectorAll<HTMLElement>(
      '.piece.is-line-infantry[data-resistance]',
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

      const x = (rect.right - boardRect.left - insetPx) * scaleX;
      // Keep the compact number tucked into the lower-right corner, with the
      // alphabetic glyph baseline sitting just above the square's bottom edge.
      const y = (rect.bottom - boardRect.top - insetPx) * scaleY;
      text.setAttribute('x', x.toFixed(3));
      text.setAttribute('y', y.toFixed(3));
      // High precision keeps the rendered digit size identical to the CSS
      // coordinate labels (both 12/83 of the live square) at any DPR.
      text.setAttribute('font-size', fontUnits.toFixed(6));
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
