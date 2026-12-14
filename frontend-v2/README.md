# 临桌 · 余干麻将三维前端

余干麻将课程项目的新版前端。Vue 3、Pinia 和 Vue Router 管理界面与状态，Three.js 和 GSAP 绘制三维牌桌与动画，ECharts 和 Web Worker 支撑算法实验及复盘分析。新版使用独立的规则入口和四种算法实现，保留旧版页面及其规则文件。

## 本地运行

需要 Node.js 20.19+（20.x）或 22.12+，以及 npm。封存验证使用 Node.js 24.19.0 和 npm 11.17.0。

Windows 双击项目根目录的 `启动新版网页.bat`。脚本检查环境、按需安装依赖并启动或复用 [新版 5174](http://localhost:5174/#/home)。启动新服务时保留运行窗口。也可手动启动：

```powershell
cd frontend-v2
npm.cmd ci
npm.cmd run dev
```

旧版可在项目根目录双击 `启动网页.bat`，或执行 `npm.cmd run dev`，然后访问 [旧版 5173](http://localhost:5173/)。

## 页面入口

| 路由 | 功能 |
| --- | --- |
| `#/home`、`#/setup` | 首页、开局设置、继续存档 |
| `#/game` | 正式三维对局，包含休闲与挑战 AI、智能出牌提示和真实结算 |
| `#/rules` | 15 课交互式玩法教学 |
| `#/algorithm` | 六个算法模块，支持编辑手牌、批量博弈和导出 |
| `#/history`、`#/review?id=…` | 对局历史、结算、棋谱导入导出和三维逐步复盘 |
| `#/tiles`、`#/prototype` | 34 种牌面图册、独立三维原型 |

音乐、动作音效和中文语音可独立调整。浏览器通常需要一次用户交互才能播放。自然录音放到 `public/audio/voice/zh-CN/`，按清单命名后刷新。当前版本尚未附正式中文录音。 [配音文件清单](public/audio/voice/zh-CN/README.md) · [音频来源](STAGE-NINE.md)

## 构建与测试

在 `frontend-v2/` 执行 `npm.cmd run build`，输出到 `dist/`。通过 HTTP 静态服务器访问。Vite 使用相对资源路径，Vue Router 使用 Hash 路由，已在 `/yugan-mahjong-web/` 子路径验证资源和复盘加载。

```powershell
# 在仓库根目录执行，浏览器回归需新版服务已运行
node --test frontend-v2/tests/*.test.mjs
npm.cmd test
npm.cmd --prefix frontend-v2 run test:browser -- evidence/local-regression
```

封存基线为新版 Node 42/42、旧版 Node 91/91。新版七种模拟视口、休闲和挑战自然终局、生产构建和静态子路径通过。手机真机未测，SwiftShader 开局仍卡顿。旧版仍记录 768px 局况文字与牌列重叠，发牌动画断言在工作树和封存前 `HEAD` 独立快照均复现，预期四个飞行牌背节点、实际零个。 [第十阶段回归记录](STAGE-TEN.md) · [最终交接](FINAL-HANDOFF.md)

## 公开发布条件

本地稳定版使用 16 张 PNG 和 18 张 SVG。16 张 PNG 及参考图的公开再分发许可待确认，项目合成音乐和音效也需核实分发权限。公开部署前核对许可及 Git 历史，并用合规资源从干净副本验证。 [资源与发布清单](FINAL-HANDOFF.md)

## 开局算法选择与恢复记录

新版入口仍为项目根目录的 `启动新版网页.bat`，或 [开局设置](http://localhost:5174/#/setup)。在“电脑打法”上方选择规则、MCTS 搜索树、神经网络或三者结合。算法选择独立于休闲/挑战打法和出牌节奏，写入个人设置和当前牌局，刷新后保留。

四种模式分别执行规则评分、UCT MCTS、训练后 MLP 推理及规则/网络/PUCT 融合；实际运行记录保留 `algorithm` 和搜索、网络推理等诊断。Worker 计算可以取消，过期回合的结果不允许提交。模型为 162 → 32 → 16 → 1，训练样本 12656，保留原始权重和验证指标。

本次从目录中仍完整的已验证生产构建恢复缺失的实现，校验信息在 `evidence/algorithm-restore/recovery.json`。恢复的规则内核在 `src/engine/index.cjs`，算法在 `src/ai/`；旧版 `web/` 未修改。保留文字界面、听牌、右下状态提示和双击出牌。

```powershell
# 在 frontend-v2/ 执行
npm.cmd run test:algorithms
node --test tests/*.test.mjs
# 浏览器测试前需先启动新版 5174 服务
npm.cmd run test:algorithms:browser
npm.cmd run build
```

本次 50/50 Node 测试通过。浏览器中逐一选取四种算法、实际开局、检查计算记录及刷新保存，并验证四种视口，记录在 `evidence/algorithm-restore/ui-report.json`。手机为浏览器尺寸模拟，未做手机真机测试。

另存源码备份至 `evidence/algorithm-restore/`，压缩包内保留 `frontend-v2/` 路径，可在原仓库恢复对应源码；不包含依赖目录和原有公共图片资源。


## 风牌规则与纯文字界面 · 2026-12-14

最新版允许任意三种不同风牌组成一组：东南西、东南北、东西北、南西北，吃牌、普通胡与听牌使用同一份组合定义。吃仍只限上家，宝可按本牌参加吃碰杠；只有胡牌时可以替代缺张。原有中发白成组规则保留。

旧实时存档会记录规则升级后继续，牌墙、手牌、积分和暂停状态不变；旧棋谱按原规则复现。截图中的四五六万副露、一二三条、六条刻子、三万一对、南西可听四筒宝、东、北，东或北为无宝普通胡底分 2，宝替风为底分 1。真人未选择胡、吃或过之前不会自动继续摸牌。

算法实验室加入“任意三风 · 无宝普通胡”“任意三风 · 宝代东”两项预设，便于手动核验。最新版所有线条装饰图标已移除，导航和操作保留文字；四种真实电脑算法继续可选。新版启动脚本打开带版本参数的主页，页面版本为 `v2-wind-groups-20261214`。

验证：63/63 Node 测试、生产构建、四算法下的真人风牌胡牌响应、风牌吃组归属及桌面/390×844/844×390 听牌弹层通过。浏览器记录在 `evidence/wind-rule/browser/wind-report.json`，手机为浏览器尺寸模拟。

```powershell
# 在 frontend-v2/ 执行；浏览器检查前需启动 5174 服务
npm.cmd run test:wind
npm.cmd run test:wind:browser
```
