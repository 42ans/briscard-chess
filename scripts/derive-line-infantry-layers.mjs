// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The two original infantry SVGs stay untouched for attribution and for the
// project's historical artwork. The runtime needs the musket as its own layer:
// it is drawn over the body/hat and animated between unloaded, loaded, aimed
// and reloading poses. This script derives those view layers without redrawing
// any path.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/pieces/line-infantry');

const COLORS = [
  { code: 'w', name: '白线列步兵' },
  { code: 'b', name: '黑线列步兵' },
];

for (const { code, name } of COLORS) {
  const sourceName = `${code}I.svg`;
  const source = readFileSync(path.join(directory, sourceName), 'utf8');
  const rootEnd = source.indexOf('>\n', source.indexOf('<svg')) + 1;
  const root = source.slice(0, rootEnd);
  const bodyStart = source.indexOf('  <!-- 兵层');
  const gunStart = source.indexOf('  <!-- 枪层');
  const musketStart = source.indexOf('<g id="musket-above-pawn"');
  const documentEnd = source.lastIndexOf('</svg>');

  if (bodyStart < 0 || gunStart < 0 || musketStart < 0 || documentEnd < 0) {
    throw new Error(`Unexpected layer structure in ${sourceName}`);
  }

  const bodyAndHat = source.slice(bodyStart, gunStart).trimEnd();
  const musketComments = source.slice(gunStart, musketStart).trimEnd();
  const musketLayer = source.slice(musketStart, documentEnd).trimEnd();

  const bodyDocument = [
    root,
    `  <title>${name} · 兵与礼帽图层</title>`,
    `  <desc>由同目录 ${sourceName} 原样派生，只移除燧发枪图层，用于把枪作为独立动画层叠在兵主体之上。兵主体 © Colin M.L. Burnett（GPLv2+）；礼帽 © 图尔原创（AGPL-3.0-or-later）。完整署名与许可见同目录《许可与署名.md》及根目录 THIRD_PARTY_NOTICES.md。</desc>`,
    `  <metadata>{"derivedFrom":"${sourceName}","layerSet":"body-and-hat","doNotRedraw":true}</metadata>`,
    bodyAndHat,
    '</svg>',
    '',
  ].join('\n');

  // A tight, slightly padded viewBox lets the gun rotate freely as its own
  // layer without clipping against the original 45×51 full-figure artboard.
  // Coordinates inside the gun layer are still the original artboard units.
  const musketRoot = root.replace(
    /width="45" height="51" viewBox="0 -6 45 51"/,
    'width="6.23" height="45.36" viewBox="28.6 -4.85 6.23 45.36"',
  );
  if (musketRoot === root) throw new Error(`Unexpected root attributes in ${sourceName}`);

  const musketDocument = [
    musketRoot,
    `  <title>${name} · 燧发枪图层</title>`,
    `  <desc>由同目录 ${sourceName} 原样派生，只保留枪层，沿用 45×51 原画板与图尔的原始变换，用于独立姿态与后坐力动画。枪图形 © 图尔原创，AGPL-3.0-or-later。完整署名与许可见同目录《许可与署名.md》及根目录 THIRD_PARTY_NOTICES.md。</desc>`,
    `  <metadata>{"derivedFrom":"${sourceName}","layerSet":"musket","doNotRedraw":true}</metadata>`,
    musketComments,
    musketLayer,
    '</svg>',
    '',
  ].join('\n');

  writeFileSync(path.join(directory, `${code}I-body.svg`), bodyDocument, 'utf8');
  writeFileSync(path.join(directory, `${code}I-musket.svg`), musketDocument, 'utf8');
}
