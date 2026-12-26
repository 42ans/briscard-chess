// SPDX-License-Identifier: AGPL-3.0-or-later

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  AIM_SHIFT_RATIO,
  ARTBOARD_WIDTH,
  BODY_CENTER,
  FIRE_PRE_DELAY_MS,
  FIRE_TIMING,
  LOADED_ANGLE,
  LOADED_POSE,
  LOADED_SHIFT_RATIO,
  MUSKET_BOX,
  MUSKET_CENTER,
  PHASE_GAP_MS,
  RECOIL_BACK_MS,
  RECOIL_DISTANCE,
  RECOIL_OUT_MS,
  RELOAD_COMPRESSION,
  RELOAD_TIMING,
  RELOAD_COMPRESSED_POSE,
  RELOAD_UPRIGHT_POSE,
  UNLOADED_POSE,
  aimAngle,
  aimPose,
  fireDirectionFromDelta,
  fireTimeline,
  musketBoxLayout,
  musketTransform,
  recoilPose,
  reloadTimeline,
} from '../src/musket-animation.ts';

function close(actual, expected, epsilon = 1e-4) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `${actual} should be within ${epsilon} of ${expected}`,
  );
}

function parseTransform(transform) {
  const match = /^translate\((-?[\d.]+)%, (-?[\d.]+)%\) rotate\((-?[\d.]+)deg\)$/.exec(transform);
  assert.ok(match, `unexpected transform format: ${transform}`);
  return { translateXPercent: Number(match[1]), translateYPercent: Number(match[2]), angle: Number(match[3]) };
}

function centerFromTransform(transform) {
  const parsed = parseTransform(transform);
  return {
    x: MUSKET_CENTER.x + (parsed.translateXPercent / 100) * MUSKET_BOX.width,
    y: MUSKET_CENTER.y + (parsed.translateYPercent / 100) * MUSKET_BOX.height,
    angle: parsed.angle,
  };
}

describe('musket layer placement', () => {
  test('unloaded pose is the untouched original gun centre and orientation', () => {
    assert.deepEqual(UNLOADED_POSE, { x: MUSKET_CENTER.x, y: MUSKET_CENTER.y, angle: 0 });
    assert.equal(musketTransform(UNLOADED_POSE), 'translate(0.0000%, 0.0000%) rotate(0.0000deg)');
  });

  test('loaded pose is diagonal, centre 5% of the 45-unit body width right of the midline, on the body centre', () => {
    assert.equal(LOADED_ANGLE, 45);
    assert.equal(LOADED_SHIFT_RATIO, 0.05);
    assert.equal(AIM_SHIFT_RATIO, 0.15);
    close(LOADED_POSE.x - BODY_CENTER.x, ARTBOARD_WIDTH * 0.05);
    assert.equal(LOADED_POSE.x, 24.75);
    assert.equal(LOADED_POSE.y, BODY_CENTER.y);
    assert.equal(LOADED_POSE.angle, 45, 'positive rotation points the muzzle up-right and the buttstock down-left');
    assert.equal(BODY_CENTER.x, 22.5);
    assert.equal(BODY_CENTER.y, 24.25);
  });

  test('the tight gun box is positioned in square-relative percentages and keeps the gun centre', () => {
    const layout = musketBoxLayout();
    close(Number.parseFloat(layout.left), (28.6 / 45) * 100, 1e-3);
    close(Number.parseFloat(layout.top), (-4.85 / 45) * 100, 1e-3);
    close(Number.parseFloat(layout.width), (6.23 / 45) * 100, 1e-3);
    close(Number.parseFloat(layout.height), (45.36 / 45) * 100, 1e-3);
    // y=0 is the square's top edge. artboard y maps directly to y/45 of a square.
    assert.ok(Number.parseFloat(layout.top) < 0, 'the gun overhang above the square is positioned above the piece box');
    const centerXPercent = Number.parseFloat(layout.left) + (Number.parseFloat(layout.width) * Number.parseFloat(layout.originX)) / 100;
    const centerYPercent = Number.parseFloat(layout.top) + (Number.parseFloat(layout.height) * Number.parseFloat(layout.originY)) / 100;
    close(centerXPercent, (MUSKET_CENTER.x / 45) * 100, 1e-3);
    close(centerYPercent, (MUSKET_CENTER.y / 45) * 100, 1e-3);
  });

  test('every pose round-trips through its CSS transform to the same gun centre and angle', () => {
    for (const pose of [
      LOADED_POSE,
      UNLOADED_POSE,
      RELOAD_UPRIGHT_POSE,
      RELOAD_COMPRESSED_POSE,
      ...['up', 'right', 'down', 'left'].flatMap((direction) => [aimPose(direction), recoilPose(direction)]),
    ]) {
      const center = centerFromTransform(musketTransform(pose));
      close(center.x, pose.x);
      close(center.y, pose.y, 2e-4);
      close(center.angle, pose.angle);
    }
  });
});

