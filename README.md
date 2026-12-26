<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-horizontal-white.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/logo-horizontal.svg">
    <img src="assets/brand/logo-horizontal.svg" alt="42ANS Workshop" width="320">
  </picture>
</p>

# Briscard

一款以拿破仑战争为题材的独立战棋。名称取自法语 *briscard*：行伍出身、经历过战阵的老兵。

当前仓库是可运行的网页 demo：一块 **16×16** 的棕色棋盘上，黑白各有一枚线列步兵。方格保持原 8×8 demo 的边长，视口一次显示 8×8 格；拖拽空白格、敌方棋子或滑动可平移视角，滚轮／触控板也能平移。每枚棋子右下角的抗性数字是一层随棋子移动的遮罩，透出底下一块静止的反相棋盘：黑格用浅格底色，白格用深格底色；移动跨格时，同一枚数字会沿格线自然换色。页面除棋盘、棋子、坐标与必需的 **42ANS Workshop** 品牌标识外不包含任何标题、按钮、棋谱或状态文字。

![Briscard 本地 demo：16×16 棋盘的初始视口显示 a–h、1–8；双方线列步兵位于 e2 与 e7，均未装弹，右下角各有抗性数字 20](docs/screenshots/demo.png)

## 棋盘、视角与坐标

- **16×16 世界**：列标为 `a`–`p`，行标为 `1`–`16`；初始视口显示左下的 `a`–`h`、`1`–`8`。方格边长与原 8×8 PC 页面一致，不随棋盘扩展而缩小。
- **平移视角**：在空白格或不可拖动己方棋子的格子上按住拖动即可平移；触摸屏滑动同理。滚轮和触控板按横纵方向平移，范围限制在 16×16 棋盘内。终局后仍可平移查看整个棋盘。
- **坐标标签**：行标固定在视口右上边缘、对齐各自的行；列标固定在视口下边缘、对齐各自的列。它们随棋盘平移而移动并在视口裁切，只显示完整落在视口内的标签，文字明暗随脚下方格切换。
- **尺寸比例**：行标、列标与抗性数字严格绑定方格边长。以原 8×8 PC 视图在 1280×800 下的 **83 px 方格**为基准：行列标字号 `12 px`、角内边距 `4 px`；抗性数字 `16 px`、右下内缩 `3.5 px`。所有尺寸按同一比例随方格缩放，不再使用独立的最小或最大字号。

## 当前规则

- **初始局面**：白方线列步兵在 `e2`，黑方线列步兵在 `e7`；双方初始均**无弹药**，因此贴图保持未上弹原样；白方先行，双方轮流行动。每枚棋子有稳定的 `id`、`side`、`square`、整数展示的 `resistance` 与 `ammo` 属性，初始抗性均为 `20`。
- **行动消耗回合**：移动、近战、开火或装弹都会消耗当前回合并把行动权交给对方，即使攻击未命中也是如此。
- **向上下左右移动 1 格**：只能走到相邻的空格；不能斜向移动，不能穿过或停在己方／敌方棋子上。棋子的抗性、弹药与身份随棋子保留。
- **斜向近战**：向左上、右上、左下、右下相邻的**敌子**发起强度 `X = 90` 的近战攻击；空斜格、己方斜格以及距离两格以上的目标都不是合法目标。正交相邻的敌子不能用近战。
- **远程开火**：仅在 `ammo = true` 时可用。向上下左右四个方向、距离 `1`–`5` 格内开火，每个方向只攻击路径上的**首个棋子**；若它恰好是敌子则成为目标，若它是己方棋子则挡住射线且不构成目标。强度按距离（由近到远）为 `85、65、45、25、5`。开火后无论是否命中都消耗弹药。没有弹药时不显示开火目标。
- **装弹**：仅在没有弹药时可用。先点击（或用键盘选中）己方棋子，再次点击该棋子本身即把装弹作为本回合行动；装弹后 `ammo = true`。有弹药时再次点击已选中的棋子只会取消选择。
- **远程伤害公式**：目标抗性为 `Y`、攻击强度为 `X` 时，被消灭概率为 `clamp((X - Y) / 100, 0, 1)`，即 `(X-Y)/100` 至多为 `1`、至少为 `0`。随机数 `r ∈ [0,1)` 满足 `r < 概率` 时命中；概率为 `0` 必不中，为 `1` 必中。
- **近战结算**：抗性为 `Y` 的防守棋子 A 受到抗性为 `Z` 的攻击棋子 B 发起的强度 `X = 90` 近战：
  1. A 先按 `clamp((X - Y) / 100, 0, 1)` 判定是否被消灭；若被消灭，A 移除，B 移动到 A 原来的格并保留自身抗性与弹药，不再进行反击判定。
  2. 若 A 未被消灭，B 按 `clamp(Y - Z, 0, 1)` 判定是否被反击消灭。当前需求给出的反击概率是直接的 `Y - Z`（只截断到 `[0,1]`，**没有再除以 100**），实现与测试均按此逐字公式。
  3. 若双方均未被消灭，则都留在原位，行动权仍交给对方。A 的弹药不因受击改变，B 的弹药不因近战改变。
