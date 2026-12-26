# Briscard 第三方组件、美术与品牌声明

本仓库的名称是 `briscard-chess`。除非文件自身另有说明，本仓库作者自写或修改的原创部分以 **AGPL-3.0-or-later** 提供，全文见根目录 [LICENSE](LICENSE)。第三方组件继续适用原许可；本清单用于保留归属与许可信息，不构成法律意见。

## 1. 获授权使用的 42ans chess 内容

经 **42ans Workshop** 与 **图尔** 授权，`briscard-chess` 获准使用 42ans chess 的代码及线列步兵贴图。授权记录见 [README](README.md)。以下文件据此改写或原样搬运，同时保留各上游第三方原有的署名和许可：

| Briscard 中的内容 | 与 42ans chess 的关系 | 性质 |
| --- | --- | --- |
| `src/board-geometry.ts`、`tests/board-geometry.test.mjs` | 改写自 `src/board-geometry.ts` 与对应测试，命中与对齐扩展到 16×16 世界／8×8 视口 | AGPL-3.0-or-later |
| `src/board-surface.ts` | 从 `src/fog-surface.ts` 的棕色棋盘绘制部分精简，改为在画布上直接绘制 16×16 格 | AGPL-3.0-or-later；棋盘棕色调色参考仍见第 3 节 |
| `src/board.css`、`src/styles.css` | 改写自同名样式文件，保留棕色棋盘、极简页面、坐标与绿色高亮气质，并新增视口平移、键盘焦点与枪图层样式 | AGPL-3.0-or-later |
| `src/main.ts` | 在 42ans chess 接线思路上重写为 Briscard 的 16×16 交互、弹药／装弹、战斗回合与逐帧同步；不再使用 Chessground | AGPL-3.0-or-later |
| `public/assets/pieces/line-infantry/wI.svg`、`bI.svg`、`许可与署名.md` | 从 42ans chess 已实装的修复版羽饰礼帽线列步兵资产原样复制，Briscard 未改动 | 分层许可：枪与帽子 AGPL-3.0-or-later；兵主体 GPLv2+ |
| `public/assets/42ans-logo-horizontal.svg`、`public/assets/42ans-mark.svg`、`assets/brand/logo-horizontal*.svg` | 42ans 品牌 SVG 包原样复制 | 仅用于标识 42ans／42ANS Workshop，不属 AGPL 版权许可范围 |

以下为本版 Briscard 的自有新实现，不声称来自 42ans chess 源码；交互手感与视觉语言沿用其棋盘风格：

- `src/board-view.ts`：16×16 DOM 棋盘、选择、拖拽、平移、键盘与动作动画；
- `src/rules.ts`、`tests/rules.test.mjs`：16×16 移动、近战、远程、弹药、装填、概率与终局；
- `src/musket-animation.ts`、`tests/musket-animation.test.mjs`：枪层姿态与开火／装弹关键帧；
- `src/label-metrics.ts`、`tests/label-metrics.test.mjs`：行列标与抗性数字的比例基准；
- `scripts/derive-line-infantry-layers.mjs` 与由它切分出的 `*-body.svg`、`*-musket.svg`：只切分经授权的原始美术，不重绘路径。

42ans chess 中的 Stockfish、Chess.js、AI、战争迷雾、棋谱和部署代码没有被复制到 Briscard。旧版 demo 曾以 GPL-3.0-or-later 使用 `@lichess-org/chessground` 10.5.0；16×16 版本已移除该依赖、其运行代码与随附许可副本，本发行版不再包含 Chessground。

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

**Briscard 派生动画图层**：`wI-body.svg`、`bI-body.svg` 是移除了枪层的兵主体＋礼帽版本，保持 45×51 原画板；`wI-musket.svg`、`bI-musket.svg` 是仅保留枪层的版本，并把画板收紧密到枪外接框 `28.6 -4.85 6.23 45.36` 以避免旋转裁切。四份文件均由 [`scripts/derive-line-infantry-layers.mjs`](scripts/derive-line-infantry-layers.mjs) 从对应原始 SVG 原样切分，没有重绘、改色或改变路径；其分层许可与原始作品一致：枪 © 图尔 AGPL-3.0-or-later，兵主体 © Colin M.L. Burnett GPLv2+。运行时的枪姿态、比例和关键帧是 Briscard 为本次需求自制的动画逻辑，不改变枪图形本身的作者与许可。详见 [public/assets/pieces/line-infantry/派生图层说明.md](public/assets/pieces/line-infantry/派生图层说明.md)。

