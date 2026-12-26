// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Geometry and keyframes for the independently animated musket layer. All
// positions use the original 45×51 infantry artboard (viewBox 0 -6 45 51), so
// the derived gun layer aligns pixel-for-pixel with the untouched reference
// sprite when unloaded. CSS transforms are expressed relative to the tight gun
// layer box after this module converts them to percentages.

export type FireDirection = 'up' | 'right' | 'down' | 'left';

export interface MusketPose {
  /** Gun bounding-box centre in original artboard units. */
  readonly x: number;
  readonly y: number;
  /** Clockwise degrees; 0 points the muzzle straight up. */
  readonly angle: number;
}

export interface MusketKeyframe {
  readonly transform: string;
  readonly offset: number;
  readonly easing?: string;
}

export const ARTBOARD_WIDTH = 45;
export const ARTBOARD_MIN_Y = -6;
export const ARTBOARD_HEIGHT = 51;

/** Bounding-box centre of Cburnett's pawn body in the artboard coordinate system. */
export const BODY_CENTER = { x: 22.5, y: 24.25 } as const;

/**
 * Tight viewBox of the derived musket-only SVG. The padding keeps anti-aliased
 * edges from clipping while the gun rotates freely outside the old 45×51 box.
 */
export const MUSKET_BOX = { left: 28.6, top: -4.85, width: 6.23, height: 45.36 } as const;

/** Centre of the musket's rendered bounding box, measured from the SVG geometry. */
export const MUSKET_CENTER = { x: 31.716375, y: 17.82278 } as const;

export const LOADED_SHIFT_RATIO = 0.05;
export const AIM_SHIFT_RATIO = 0.15;
export const LOADED_ANGLE = 45;
export const RECOIL_DISTANCE = 5.5;
export const RELOAD_COMPRESSION = 4.5;

/** Hold the loaded pose for 0.1 s before the fire animation begins moving. */
export const FIRE_PRE_DELAY_MS = 100;
/** Every distinct musket phase is separated from the next by 250 ms. */
export const PHASE_GAP_MS = 250;
/** Snappy recoil: 21 ms total, split into 9 ms toward the buttstock and 12 ms back. */
export const RECOIL_OUT_MS = 9;
export const RECOIL_BACK_MS = 12;

export const FIRE_TIMING = {
  preDelayEnd: FIRE_PRE_DELAY_MS,
  aimEnd: FIRE_PRE_DELAY_MS + 150,
  recoilStart: FIRE_PRE_DELAY_MS + 150 + PHASE_GAP_MS,
  recoilPeak: FIRE_PRE_DELAY_MS + 150 + PHASE_GAP_MS + RECOIL_OUT_MS,
  recoilEnd: FIRE_PRE_DELAY_MS + 150 + PHASE_GAP_MS + RECOIL_OUT_MS + RECOIL_BACK_MS,
  returnStart: FIRE_PRE_DELAY_MS + 150 + PHASE_GAP_MS + RECOIL_OUT_MS + RECOIL_BACK_MS + PHASE_GAP_MS,
  total: FIRE_PRE_DELAY_MS + 150 + PHASE_GAP_MS + RECOIL_OUT_MS + RECOIL_BACK_MS + PHASE_GAP_MS + 170,
} as const;

export const RELOAD_TIMING = {
  uprightEnd: 140,
  compressStart: 140 + PHASE_GAP_MS,
  compressPeak: 140 + PHASE_GAP_MS + 85,
  reboundEnd: 140 + PHASE_GAP_MS + 85 + 100,
  loadedStart: 140 + PHASE_GAP_MS + 85 + 100 + PHASE_GAP_MS,
  total: 140 + PHASE_GAP_MS + 85 + 100 + PHASE_GAP_MS + 180,
} as const;

export const UNLOADED_POSE: MusketPose = {
  x: MUSKET_CENTER.x,
  y: MUSKET_CENTER.y,
  angle: 0,
};

