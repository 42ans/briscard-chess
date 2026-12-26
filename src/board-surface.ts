// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The textured-board painting from 42ans chess's FogSurface is simplified here
// to a 16×16 brown checkerboard. It is painted below the DOM board; pieces,
// highlights, coordinates and resistance digits are separate layers above it.

import { BOARD_SIZE } from './rules';

const SIZE = 1024;
const LIGHT = '#f0d9b5';
const DARK = '#b58863';

export class BoardSurface {
  private readonly context: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas 2D is unavailable for the board surface.');
    canvas.width = SIZE;
    canvas.height = SIZE;
    this.context = context;
    this.paintBoard();
  }

  private paintBoard(): void {
    const cell = SIZE / BOARD_SIZE;
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let column = 0; column < BOARD_SIZE; column += 1) {
        // a16 is light in the fixed white-at-bottom orientation.
        this.context.fillStyle = (row + column) % 2 === 0 ? LIGHT : DARK;
        this.context.fillRect(column * cell, row * cell, cell, cell);
      }
    }
  }
}