describe('musket poses and directions', () => {
  test('aim uses a fixed 15% right shift and points the muzzle up/right/down/left', () => {
    const angles = { up: 0, right: 90, down: 180, left: -90 };
    for (const [direction, angle] of Object.entries(angles)) {
      const pose = aimPose(direction);
      assert.equal(aimAngle(direction), angle);
      close(pose.x - BODY_CENTER.x, 45 * 0.15);
      assert.equal(pose.x, 29.25);
      assert.equal(pose.y, BODY_CENTER.y);
      assert.equal(pose.angle, angle);
    }
  });

  test('aim rotates by the shortest turn from the loaded 45° diagonal', () => {
    const deltas = { up: -45, right: 45, down: 135, left: -135 };
    for (const [direction, delta] of Object.entries(deltas)) {
      assert.equal(aimAngle(direction) - LOADED_POSE.angle, delta);
    }
  });

  test('recoil moves the whole gun toward the buttstock opposite the muzzle', () => {
    close(recoilPose('up').y - aimPose('up').y, RECOIL_DISTANCE);
    close(recoilPose('down').y - aimPose('down').y, -RECOIL_DISTANCE);
    close(recoilPose('right').x - aimPose('right').x, -RECOIL_DISTANCE);
    close(recoilPose('left').x - aimPose('left').x, RECOIL_DISTANCE);
    for (const direction of ['up', 'right', 'down', 'left']) {
      assert.equal(recoilPose(direction).angle, aimPose(direction).angle, 'recoil is translation only');
    }
    assert.ok(RECOIL_DISTANCE > 0);
  });

  test('reload starts upright on the body midline and compresses straight down before rebounding', () => {
    assert.deepEqual(RELOAD_UPRIGHT_POSE, { x: BODY_CENTER.x, y: BODY_CENTER.y, angle: 0 });
    assert.deepEqual(RELOAD_COMPRESSED_POSE, {
      x: BODY_CENTER.x,
      y: BODY_CENTER.y + RELOAD_COMPRESSION,
      angle: 0,
    });
    assert.ok(RELOAD_COMPRESSION > 0);
  });

  test('fire directions map only the four orthogonal deltas', () => {
    assert.equal(fireDirectionFromDelta(0, 1), 'up');
    assert.equal(fireDirectionFromDelta(0, -1), 'down');
    assert.equal(fireDirectionFromDelta(1, 0), 'right');
    assert.equal(fireDirectionFromDelta(-1, 0), 'left');
    assert.equal(fireDirectionFromDelta(0, 0), null);
    assert.equal(fireDirectionFromDelta(1, 1), null);
    assert.equal(fireDirectionFromDelta(-2, 1), null);
  });
});