- **终局**：使对方不再拥有任何线列步兵的一方获胜，棋盘停止接受行动但仍可平移。当前 demo 没有悔棋或重开按钮；刷新页面即可回到初始局面。

规则全部集中在 [`src/rules.ts`](src/rules.ts)。`legalActionsFrom` 按位置生成移动、近战、开火与装弹动作；`attemptAction(position, action, rng)` 负责概率结算并允许测试注入确定性随机源。视图只消费规则层生成的动作和事件。

## 交互与反馈

- **选择与提示**：点击己方棋子后，绿色圆点表示可移动的空格，绿色圆环表示可近战或开火的敌子目标；上一步的起点与终点保留浅绿色高亮，悬停合法目标有更深的绿色底。选中后点击无效空格会取消选择，点击另一枚己方棋子会切换选择。
- **拖拽棋子**：拥有行动权的己方棋子可直接拖到高亮目标上完成移动、近战或开火。拖动时原位保留 30% 透明度的残影，并有一个带相同抗性数字的拖动副本；落点非法时棋子留在原位。
- **鼠标、触摸与滚轮**：空白格或不可拖动的棋子可拖拽平移；滚轮／触控板按横向和纵向平移。平移不改变棋局状态，也不会影响正被选中的棋子。
- **键盘**：棋盘可通过 `Tab` 聚焦，方向键移动焦点并自动把该格平移到视口内，`Enter` 或空格执行选择、移动、攻击或装弹，`Esc` 取消选择。焦点所在格有白绿双色内框，视口也有外轮廓提示。
- **减少动效**：`prefers-reduced-motion: reduce` 生效时，位移、后坐力、装弹压实、受击淡出等动画直接跳到最终状态，但规则与回合结算不变。

## 燧发枪图层与动画

原始线列步兵贴图 `wI.svg` / `bI.svg` 保持原样；[`scripts/derive-line-infantry-layers.mjs`](scripts/derive-line-infantry-layers.mjs) 只切分图层，生成 `*-body.svg`（兵主体＋礼帽）与 `*-musket.svg`（仅燧发枪，紧画板便于自由旋转）。逐层署名见 [`public/assets/pieces/line-infantry/派生图层说明.md`](public/assets/pieces/line-infantry/派生图层说明.md)。姿态几何与关键帧在 [`src/musket-animation.ts`](src/musket-animation.ts)，以原始 45×51 画板单位定义；图中“兵中线偏右 5%／15%”按 45 单位画板宽度的 5%／15% 计算，纵向以兵主体外接框中心为基准。

