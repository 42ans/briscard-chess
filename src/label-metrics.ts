// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Label proportions are anchored to the original 8×8 PC view at 1280×800:
// an 83 px square carried 12 px coordinate labels with a 4 px corner inset.
// Resistance digits now use that same 12 px size, tucked 3.5 px in from the
// lower-right corner. Keeping these as pure ratios makes typography follow
// the square size at every viewport width.

export const REFERENCE_SQUARE_PX = 83;

export const COORDINATE_REFERENCE_FONT_PX = 12;
export const COORDINATE_REFERENCE_PADDING_PX = 4;
export const RESISTANCE_REFERENCE_FONT_PX = COORDINATE_REFERENCE_FONT_PX;
export const RESISTANCE_REFERENCE_INSET_PX = 3.5;

export const COORDINATE_FONT_TO_SQUARE_RATIO = COORDINATE_REFERENCE_FONT_PX / REFERENCE_SQUARE_PX;
export const COORDINATE_PADDING_TO_SQUARE_RATIO = COORDINATE_REFERENCE_PADDING_PX / REFERENCE_SQUARE_PX;
export const RESISTANCE_FONT_TO_SQUARE_RATIO = RESISTANCE_REFERENCE_FONT_PX / REFERENCE_SQUARE_PX;
export const RESISTANCE_INSET_TO_SQUARE_RATIO = RESISTANCE_REFERENCE_INSET_PX / REFERENCE_SQUARE_PX;

export interface ResistanceLabelMetrics {
  readonly fontPx: number;
  readonly insetPx: number;
}

export function resistanceLabelMetrics(squarePx: number): ResistanceLabelMetrics {
  return {
    fontPx: squarePx * RESISTANCE_FONT_TO_SQUARE_RATIO,
    insetPx: squarePx * RESISTANCE_INSET_TO_SQUARE_RATIO,
  };
}