describe('musket timelines', () => {
  test('fire: loaded → 0.1 s wait → aim → 0.25 s hold → 21 ms recoil → 0.25 s hold → unloaded', () => {
    assert.equal(FIRE_PRE_DELAY_MS, 100);
    assert.equal(PHASE_GAP_MS, 250);
    assert.equal(FIRE_TIMING.preDelayEnd, 100, 'the loaded pose waits 0.1 s before the fire animation starts');
    assert.equal(FIRE_TIMING.aimEnd, 250, 'aiming finishes 150 ms after the 0.1 s initial wait');
    assert.ok(FIRE_TIMING.recoilStart - FIRE_TIMING.aimEnd >= 250, 'aim is held for 250 ms before recoil');
    assert.ok(FIRE_TIMING.returnStart - FIRE_TIMING.recoilEnd >= 250, 'recoil is held for 250 ms before return');
    assert.equal(FIRE_TIMING.recoilPeak - FIRE_TIMING.recoilStart, RECOIL_OUT_MS);
    assert.equal(FIRE_TIMING.recoilEnd - FIRE_TIMING.recoilPeak, RECOIL_BACK_MS);
    const recoilPhaseDuration = FIRE_TIMING.recoilEnd - FIRE_TIMING.recoilStart;
    assert.equal(RECOIL_OUT_MS, 9);
    assert.equal(RECOIL_BACK_MS, 12);
    assert.equal(recoilPhaseDuration, 21, 'recoil phase is 21 ms total');
    assert.equal(FIRE_TIMING.recoilStart, 500);
    assert.equal(FIRE_TIMING.recoilEnd, 521);
    assert.equal(FIRE_TIMING.returnStart, 771);
    assert.equal(FIRE_TIMING.total, 941);
    assert.ok(recoilPhaseDuration < FIRE_TIMING.aimEnd);
    for (const direction of ['up', 'right', 'down', 'left']) {
      const timeline = fireTimeline(direction);
      assert.equal(timeline.duration, FIRE_TIMING.total);
      assert.equal(timeline.keyframes.length, 8);
      const [loaded, loadedWait, aim, aimHold, recoil, rebound, aimReturnHold, unloaded] = timeline.keyframes;
      assert.equal(loaded.transform, musketTransform(LOADED_POSE));
      assert.equal(loadedWait.transform, loaded.transform, 'loaded pose holds still for the initial 0.1 s wait');
      assert.equal(aim.transform, musketTransform(aimPose(direction)));
      assert.equal(aimHold.transform, aim.transform, 'aim pose holds until recoil starts');
      assert.equal(recoil.transform, musketTransform(recoilPose(direction)));
      assert.equal(rebound.transform, aim.transform);
      assert.equal(aimReturnHold.transform, aim.transform, 'aim pose holds until return starts');
      assert.equal(unloaded.transform, musketTransform(UNLOADED_POSE));
      const expectedTimes = [
        0,
        FIRE_TIMING.preDelayEnd,
        FIRE_TIMING.aimEnd,
        FIRE_TIMING.recoilStart,
        FIRE_TIMING.recoilPeak,
        FIRE_TIMING.recoilEnd,
        FIRE_TIMING.returnStart,
        FIRE_TIMING.total,
      ];
      timeline.keyframes.forEach((frame, index) => close(frame.offset, expectedTimes[index] / FIRE_TIMING.total));
      assert.equal(loaded.easing, 'linear');
      assert.equal(aim.easing, 'linear');
      assert.equal(rebound.easing, 'linear');
      for (const frame of timeline.keyframes) assert.ok(frame.offset >= 0 && frame.offset <= 1);
      for (let index = 1; index < timeline.keyframes.length; index += 1) {
        assert.ok(timeline.keyframes[index].offset > timeline.keyframes[index - 1].offset);
      }
      assert.ok(timeline.keyframes.slice(0, -1).every((frame) => typeof frame.easing === 'string'));
    }
  });

  test('reload: move upright → 0.25 s hold → compress and rebound → 0.25 s hold → loaded diagonal', () => {
    assert.equal(RELOAD_TIMING.compressStart - RELOAD_TIMING.uprightEnd, 250, 'upright pose holds for 250 ms');
    assert.equal(RELOAD_TIMING.loadedStart - RELOAD_TIMING.reboundEnd, 250, 'rebounded pose holds for 250 ms');
    assert.equal(RELOAD_TIMING.compressStart, 390);
    assert.equal(RELOAD_TIMING.loadedStart, 825);
    assert.equal(RELOAD_TIMING.total, 1005);
    assert.ok(RELOAD_TIMING.compressStart > RELOAD_TIMING.uprightEnd);
    assert.ok(RELOAD_TIMING.compressPeak > RELOAD_TIMING.compressStart);
    assert.ok(RELOAD_TIMING.reboundEnd > RELOAD_TIMING.compressPeak);
    assert.ok(RELOAD_TIMING.loadedStart > RELOAD_TIMING.reboundEnd);
    assert.ok(RELOAD_TIMING.total > RELOAD_TIMING.loadedStart);
    const timeline = reloadTimeline();
    assert.equal(timeline.duration, RELOAD_TIMING.total);
    assert.equal(timeline.keyframes.length, 7);
    const [start, upright, uprightHold, compressed, rebound, reboundHold, loaded] = timeline.keyframes;
    assert.equal(start.transform, musketTransform(UNLOADED_POSE));
    assert.equal(upright.transform, musketTransform(RELOAD_UPRIGHT_POSE));
    assert.equal(uprightHold.transform, upright.transform, 'upright pose holds before compaction');
    assert.equal(compressed.transform, musketTransform(RELOAD_COMPRESSED_POSE));
    assert.equal(rebound.transform, upright.transform);
    assert.equal(reboundHold.transform, upright.transform, 'upright pose holds before tilting to loaded');
    assert.equal(loaded.transform, musketTransform(LOADED_POSE));
    const expectedTimes = [
      0,
      RELOAD_TIMING.uprightEnd,
      RELOAD_TIMING.compressStart,
      RELOAD_TIMING.compressPeak,
      RELOAD_TIMING.reboundEnd,
      RELOAD_TIMING.loadedStart,
      RELOAD_TIMING.total,
    ];
    timeline.keyframes.forEach((frame, index) => close(frame.offset, expectedTimes[index] / RELOAD_TIMING.total));
    assert.equal(upright.easing, 'linear');
    assert.equal(rebound.easing, 'linear');
    for (let index = 1; index < timeline.keyframes.length; index += 1) {
      assert.ok(timeline.keyframes[index].offset > timeline.keyframes[index - 1].offset);
    }
    const uprightCenter = centerFromTransform(upright.transform);
    const compressedCenter = centerFromTransform(compressed.transform);
    close(uprightCenter.x, 22.5);
    close(compressedCenter.x, 22.5);
    close(compressedCenter.y - uprightCenter.y, RELOAD_COMPRESSION, 2e-4);
    const finalCenter = centerFromTransform(loaded.transform);
    close(finalCenter.x, 24.75);
    close(finalCenter.y, 24.25);
    close(finalCenter.angle, 45);
  });
});