- **未上弹**：枪保持原贴图位置与朝向（枪口向上、枪托向下，位于兵右侧上方），与原始合成 SVG 像素级对齐。
- **有弹药**：枪以自身外接框中心旋转为斜向 `45°`（枪口右上、枪托左下），中心位于兵主体中心、中线偏右 `5%`，覆盖在兵与礼帽之上。
- **开火动画**（总长 `470 ms`）：斜向有弹药姿态 → 旋转并平移到枪口指向开火方向、中心偏右 `15%`（`150 ms`）→ 整枪沿枪托方向后挫（`225 ms` 到峰值，后挫距离 `5.5` 画板单位）→ 快速弹回瞄准位（`310 ms`）→ 旋转平移回未上弹原姿态。被命中的目标在开火瞬间开始 `190 ms` 淡出。
- **上弹动画**（总长 `520 ms`）：未上弹原姿态 → 移动到正向（枪托向下）、枪中心落在兵中线（`140 ms`）→ 向下一缩 `4.5` 画板单位压实（`225 ms`）→ 弹回正向（`325 ms`）→ 平移旋转到斜向有弹药姿态。

## 本地运行

要求 Node.js 24 或更新版本、npm 11 或更新版本。

```sh
npm install
npm run dev
```

开发服务器默认运行在 <http://127.0.0.1:5183/>，只监听本机回环地址。

```sh
npm test        # 规则、概率、几何、标签比例与枪动画关键帧单元测试
npm run build   # 类型检查并生成 dist/
npm run preview # 以 http://127.0.0.1:4183/ 预览构建产物
```

## 技术说明

- Vite 8 + TypeScript 7，无运行时 npm 依赖。8×8 的 Chessground 无法表示 16×16 棋盘，因此本版移除了 Chessground，改用自有的 [`src/board-view.ts`](src/board-view.ts)：256 个真实方格、按坐标命中、点击选择、拖拽落子、上一步／选中／目标高亮、250 ms 单步滑动、平移与键盘焦点。
- 视口 `.board-frame` 仍按原 8×8 demo 的尺寸取宽：`min(100%, 可用高度, 800px)` 并对齐到整 8 设备像素；内部 16×16 世界 `.board-world` 为视口的两倍宽高，方格边长为视口宽度的 1/8，与原 8×8 页面所见一致。棕色棋盘由 [`src/board-surface.ts`](src/board-surface.ts) 在 1024² 画布上直接绘制 16×16 的 `#f0d9b5` / `#b58863` 色格，不再附带 8×8 位图。
- 棋子使用真实 DOM 节点：兵主体与礼帽作为底图，枪作为独立子层用 Web Animations API 按关键帧改变 `transform`。棋子位置用自身宽高的百分比平移，拖拽副本使用像素平移；抗性遮罩仍由 [`src/resistance-overlay.ts`](src/resistance-overlay.ts) 逐帧镜像真实棋子位置、透明度与字号。
- 抗性数字遮罩位于随世界一起平移的 SVG 中（`viewBox="0 0 16 16"`），下方是静止的反相棋盘 `<pattern>`，因此平移视角不会让数字与棋盘错位。数字是扁平实心 Roboto 粗体，无描边、阴影、渐变或底牌。按这一镂空配色，浅格上的深棕数字与深格上的浅米色数字对比度均约为 `2.29:1`，低于 [WCAG 2.2 SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) 对普通文字 `4.5:1` 的建议；这是为反相遮罩与棋盘整体气质保留的取舍。抗性同时写入棋盘的 `aria-label`，颜色不是唯一的信息编码。
- 标签参考比例集中在 [`src/label-metrics.ts`](src/label-metrics.ts) 并由单元测试锁定；CSS 坐标字号与内边距读取视口写入的 `--square-size`，抗性遮罩直接按实际方格像素计算。
- 没有后端、数据库、遥测或外部运行时资源。

## 42ANS Workshop 品牌

README 顶部的深浅双色横向标志与页面顶栏的正式标志来自 42ans 品牌 SVG 包，仅用于标识 **42ans／42ANS Workshop**。项目名称与仓库为 `briscard-chess`，品牌名称在界面中统一写作 **42ANS Workshop**。