export const LOADED_POSE: MusketPose = {
  x: BODY_CENTER.x + ARTBOARD_WIDTH * LOADED_SHIFT_RATIO,
  y: BODY_CENTER.y,
  angle: LOADED_ANGLE,
};

export const RELOAD_UPRIGHT_POSE: MusketPose = {
  x: BODY_CENTER.x,
  y: BODY_CENTER.y,
  angle: 0,
};

export const RELOAD_COMPRESSED_POSE: MusketPose = {
  x: BODY_CENTER.x,
  y: BODY_CENTER.y + RELOAD_COMPRESSION,
  angle: 0,
};

const DIRECTION_ANGLES: Record<FireDirection, number> = {
  up: 0,
  right: 90,
  down: 180,
  left: -90,
};

export function fireDirectionFromDelta(deltaFile: number, deltaRank: number): FireDirection | null {
  if (deltaFile === 0 && deltaRank > 0) return 'up';
  if (deltaFile === 0 && deltaRank < 0) return 'down';
  if (deltaFile > 0 && deltaRank === 0) return 'right';
  if (deltaFile < 0 && deltaRank === 0) return 'left';
  return null;
}

export function aimAngle(direction: FireDirection): number {
  return DIRECTION_ANGLES[direction];
}

/** Aim pose: still centred on the body's vertical midpoint, 15% of the artboard to its right. */
export function aimPose(direction: FireDirection): MusketPose {
  return {
    x: BODY_CENTER.x + ARTBOARD_WIDTH * AIM_SHIFT_RATIO,
    y: BODY_CENTER.y,
    angle: aimAngle(direction),
  };
}

/**
 * Recoil pose: entire gun thrust toward its buttstock, opposite the muzzle,
 * while keeping the aim rotation. At 0° that direction is straight down.
 */
export function recoilPose(direction: FireDirection): MusketPose {
  const aim = aimPose(direction);
  const radians = (aim.angle * Math.PI) / 180;
  return {
    x: aim.x - Math.sin(radians) * RECOIL_DISTANCE,
    y: aim.y + Math.cos(radians) * RECOIL_DISTANCE,
    angle: aim.angle,
  };
}

function fixed(value: number): string {
  return (Math.abs(value) < 1e-9 ? 0 : value).toFixed(4);
}

/**
 * CSS transform for a pose. The element's transform-origin sits on the gun's
 * original bounding-box centre, so rotation spins the whole weapon around its
 * centre and translate moves that centre to the requested artboard position.
 */
export function musketTransform(pose: MusketPose): string {
  const dx = ((pose.x - MUSKET_CENTER.x) / MUSKET_BOX.width) * 100;
  const dy = ((pose.y - MUSKET_CENTER.y) / MUSKET_BOX.height) * 100;
  return `translate(${fixed(dx)}%, ${fixed(dy)}%) rotate(${fixed(pose.angle)}deg)`;
}

/**
 * Percent-based placement of the tight gun layer inside the square piece box.
 * Chessground and this view scale the 45×51 artboard uniformly by square width
 * and bottom-align it, so every position and size here is a fraction of 45.
 * Origin percentages are relative to the gun layer's own box, as CSS requires.
 */
export function musketBoxLayout(): {
  readonly left: string;
  readonly top: string;
  readonly width: string;
  readonly height: string;
  readonly originX: string;
  readonly originY: string;
} {
  const percentage = (part: number, whole: number) => `${fixed((part / whole) * 100)}%`;
  return {
    left: percentage(MUSKET_BOX.left, ARTBOARD_WIDTH),
    // ViewBox y=0 is the square's top edge; the 6 units above it are the
    // artboard overhang. artboard y therefore maps directly to y/45 of a square.
    top: percentage(MUSKET_BOX.top, ARTBOARD_WIDTH),
    width: percentage(MUSKET_BOX.width, ARTBOARD_WIDTH),
    height: percentage(MUSKET_BOX.height, ARTBOARD_WIDTH),
    originX: percentage(MUSKET_CENTER.x - MUSKET_BOX.left, MUSKET_BOX.width),
    originY: percentage(MUSKET_CENTER.y - MUSKET_BOX.top, MUSKET_BOX.height),
  };
}

