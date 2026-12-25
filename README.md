<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-horizontal-white.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/logo-horizontal.svg">
    <img src="assets/brand/logo-horizontal.svg" alt="42ANS Workshop" width="320">
  </picture>
</p>

# Briscard

一款以拿破仑战争为题材的独立战棋。名称取自法语 *briscard*：行伍出身、经历过战阵的老兵。

当前仓库是第一个可运行的网页 demo：一块仿照 42ans chess 视觉与交互的 8×8 棋盘，上面只有黑白各一枚线列步兵，每枚棋子右下角带一个深胡桃色的小底牌，牌内是暖象牙白的抗性数字。页面除棋盘、棋子及必需的 **42ANS Workshop** 品牌标识外不包含任何标题、按钮、棋谱或状态文字。

![Briscard 本地 demo：初始棋盘上双方棋子右下角各有一个深胡桃色小圆牌，内含暖象牙白的抗性数字 20](docs/screenshots/demo.png)

## 当前规则

- **初始局面**：白方线列步兵在 `e2`，黑方线列步兵在 `e7`；白方先行，双方轮流行动。
- **横竖移动**：线列步兵可以沿所在的横线或竖线移动到任意数量的空格，途中不能越过任何棋子。非相邻的敌子会挡住去路，但不能被直接吃掉。
- **八向吃子**：可以吃掉紧邻的上、下、左、右及四个斜角共八个方向上的敌子；吃子只走一格，落到敌子所在格并将其移除。不能斜向滑行，也不能隔着格子吃子。
- **抗性**：每枚线列步兵各有一个 `resistance` 数字属性，目前双方均为 `20`。该数字显示在棋子所在格右下角的深胡桃色扁圆小牌内，字色为暖象牙白，属于棋子本身：选中、点击走子、滑动动画、拖动残影与吃子淡出时都随棋子一起移动。当前只做属性记录与展示，尚未参与吃子判定、伤害或属性变化。
- **交互**：点击己方棋子后，绿色圆点表示可移动的空格，绿色圆环表示相邻的可吃敌子；也可直接拖动棋子。上一步的起点与终点保留浅绿色高亮，悬停合法落点有更深的绿色底。选中己方棋子后点击其他空格可取消选择。
- **终局**：吃掉对方最后一枚线列步兵后对局结束，棋盘不再响应选子。当前 demo 没有悔棋或重开按钮；刷新页面即可回到初始局面。

规则全部集中在 [`src/rules.ts`](src/rules.ts)，界面只读取由它生成的 `movable.dests`。后续调整距离、增加兵种或改变初始布局时，不需要改动棋盘渲染。

## 本地运行

要求 Node.js 24 或更新版本、npm 11 或更新版本。

```sh
npm install
npm run dev
```

开发服务器默认运行在 <http://127.0.0.1:5183/>，只监听本机回环地址。

```sh
npm test        # 规则与棋盘几何单元测试
npm run build   # 类型检查并生成 dist/
npm run preview # 以 http://127.0.0.1:4183/ 预览构建产物
```

## 技术说明