名称、标志与商标权不随源代码的 AGPL 许可授予；品牌资源的来源与使用边界见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。

## 授权、署名与许可

- **Briscard 原创部分**：除文件或第三方素材另有说明外，本项目原创代码、文档与排版以 **GNU Affero General Public License v3.0 or later**（SPDX：`AGPL-3.0-or-later`）发布，完整条款见 [`LICENSE`](LICENSE)。
- **来自 42ans chess 的授权**：经 **42ans Workshop** 与 **图尔** 授权，`briscard-chess` 获准使用 42ans chess 的代码及线列步兵贴图。棋盘配色、几何、悬停与动效手感改写自 42ans chess 的 `board.css`、`styles.css`、`board-geometry.ts`、`fog-surface.ts` 与 `main.ts`，授权记录即本节。16×16 视图、战斗／弹药规则、平移与燧发枪动画为 Briscard 本版新增。字体与美术仍分别适用各自的上游许可，不会被重新授权。
- **线列步兵美术署名**（两枚正式 SVG 与从其切分的派生图层均为分层许可的合成作品，不是单一许可）：

  > 线列步兵美术署名<br>
  > 枪与帽子绘制：图尔原创，AGPL-3.0-or-later<br>
  > 兵主体绘制：Colin M.L. Burnett，GPLv2+

  枪与修复版羽饰礼帽图形 © 图尔，AGPL-3.0-or-later；普通兵路径来自 Lichess Cburnett，© Colin M.L. Burnett，GPLv2+。详细逐层说明随贴图保存在 [`public/assets/pieces/line-infantry/许可与署名.md`](public/assets/pieces/line-infantry/许可与署名.md) 与 [`派生图层说明.md`](public/assets/pieces/line-infantry/派生图层说明.md)，GPLv2 全文见 [`licenses/GPL-2.0.txt`](licenses/GPL-2.0.txt)。
- **AGPLv3 网络条款**：修改并通过网络向用户提供 Briscard 时，应向这些用户提供对应版本的完整源码；再次分发时保留署名、许可文本与第三方声明。

完整第三方清单、版权归属与许可文本索引见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。本 README 的说明不构成法律意见。

## 目录结构

```text
.
├── assets/brand/                  README 用深浅双色 42ANS Workshop 标志
├── public/assets/
│   ├── 42ans-logo-horizontal.svg  页面品牌标志
│   ├── 42ans-mark.svg             站点图标
│   └── pieces/line-infantry/      原始 wI/bI.svg、切分的 body/musket SVG 与逐层许可说明
├── public/fonts/                  Noto Sans、Roboto（Apache-2.0）
├── licenses/                      GPL-2.0、Lila 说明与上游许可文本
├── scripts/
│   └── derive-line-infantry-layers.mjs  从原始 SVG 原样切分兵体与枪图层
├── src/
│   ├── rules.ts                   16×16 初始局面、动作、概率结算与终局
│   ├── musket-animation.ts        枪姿态、位置、旋转与开火／装弹关键帧
│   ├── label-metrics.ts           行列标与抗性数字的方格比例基准
│   ├── board-view.ts              16×16 棋盘 DOM、拖拽、平移、键盘与动作动画
│   ├── main.ts                    回合编排、选择、装弹点击、逐帧同步与无障碍标签
│   ├── resistance-overlay.ts      抗性数字遮罩与棋子逐帧同步
│   ├── board-geometry.ts          设备像素对齐与 16×16 指针命中
│   ├── board-surface.ts           16×16 棕色棋盘画布
│   ├── board.css                  棋盘、坐标、棋子与枪图层样式
│   └── styles.css                 极简页面、视口与品牌顶栏
├── tests/                         规则、几何、标签比例与枪动画测试
├── LICENSE                        AGPL-3.0-or-later 全文
└── THIRD_PARTY_NOTICES.md         第三方许可与归属
```