图尔的 AGPL 授权只覆盖其原创的枪图形与帽子图形，不改变兵主体的 GPLv2+ 许可，也不表示兵主体是 42ANS Workshop、42ans 或图尔的原创作品。不得把整份合成 SVG 或其派生图层标成纯 AGPL、纯 GPLv2+ 或 CC BY-SA。逐层细节见 [public/assets/pieces/line-infantry/许可与署名.md](public/assets/pieces/line-infantry/许可与署名.md)。

Cburnett 的 GPLv2+ 归属可参见 Lichess `lila` 的 [COPYING.md](https://github.com/lichess-org/lila/blob/master/COPYING.md) 与随仓库留档的 [licenses/LILA-COPYING.md](licenses/LILA-COPYING.md)。

## 3. 棋盘配色、字体与开发工具

| 组件 | 使用位置 | 作者 / 来源 | 许可 | 随附文本或来源 |
| --- | --- | --- | --- | --- |
| 棕色棋盘色调参考（`#f0d9b5` / `#b58863`） | `src/board-surface.ts` 在运行时绘制 16×16 色格；`src/board.css` 沿用同一组深浅色与绿色高亮 | Lichess `lila` 的 brown 主题参考 | **AGPLv3+**（参考归属） | [licenses/LILA-COPYING.md](licenses/LILA-COPYING.md) · 全文 [LICENSE](LICENSE)。不再随仓库分发原 8×8 `brown.png` 位图 |
| Noto Sans、Roboto（`public/fonts/*.woff2`） | 棋盘坐标字体及字体栈；页面可见文字仅棋盘坐标 | Google / Noto Sans 作者；Christian Robertson | **Apache-2.0** | [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt) |

棋盘样式层与交互外观参考了 lila 的 2D 主题颜色值；Briscard 不包含 Lichess 的商标、图标字体、对局界面、引擎或服务端代码。16×16 的 DOM 棋盘实现、平移坐标系统与动作动画为 Briscard 自写，不含 Chessground 源码。

## 4. 42ANS Workshop 品牌标识

`public/assets/42ans-logo-horizontal.svg`、`public/assets/42ans-mark.svg`、`assets/brand/logo-horizontal.svg` 与 `assets/brand/logo-horizontal-white.svg` 来自 42ans 品牌 SVG 包，作为 42ANS Workshop 的正式品牌标识使用：

- 页面顶栏显示横向标准标志，浏览器标签页图标使用小尺寸实心标志；
- README 顶部在浅色主题显示标准标志、深色主题显示反白标志；
- 标志文件中的名称、图形和商标权不因本仓库采用 AGPL 而授予；不得用它们暗示由 42ans 官方运营 Briscard 站点或为其背书；
- 本仓库不是 Lichess 官方项目，也不是 Stockfish、Chessground 或 42ans chess 的官方仓库。

## 5. 构建期开发依赖

运行时没有 npm 依赖，也不加载任何外部 CDN 资源；页面只使用仓库内的脚本、字体、SVG 图层与品牌标志。Vite、TypeScript 及其传递依赖仅在开发、类型检查与构建期间使用，不随网页运行时代码再分发；对应许可以其 npm 包内的声明为准。

## 6. 发布与修改提示

1. 保留根目录 `LICENSE`、本清单、`licenses/`、线列步兵 `许可与署名.md`、`派生图层说明.md` 以及原始与派生 SVG 的层内署名。
2. 修改 42ans 来源代码或经授权美术后仍按原分层许可提供对应源码／素材；通过网站或网络向用户提供修改版时，同时履行 AGPLv3 第 13 节的源码提供义务。
3. 修改枪或帽子图形时保留“图尔”署名、许可及修改说明；不要误写为 42ANS Workshop 或 Colin M.L. Burnett 原创。若重新切分图层，请同步更新生成脚本与派生说明。
4. 不要把第三方美术整份重新标注为 AGPL 或 GPL。它们各自保留原许可；与 AGPL 代码共同组成发行版时，同时满足可适用的许可条件。
5. 本清单只记录工程层面的来源与归属，不替代正式法律意见。

最后更新：2026-12-26。
