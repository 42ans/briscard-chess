# Briscard 第三方组件、美术与品牌声明

本仓库的名称是 `briscard-chess`。除非文件自身另有说明，本仓库作者自写或修改的原创部分以 **AGPL-3.0-or-later** 提供，全文见根目录 [LICENSE](LICENSE)。第三方组件继续适用原许可；本清单用于保留归属与许可信息，不构成法律意见。

## 1. 获授权使用的 42ans chess 内容

经 **42ans Workshop** 与 **图尔** 授权，`briscard-chess` 获准使用 42ans chess 的代码及线列步兵贴图。授权记录见 [README](README.md)。以下文件据此改写或原样搬运，同时保留各上游第三方原有的署名和许可：

| Briscard 中的内容 | 与 42ans chess 的关系 | 性质 |
| --- | --- | --- |
| `src/board-geometry.ts`、`tests/board-geometry.test.mjs` | 改写自 `src/board-geometry.ts` 与对应测试 | AGPL-3.0-or-later |
| `src/board-surface.ts` | 从 `src/fog-surface.ts` 的棕色棋盘绘制部分精简 | AGPL-3.0-or-later |
| `src/board.css`、`src/styles.css` | 改写自同名样式文件，只保留棕色棋盘、线列步兵和极简页面所需规则 | AGPL-3.0-or-later；同时保留棋盘上游 AGPLv3+ 指向 |
| `src/main.ts` | 改写自 `src/main.ts` 的 Chessground 接线、悬停、像素对齐与减少动态效果处理 | AGPL-3.0-or-later |
| `public/assets/pieces/line-infantry/wI.svg`、`bI.svg`、`许可与署名.md` | 从 42ans chess 已实装的修复版羽饰礼帽线列步兵资产原样复制 | 分层许可：枪与帽子 AGPL-3.0-or-later；兵主体 GPLv2+ |
| `public/assets/42ans-logo-horizontal.svg`、`public/assets/42ans-mark.svg`、`assets/brand/logo-horizontal*.svg` | 42ans 品牌 SVG 包原样复制 | 仅用于标识 42ans／42ANS Workshop，不属 AGPL 版权许可范围 |

42ans chess 中的 Stockfish、Chess.js、AI、战争迷雾、棋谱和部署代码没有被复制到 Briscard。

## 2. 线列步兵棋子美术：图尔 + Colin M.L. Burnett

`public/assets/pieces/line-infantry/wI.svg`（白线列步兵）与 `bI.svg`（黑线列步兵）是**分层许可的合成作品**。它们在仓库中保持原文件不变，SVG 内的 `<desc>`、`<metadata>`、图层注释与随附说明共同构成署名。

> 线列步兵美术署名<br>
> 枪与帽子绘制：图尔原创，AGPL-3.0-or-later<br>
> 兵主体绘制：Colin M.L. Burnett，GPLv2+

| 图层 | 作者 / 权利人 | 许可 | 在 SVG 中的位置 |
| --- | --- | --- | --- |
| 兵主体 | Colin M.L. Burnett（Lichess `cburnett` 普通兵） | **GPLv2+**，随附全文 [licenses/GPL-2.0.txt](licenses/GPL-2.0.txt) | `pawn-white-original-size` / `pawn-black-original-size` |
| 枪图形 | 图尔原创 | **AGPL-3.0-or-later**，全文 [LICENSE](LICENSE) | `musket-above-pawn` 的 9 条前景路径 |
| 修复版羽饰礼帽 | 图尔原创，经矢量重建修复 | **AGPL-3.0-or-later**，全文 [LICENSE](LICENSE) | `ceremonial-hat-on-infantry` → `hat-ceremonial-hat` |

图尔的 AGPL 授权只覆盖其原创的枪图形与帽子图形，不改变兵主体的 GPLv2+ 许可，也不表示兵主体是 42ANS Workshop、42ans 或图尔的原创作品。不得把整份合成 SVG 标成纯 AGPL、纯 GPLv2+ 或 CC BY-SA。逐层细节见 [public/assets/pieces/line-infantry/许可与署名.md](public/assets/pieces/line-infantry/许可与署名.md)。

