// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The textured board is painted below Chessground exactly as in 42ans chess's
// FogSurface. This demo has no fog layers, so only the board art remains.

const SIZE = 1024;
const FALLBACK_LIGHT = '#f0d9b5';
const FALLBACK_DARK = '#b58863';
const BOARD_ART_URL = `${import.meta.env.BASE_URL}assets/boards/brown.png`;

export class BoardSurface {
  private readonly context: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas 2D is unavailable for the board surface.');
    canvas.width = SIZE;
    canvas.height = SIZE;
    this.context = context;
    this.paintFallback();
    this.loadBoardArt();
  }

  private paintFallback(): void {
    for (let row = 0; row < 8; row += 1) {
      for (let column = 0; column < 8; column += 1) {
        // a8 is light in Chessground's default white-at-bottom orientation.
        this.context.fillStyle = (row + column) % 2 === 0 ? FALLBACK_LIGHT : FALLBACK_DARK;
        this.context.fillRect(column * 128, row * 128, 128, 128);
      }
    }
  }

  private loadBoardArt(): void {
    const art = new Image();
    art.decoding = 'async';
    art.onload = () => {
      const context = this.context;
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(art, 0, 0, SIZE, SIZE);
    };
    art.src = BOARD_ART_URL;
  }
}
