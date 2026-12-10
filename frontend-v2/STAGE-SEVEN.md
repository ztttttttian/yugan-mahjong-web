# 第七阶段 · 余干麻将博弈算法实验室

从 [新版首页](http://localhost:5174/#/home) 点「算法实验室」，或直接打开 [#/algorithm](http://localhost:5174/#/algorithm)。六个模块提供可点选的算法流程、胡牌判定、分路径向听及逐牌进张、候选排序、AI 批量对照和性能测量。手牌实验及批量运行使用独立 Worker，教学、正式对局和历史存储各保留原命名空间。

## Git 基线与依赖

开发开始于 `feature/frontend-experience` 的 `315e65d`，与本地远程跟踪引用相比为 0/0，暂存区为空。第六阶段源码、报告和证据仍在工作树中，已备份至 `artifacts/stage-seven-baseline/`。旧版及规则引擎与 HEAD 对照无差异。第五阶段以前已提交，第六、七阶段保留在本地工作树。

本地 npm 锁定 Apache ECharts 6.1.0，许可证为 Apache-2.0。Vue 组件直接使用其原生 API，注册 Bar、Line、Grid、Title、Legend、Tooltip、Aria 和 CanvasRenderer。Router 先懒加载实验室，进入需要图表的模块后加载组件和渲染依赖。ResizeObserver 随容器更新，卸载时断开并 dispose。Vite 排除证据目录的文件监听，避免 Edge 写入 Windows 临时下载时中断 5174。 [版本](https://github.com/apache/echarts/releases/tag/6.1.0) · [按需导入](https://echarts.apache.org/handbook/en/basics/import/) · [图表容器与销毁](https://echarts.apache.org/handbook/en/concepts/chart-size/)

## 实际算法扫描

| 源码 | 输入、过程与输出 | 实验页面用途 |
| --- | --- | --- |
| `web/src/engine/tiles.js`、`game.js` | 34 个牌种、每种 4 个不同实体。座位、宝、暗手、牌墙、公开牌河和副露、响应状态及账本组成权威状态。 | 编辑器给合法实验牌分配独立实体，检查每种四张及牌组所需张数。 |
| `wall.js`、`random.js` | 固定种子产生可复现洗牌和掷骰，真实发牌、开宝、摸牌与补牌由规则控制。 | 批量运行从独立新局开始，使用原规则和随机序列。 |
| `game.js` 的 `legalActions`、`responseOptions`、`dispatch` | 根据操作阶段、座位和真实胡牌生成动作。完成响应、结算、积分、规则流局以及合法性校验。 | 仅提交来自真实引擎的动作。超过实验步数上限列为异常。 |
| `hu.js` 的 `splitGroups`、`standardPattern`、`evaluateHand` | 普通胡和碰碰胡按面子与对子递归回溯。先试本牌，再在需要时用宝。返回真实组、原实体、目标牌种与底分，模式间按真实收益排序。 | 展示所有接口返回的实际判定及宝替代，不复算或伪造递归轨迹。 |
| `hu.js` 的 `scatteredNatural`、`scatteredPattern` | 十三烂与七星十三烂检查不同字牌、同门间隔及唯一性，预枚举合法数牌组合，按约束使用宝。 | 用散牌结构展示结果。 |
| `ai.js` 的 `suitStates`、`standardShanten` | 递归按花色求可留面子、搭子和对子，合并时去除劣态。普通含宝值包括源码的启发式估计。 | 普通路径独立呈现。 |
| `tripletsShanten`、`scatteredShanten`、`routeShanten` | 全刻按牌种、已完成组数和将数进行动态规划，十三烂按合法组合保留估值。存在吃时禁用全刻，有副露时禁用十三烂。读取三路中用于候选排序的最小值。 | 提供三路及修改前后的分项估计。 |
| `visibleCounts`、内部 `quality`、`rankDiscards` | 通过可见计数对每种可能摸牌计算改善或成胡，得到实际余张总估计与候选得分。 | 复用第五阶段排序，逐种探测调用真实公开估值和判胡，并同真实总张数交叉校验。 |
| `ai.js` 的 `chooseAction` | 先选合法胡及亮四宝，再按当前阶段评价弃牌、杠或响应。挑战采用最高评分，休闲在受限候选池中抽样。响应阈值分别为 1.5 与 7。 | 独立手牌对照和批量座位调度共用同一接口。 |
| `scoring.js`、`public-feedback.js`、`scripts/simulate.js` | 引擎真实转账、回放公开反馈及原始 A/B 运行方法。 | 统计胡家、积分与已成立副露，固定种子与仓库原模拟器对照。 |

手牌允许调整本家暗手、合法明副露、自己暗杠、宝及公开弃牌。宝对应的指示牌占用一个实际牌种配额。为可见盘面构造而分配的实体不包含正式对局的牌墙顺序或对手暗手。示例包含普通白板替代、碰碰胡、七星十三烂、同向听异余张、吃牌和公开三副露影响。在仅允许弃牌的含宝示例中，实测休闲选五条，挑战选一条。 [六组输入与真实候选结果](evidence/stage-seven/hand-samples.json)

源码评分为 `−100 × 向听 + 0.7 × 有效余张`。弃宝时加入 `飞宝奖励增量 × 向听权重 × 0.15`，增量仅在计数小于四时有效，权重按 0、1、其他向听分别取 0.3、0.1、0.015。再加 `对手至少三组副露的人数 × 暗手外已见同种牌数 × 0.2`。该安全性因素是启发项。候选按总分降序、同分按牌种编号升序。接口未返回逐项评分，界面只显示真实总分和源码口径。切换候选和图表同步选中，进张柱可查看实际摸入后的倾向及牌面。

## 三百局策略对照

固定根种子 `stage-seven-fixed`，引擎版本 `315e65d`，环境为 Windows、Node v24.19.0、Intel Core i5-13500HX。两组纯策略各用后缀 0–99，共 100 个不同开局。混合组使用后缀 0–24，每种子轮换 4 个挑战座位，共 100 局。每个种子组的庄家由真实引擎决定，四次轮换使挑战策略在该组恰好坐庄一次。双挑战模式还支持六种座位配对，但这批正式实验未运行双挑战。后续打法分歧会改变摸牌序列。

| 实验 | 自然终局 / 流局 / 异常 | 平均提交动作 | 运行秒数 |
| --- | ---: | ---: | ---: |
| 四休闲 | 100 / 0 / 0 | 123.91 | 71.12 |
| 四挑战 | 100 / 0 / 0 | 118.25 | 66.06 |
| 轮换一挑战对三休闲 | 100 / 0 / 0 | 143.10 | 77.39 |

| 场景与策略 | 胡牌人次 / 参赛人次 | 每人次净分 | 计时调用数 | 均值 / 中位数 / P95 |
| --- | ---: | ---: | ---: | ---: |
| 四休闲的休闲 | 100 / 400 | 0 | 3074 | 19.466 / 24.733 / 36.999 ms |
| 四挑战的挑战 | 100 / 400 | 0 | 2958 | 18.685 / 23.574 / 36.507 ms |
| 混合组休闲 | 72 / 300 | −0.08 | 2620 | 18.677 / 22.851 / 37.064 ms |
| 混合组挑战 | 28 / 100 | +0.24 | 865 | 17.531 / 20.308 / 36.454 ms |

同策略组的净分总和为零。混合组休闲净分 −24、挑战 +24。挑战以整局为分母获得 28/100 策略胜局，休闲 72/100，个人胜率分别为 28% 和 24%。以同种子四局为一个组，4 个百分点差异的描述性成组 t 区间约 −6.0 至 +14.0 个百分点。现有样本不足以确认稳定优势。本批未出现流局、弃宝或亮四宝，界面按零次展示。所有单局结果保留原始种子、座位、积分和动作统计，可复算分布。

批量执行复用 `SYSTEM → getPlayerView → chooseAction → dispatch` 的原模拟流程，只在调度器中按座位传入难度。自动过牌和系统动作不计为 AI 决策。均值按实际策略调用计，中位数为居中样本，P95 取最近秩。已碰后补杠同时计一次实际成立的碰和补杠。弃宝统计真实弃宝事件，与飞宝奖励账本独立。各组测试并行，耗时受运行负载影响。

网页版支持 1–500 局，暂停/继续/取消在局间确认，取消保留已完成数据。记录可查看、重新运行、删除或导入，保存数量和体积有界。CSV 含 UTF‑8 BOM，含汇总和逐局两份，JSON 包含完整实验配置、真实原始局结果和统计，图表 PNG 通过 ECharts 直接导出。

- 四休闲 [JSON](evidence/stage-seven/casual.json) · [汇总 CSV](evidence/stage-seven/casual-summary.csv) · [逐局 CSV](evidence/stage-seven/casual-rounds.csv)
- 四挑战 [JSON](evidence/stage-seven/challenge.json) · [汇总 CSV](evidence/stage-seven/challenge-summary.csv) · [逐局 CSV](evidence/stage-seven/challenge-rounds.csv)
- 混合 [JSON](evidence/stage-seven/mixed.json) · [汇总 CSV](evidence/stage-seven/mixed-summary.csv) · [逐局 CSV](evidence/stage-seven/mixed-rounds.csv) · [种子组差异](evidence/stage-seven/seed-block-comparison.json)

复现命令示例，从仓库根目录运行。

```powershell
node frontend-v2/scripts/lab-batch.mjs mixed 100 stage-seven-fixed frontend-v2/evidence/stage-seven/mixed-rerun.json
```

## 性能、复杂度及待接接口

普通胡按待配面子数递归，时间取决于访问的不同计数状态及每个状态的候选分支，栈受面子数限制。普通向听合并每门合法状态并淘汰劣状态。全刻按 34 种牌和有限组数推进动态规划，两个层次状态缓存可复用。散牌主要遍历预枚举的分花色组合及字牌余量。令可弃种数为 D、牌种数为 T，候选评估至多执行 D×T 次假设摸入再排序，单次评价的成本来自实际的向听或胡牌求解。当前牌种和手牌上限固定。

实际缓存包括 `patternCache` 上限 2400、`suitCache` 上限 18000、`routeCache` 上限 9000，以及单次胡牌分组的递归备忘。首轮与 25 次重复计时检查结果一致，含运行时热身和缓存共同影响。Node 样本首轮排序 132.516 ms、重复中位 1.624 ms；分路径首轮 10.662 ms、重复中位 0.011 ms。浏览器时间独立记录，极快操作可能落在计时器分辨率以内。 [Node 实测](evidence/stage-seven/benchmark-node.json) · [浏览器性能实拍](evidence/stage-seven/browser-verified/performance.png)

成员 B 可提供以下最小结构。候选 `effectiveTiles[{type, remaining, before, after, route}]`、`scoreParts[{key, value, inputs}]`、可选的 `trace[{state, branch, outcome}]`，以及明确作用域的 `cacheStats`。第八阶段可接入公开的 `roundId/revision/seat/legal/chosen/candidateSummary`，复用已提交动作和正式存档，不用用实验绘图区推断真实对局的内部决策。

## 浏览器验收和文件范围

- 新版 Node 34/34，旧版 Node 91/91。正式游戏休闲和挑战各自然终局，结算比分分别为 `[-2,5,-1,-2]` 与 `[-2,8,-2,-4]`，验证了智能提示、存档重进、刷新、WebGL 恢复、下局、34 张图册及独立原型。 [正式回归](evidence/stage-seven/formal-final/browser-results.json)
- 实验室 Edge 实测 1920×1080、1440×900、1366×768、1024×768、768×1024、390×844、844×390。检查编辑、暂停继续、取消、图表销毁、关闭返回、真实数据导入、PNG/CSV/JSON 下载。用独立浏览器配置中的有效游戏存档做逐字节比较。 [浏览器报告](evidence/stage-seven/browser-verified/browser-results.json)
- Vite 生产构建成功，实验室及 Worker 在仓库静态子路径上实际加载。本地 5174 和 5173 返回 HTTP 200，一键启动脚本复用新版服务。 `git diff --check` 通过。 [生产路径实拍](evidence/stage-seven/static/static-discard.png)
- [实验室首页](evidence/stage-seven/browser-verified/overview.png) · [调用节点](evidence/stage-seven/browser-verified/algorithm-flow.png) · [普通胡](evidence/stage-seven/browser-verified/hu-ordinary.png) · [特殊胡](evidence/stage-seven/browser-verified/hu-special.png) · [编辑](evidence/stage-seven/browser-verified/hand-editor.png) · [向听与进张](evidence/stage-seven/browser-verified/effective-tiles.png) · [候选与评分](evidence/stage-seven/browser-verified/discard-ranking.png) · [评分解释](evidence/stage-seven/browser-verified/real-scoring.png)
- [参数](evidence/stage-seven/browser-verified/batch-parameters.png) · [实际运行](evidence/stage-seven/browser-verified/batch-running.png) · [百局胜率](evidence/stage-seven/browser-verified/mixed-100-rates.png) · [百局累计积分](evidence/stage-seven/browser-verified/mixed-100-points.png) · [决策耗时](evidence/stage-seven/browser-verified/batch-timing.png) · [复杂度](evidence/stage-seven/browser-verified/complexity.png) · [导出](evidence/stage-seven/browser-verified/data-export.png) · [手机](evidence/stage-seven/browser-verified/viewport-390x844.png) · [现场实验录屏](evidence/stage-seven/browser-verified/algorithm-experiment.mp4)

旧版 Edge 浏览器复测再次在 checkDepth 的 768px 断言遇到既有牌列与局况文字重叠。实验室测试为桌面 Edge 的响应式模拟，未测手机真机。无正式实验流程的公开部署。

本轮新增 `src/lab/`、`src/components/lab/`、`src/views/AlgorithmView.vue`、`algorithm.css`、`scripts/lab-batch.mjs`、`tests/lab.test.mjs`、`tests/stage-seven-browser.mjs` 和本报告及证据。更新首页及路由、旧引擎适配入口、Vite、npm 锁文件和浏览器测试入口。各项改动限于新版目录。成员 B 负责原有核心算法，成员 A 负责实验适配、指标解释和可交互图表。尚未自动提交、推送或合并。