Cburnett 的 GPLv2+ 归属可参见 Lichess `lila` 的 [COPYING.md](https://github.com/lichess-org/lila/blob/master/COPYING.md) 与随仓库留档的 [licenses/LILA-COPYING.md](licenses/LILA-COPYING.md)。

## 3. 棋盘、交互库与字体

| 组件 | 使用位置 | 作者 / 来源 | 许可 | 随附文本或来源 |
| --- | --- | --- | --- | --- |
| Chessground 10.5.0 | npm 依赖 `@lichess-org/chessground`；点击、拖拽、合法落点渲染、上一步高亮、250 ms 动画 | Lichess / Chessground contributors | **GPL-3.0-or-later** | [上游仓库](https://github.com/lichess-org/chessground) · [licenses/Chessground-GPL-3.0-or-later.txt](licenses/Chessground-GPL-3.0-or-later.txt) |
| 棕色棋盘纹理 `public/assets/boards/brown.png` | 由 `src/board-surface.ts` 绘制到画布、位于棋子下方 | Lichess `lila` 作者与 pirouetti | **AGPLv3+** | `lila` `public/images/board/brown.png` · [licenses/LILA-COPYING.md](licenses/LILA-COPYING.md) · 全文 [LICENSE](LICENSE) |
| Noto Sans、Roboto（`public/fonts/*.woff2`） | 棋盘坐标字体及字体栈；页面可见文字仅棋盘坐标 | Google / Noto Sans 作者；Christian Robertson | **Apache-2.0** | [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt) |

棋盘样式层与 Chessground 的交互外观参考了 lila 的 2D 主题颜色值；Briscard 不包含 Lichess 的商标、图标字体、对局界面、引擎或服务端代码。

## 4. 42ANS Workshop 品牌标识

`public/assets/42ans-logo-horizontal.svg`、`public/assets/42ans-mark.svg`、`assets/brand/logo-horizontal.svg` 与 `assets/brand/logo-horizontal-white.svg` 来自 42ans 品牌 SVG 包，作为 42ANS Workshop 的正式品牌标识使用：

- 页面顶栏显示横向标准标志，浏览器标签页图标使用小尺寸实心标志；
- README 顶部在浅色主题显示标准标志、深色主题显示反白标志；
- 标志文件中的名称、图形和商标权不因本仓库采用 AGPL 而授予；不得用它们暗示由 42ans 官方运营 Briscard 站点或为其背书；
- 本仓库不是 Lichess 官方项目，也不是 Stockfish、Chessground 或 42ans chess 的官方仓库。

## 5. 构建期开发依赖

Vite、TypeScript 及其传递依赖仅在开发、类型检查与构建期间使用，不随网页运行时代码再分发；对应许可以其 npm 包内的声明为准。运行时业务依赖只有本清单列出的 Chessground、棋盘美术、线列步兵 SVG 与字体。

## 6. 发布与修改提示

1. 保留根目录 `LICENSE`、本清单、`licenses/`、线列步兵 `许可与署名.md` 与两枚 SVG 的原始元数据。
2. 修改 42ans 来源代码后仍按 AGPL-3.0-or-later 提供对应源码；通过网站或网络向用户提供修改版时，同时履行 AGPLv3 第 13 节的源码提供义务。
3. 修改枪或帽子图形时保留“图尔”署名、许可及修改说明；不要误写为 42ANS Workshop 或 Colin M.L. Burnett 原创。
4. 不要把第三方美术整份重新标注为 AGPL 或 GPL。它们各自保留原许可；与 AGPL 代码共同组成发行版时，同时满足可适用的许可条件。
5. 本清单只记录工程层面的来源与归属，不替代正式法律意见。

最后更新：2026-12-25。