- Vite 8 + TypeScript，棋盘交互使用固定版本的 `@lichess-org/chessground` 10.5.0（GPL-3.0-or-later）。
- 棋盘采用 42ans chess 的棕色纹理、内嵌坐标、绿色选中/上一步/落点样式；拖拽、点击与 250 ms 滑动动画由 Chessground 处理，并遵循 `prefers-reduced-motion`。
- Chessground 只认识六种标准棋子，因此规则层把线列步兵投影为标准兵 `P` / `p`，视图在真实动画节点上标记 `is-line-infantry`，再由 CSS 换成黑白线列步兵矢量贴图。原画板为 45×51，兵主体保持原尺寸，帽子和火枪按原比例向上伸出格子且不被裁切。
- 抗性保存在 `LineInfantry.resistance` 中，普通移动与吃子都会把走子方的抗性带到新格。视图把该值写到棋子的 `data-resistance`，由 `::after` 伪元素在格子右下角绘制。配色不再把高饱和数字直接压在明暗变化的棋盘上，而是采用 [Material Design 3 color roles](https://m3.material.io/styles/color/roles) 常见的“前景与容器成对取色”思路：纯色深胡桃小牌 `#2b1e17` 承载暖象牙白数字 `#fff0d2`，小牌为扁平实心圆角，文字、底板均无描边、无阴影、无渐变。数字对底牌约为 `14.33:1`；底牌对浅格 `#f0d9b5`、深格 `#b58863` 分别约为 `11.76:1`、`5.12:1`，因此数字在两种格色和选中高亮上都能保持清楚而不刺眼，并满足 [WCAG 2.2 SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) 普通文字 `4.5:1` 的要求。
- 画布、棋盘、棋子与指针命中使用同一块按设备像素对齐的方形区域；悬停高亮通过 Chessground 自己的 `getKeyAtDomPos` 计算。没有后端、数据库、遥测或外部运行时资源。

## 42ANS Workshop 品牌

README 顶部的深浅双色横向标志与页面顶栏的正式标志来自 42ans 品牌 SVG 包，仅用于标识 **42ans／42ANS Workshop**。项目名称与仓库为 `briscard-chess`，品牌名称在界面中统一写作 **42ANS Workshop**。

名称、标志与商标权不随源代码的 AGPL 许可授予；品牌资源的来源与使用边界见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。

## 授权、署名与许可

- **Briscard 原创部分**：除文件或第三方素材另有说明外，本项目原创代码、文档与排版以 **GNU Affero General Public License v3.0 or later**（SPDX：`AGPL-3.0-or-later`）发布，完整条款见 [`LICENSE`](LICENSE)。
- **来自 42ans chess 的授权**：经 **42ans Workshop** 与 **图尔** 授权，`briscard-chess` 获准使用 42ans chess 的代码及线列步兵贴图。棋盘样式、几何与交互接线改写自 42ans chess 的 `board.css`、`styles.css`、`board-geometry.ts`、`fog-surface.ts` 与 `main.ts`，授权记录即本节。原项目中的 Chessground、Stockfish、Chess.js、字体和美术仍分别适用各自的上游许可，不会被重新授权。
- **线列步兵美术署名**（两枚正式 SVG 为分层许可的合成作品，不是单一许可）：

  > 线列步兵美术署名<br>
  > 枪与帽子绘制：图尔原创，AGPL-3.0-or-later<br>
  > 兵主体绘制：Colin M.L. Burnett，GPLv2+

  枪与修复版羽饰礼帽图形 © 图尔，AGPL-3.0-or-later；普通兵路径来自 Lichess Cburnett，© Colin M.L. Burnett，GPLv2+。详细逐层说明随贴图保存在 [`public/assets/pieces/line-infantry/许可与署名.md`](public/assets/pieces/line-infantry/许可与署名.md)，GPLv2 全文见 [`licenses/GPL-2.0.txt`](licenses/GPL-2.0.txt)。
- **AGPLv3 网络条款**：修改并通过网络向用户提供 Briscard 时，应向这些用户提供对应版本的完整源码；再次分发时保留署名、许可文本与第三方声明。

完整第三方清单、版权归属与许可文本索引见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。本 README 的说明不构成法律意见。

## 目录结构

```text
.
├── assets/brand/                  README 用深浅双色 42ANS Workshop 标志
├── public/assets/
│   ├── 42ans-logo-horizontal.svg  页面品牌标志
│   ├── 42ans-mark.svg             站点图标
│   ├── boards/brown.png           棕色棋盘纹理
│   └── pieces/line-infantry/      wI.svg、bI.svg 与分层许可说明
├── public/fonts/                  Noto Sans、Roboto（Apache-2.0）
├── licenses/                      GPL-2.0、Chessground 与上游说明
├── src/
│   ├── rules.ts                   初始局面、合法着法、吃子、终局与 FEN
│   ├── main.ts                    棋盘初始化、点击/拖拽、动画、悬停与无障碍标签
│   ├── board-geometry.ts          像素对齐与指针命中
│   ├── board-surface.ts           画布棋盘纹理
│   ├── board.css                  棋盘与线列步兵贴图
│   └── styles.css                 极简页面与品牌顶栏
├── tests/                         规则与几何测试
├── LICENSE                        AGPL-3.0-or-later 全文
└── THIRD_PARTY_NOTICES.md         第三方许可与归属
```