export interface MusketTimeline {
  readonly keyframes: readonly MusketKeyframe[];
  readonly duration: number;
}

const msOffset = (time: number, total: number) => time / total;

/**
 * Loaded → hold 0.1 s → aim → hold 0.25 s → 21 ms recoil toward the buttstock
 * and rebound → hold 0.25 s → return to the original unloaded pose.
 */
export function fireTimeline(direction: FireDirection): MusketTimeline {
  const aim = aimPose(direction);
  const recoil = recoilPose(direction);
  const total = FIRE_TIMING.total;
  const loadedTransform = musketTransform(LOADED_POSE);
  const aimTransform = musketTransform(aim);
  const unloadedTransform = musketTransform(UNLOADED_POSE);
  const recoilTransform = musketTransform(recoil);
  return {
    duration: total,
    keyframes: [
      {
        transform: loadedTransform,
        offset: 0,
        easing: 'linear',
      },
      {
        transform: loadedTransform,
        offset: msOffset(FIRE_TIMING.preDelayEnd, total),
        easing: 'cubic-bezier(0.2, 0.78, 0.25, 1)',
      },
      {
        transform: aimTransform,
        offset: msOffset(FIRE_TIMING.aimEnd, total),
        easing: 'linear',
      },
      {
        transform: aimTransform,
        offset: msOffset(FIRE_TIMING.recoilStart, total),
        easing: 'cubic-bezier(0.1, 0.9, 0.2, 1)',
      },
      {
        transform: recoilTransform,
        offset: msOffset(FIRE_TIMING.recoilPeak, total),
        easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
      },
      {
        transform: aimTransform,
        offset: msOffset(FIRE_TIMING.recoilEnd, total),
        easing: 'linear',
      },
      {
        transform: aimTransform,
        offset: msOffset(FIRE_TIMING.returnStart, total),
        easing: 'cubic-bezier(0.35, 0.05, 0.25, 1)',
      },
      {
        transform: unloadedTransform,
        offset: 1,
      },
    ],
  };
}

/**
 * Unloaded → upright on the body midline → hold 0.25 s → compress down and
 * rebound → hold 0.25 s → loaded diagonal pose.
 */
export function reloadTimeline(): MusketTimeline {
  const total = RELOAD_TIMING.total;
  const uprightTransform = musketTransform(RELOAD_UPRIGHT_POSE);
  const compressedTransform = musketTransform(RELOAD_COMPRESSED_POSE);
  return {
    duration: total,
    keyframes: [
      {
        transform: musketTransform(UNLOADED_POSE),
        offset: 0,
        easing: 'cubic-bezier(0.2, 0.78, 0.25, 1)',
      },
      {
        transform: uprightTransform,
        offset: msOffset(RELOAD_TIMING.uprightEnd, total),
        easing: 'linear',
      },
      {
        transform: uprightTransform,
        offset: msOffset(RELOAD_TIMING.compressStart, total),
        easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)',
      },
      {
        transform: compressedTransform,
        offset: msOffset(RELOAD_TIMING.compressPeak, total),
        easing: 'cubic-bezier(0.35, 0.05, 0.25, 1)',
      },
      {
        transform: uprightTransform,
        offset: msOffset(RELOAD_TIMING.reboundEnd, total),
        easing: 'linear',
      },
      {
        transform: uprightTransform,
        offset: msOffset(RELOAD_TIMING.loadedStart, total),
        easing: 'cubic-bezier(0.2, 0.78, 0.25, 1)',
      },
      {
        transform: musketTransform(LOADED_POSE),
        offset: 1,
      },
    ],
  };
}
