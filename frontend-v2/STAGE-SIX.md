# 第六阶段 · 动态牌墙、玩法教学和真实结算

新版从 [首页](http://localhost:5174/#/home)进入正式对局，首页「玩法教学」打开 [15 课交互教学](http://localhost:5174/#/rules)。旧版入口为 [5173](http://localhost:5173/)。

开工时 `feature/frontend-experience` 的 HEAD 为 `315e65d3000cb3c2e12379278d1859fbecd97317`，和本地的 `origin/feature/frontend-experience` 跟踪引用一致。工作树、暂存区和非忽略未跟踪文件均为空。以该提交导出基线到 `artifacts/stage-six-baseline-315e65d/`，基线页面使用独立的 5177 服务复现。旧版工程、引擎源码和启动脚本对 HEAD 均无差异。本轮未提交、推送或合并。

## 动态牌墙与空间修复

旧版新版适配把 `wallRemaining` 除以 4 并将结果封顶为 20。现场复现桌心余 78、实画 20 张。旧 `wallSlot` 先填下层十个位置再填上层，用全局索引摆两组装饰牌墙，正式场景仍复用装饰坐标。旧副露坐标在多组时向旧墙区域扩展，右上角同时出现真实平面占用相交及透视遮挡。本家头像还会压住左侧副露。

正式场景现在使用公开 `wallRemaining` 逐张构建。归一化的匿名墙位绕桌四边，每边最多 17 墩，取牌方向按正常摸牌与补牌的公开动作区分。在 `DEAL` 首次提交后，视觉检查点表现 136 张码墙、53 张发至各家、1 张指示牌揭示，最后余 82 张。桌心余牌就是实际可摸的墙内张数，指示牌不计入。引擎配置无保留牌。

`wallSlots` 以匿名序号映射牌墩。成对时同一水平位置，层高取真实模型厚度乘缩放，单张在下层。尾端补牌后，若对应上层仍在，剩余那张落至下层。测试穷举 0–136 和所有有效头部偏移，17 张紧凑示例为下层 9、上层 8。正式墙位使用公开总数及已提交的补牌次数，不读取真实墙实体、随机状态或私有坐标。原型同样复用受支撑的堆叠规则，演示墙保持原型规模。

发牌时按发牌包顺序移除源墙模型，桌心随发牌批次更新。普通摸牌和补牌从差分找出匿名源位置；动画最终校准到提交快照，跳过、关闭动画、刷新和 WebGL 恢复都使用同一布局计算。普通弃牌、吃碰和亮四宝没有额外取墙动作。

按方位划分待摸墙、四组弃牌与副露。弃牌使用各自的紧凑换行区域，公开副露在其与墙之间排列，同组紧凑、组间留缝。自己的副露从屏幕投影计算操作按钮的避让高度。三维检测按牌模型宽、高、厚及绕座位方向旋转后的占用范围判断分区间交叉，合法堆叠另作支撑检查。两次浏览器检查中，根据实拍调整侧家副露位置及本家按钮。1920×1080 和 844×390 手边距分别实测约 5.17 px、4.75 px。

| 实测场景 | 引擎/桌心余牌 | 视觉墙张数 |
| --- | ---: | ---: |
| 基线，多组副露 | 78 | 20 |
| 本轮，多组副露 | 78 | 78 |
| 发牌及揭宝后 | 82 | 82 |
| 对局中盘 | 64 | 64 |
| 残局 | 17、3 | 17、3 |

- [基线穿模](evidence/stage-six/layout-before.png) · [同夹具修复后](evidence/stage-six/layout-1440x900.png) · [开局码墙](evidence/stage-six/wall-opening.png) · [中盘](evidence/stage-six/wall-64.png) · [17 张](evidence/stage-six/wall-17.png) · [3 张](evidence/stage-six/wall-3.png) · [连续正常取牌实录](evidence/stage-six/wall-draws.mp4)
- [右上角修复前特写](evidence/stage-six/corner-before.png) · [同位置修复后特写](evidence/stage-six/corner-after.png) · [17 张牌墙局部](evidence/stage-six/wall-17-detail.png)
- [1920×1080](evidence/stage-six/layout-1920x1080.png) · [1440×900](evidence/stage-six/layout-1440x900.png) · [1366×768](evidence/stage-six/layout-1366x768.png) · [1024×768](evidence/stage-six/layout-1024x768.png) · [768×1024](evidence/stage-six/layout-768x1024.png) · [390×844](evidence/stage-six/layout-390x844.png) · [844×390](evidence/stage-six/layout-844x390.png) · [64 张弃牌](evidence/stage-six/formal/formal-dense-844x390.png)

## 教学

章节为认识麻将牌、认识牌桌、开局与揭宝、摸牌与出牌、吃、碰、三种杠、普通胡、碰碰胡与十三烂、宝牌替代、飞宝与亮四宝、流局、计分、智能提示和综合练习。牌组共用 34 种原有 SVG。牌桌分区按需实例化一个真实 Three.js 示意，离课释放；17 张动画教学共用正式墙位算法，可摸牌、点选留缝的新牌再确认弃牌。

| 内容 | 依据 |
| --- | --- |
| 牌种、开局、流局及宝牌 | `web/src/engine/tiles.js`、`wall.js`、`config.js` 与 `game.js` |
| 吃碰杠、飞宝、亮四宝 | 复用旧版 `scenarios.js` 的练习状态，经 `legalActions` 及 `dispatch` 验证 |
| 普通胡、碰碰胡、十三烂、七星十三烂与替代目标 | `hu.js` 的 `evaluateHand` 及旧版 `teaching.js` 的真实证据 |
| 计分、出牌排序 | 练习副本中的实际结算账本及 `teachingExample` 返回的真实候选 |

每课可答题、查看具体规则反馈、重试及前后切换。进度使用 `lintable.v2.lesson-progress` 单独存储。浏览器测试在错误后重试，正确答题后刷新，验证选课与完成状态保留，同时对正式存档字节值作等值检查。规则正文依据现行实现，未引入七对等外地玩法。

[桌面教学](evidence/stage-six/rules-1440x900.png) · [手机教学](evidence/stage-six/rules-390x844.png) · [三维分区](evidence/stage-six/rules-lesson-table.png) · [摸打练习](evidence/stage-six/rules-lesson-draw.png) · [吃](evidence/stage-six/rules-lesson-chow.png) · [碰](evidence/stage-six/rules-lesson-pong.png) · [杠](evidence/stage-six/rules-lesson-kong.png) · [普通胡](evidence/stage-six/rules-lesson-win.png) · [特殊胡](evidence/stage-six/rules-lesson-special.png) · [宝](evidence/stage-six/rules-lesson-bao.png) · [亮四宝](evidence/stage-six/rules-lesson-four-bao.png) · [错误反馈](evidence/stage-six/rules-wrong.png) · [正确与完成进度](evidence/stage-six/rules-correct.png)

## 可解释结算

`roundReview` 仅在实际终局时投影现行结算对象、获胜证明及本局账本。普通胡显示顺子、刻子、将与公开组；十三烂类显示真实散牌结构。宝牌替代使用证明中的实体 ID、原牌种、目标牌种及组号，点击对应牌可高亮。展示本局采用的分组。流局展示实际积分净变动及保留的账本项目，既有飞宝和四宝奖励按照真实计分记录列出。

四家积分分列本局与累计。账本的支付席、接收席、原因和金额逐条来自引擎，可按玩家过滤，展开实际底分与倍数。测试覆盖净变化和为零、刷新无二次计分、连续两次点下一局只创建一局及积分继承。庄家直接取引擎的 `nextDealer`。

- 真正规则夹具实拍 [胜利与手机结算](evidence/stage-six/result-390x844.png) · [宝牌映射和计分账本](evidence/stage-six/result-ledger.png) · [十三烂](evidence/stage-six/result-scattered.png) · [流局](evidence/stage-six/result-drawn.png) · [下一局](evidence/stage-six/result-next-round.png)
- 最终硬件浏览器自然终局 [休闲失败局](evidence/stage-six/formal-final/natural-casual-result.png) · [挑战失败局](evidence/stage-six/formal-final/natural-challenge-result.png) · [终局到下一局实录](evidence/stage-six/formal-final/natural-rounds-test.mp4) · [原始种子、积分和回归记录](evidence/stage-six/formal-final/browser-results.json)

## 验证、性能和后续

基线新版 23/23、旧版 91/91。本轮新版 28/28、旧版 91/91，Vite 生产构建、静态仓库子路径实测和 `git diff --check` 通过。正式浏览器完成两种自然终局，并检查智能提示、退出重进及刷新、WebGL 恢复、三维原型隔离和 34 张牌面。七种视口测试正式牌桌、教学与结算，检查无横向溢出并人工对照关键截图。Windows 新版启动脚本复用 5174 成功，两个服务均返回 200。

| 浏览器自然对局 | 玩家弃牌 | 提示次数 | 终局 | 四家实际累计分 |
| --- | ---: | ---: | --- | --- |
| 休闲 | 7 | 3 | 点炮胡牌 | −2、8、−4、−2 |
| 挑战 | 8 | 3 | 点炮胡牌 | −16、−16、40、−8 |

匿名墙使用两层 Three.js 实例批次，共享牌体几何和材质。相同 1440×900 多副露夹具含 136 个可见牌模型，稳定样本从 329 次 Draw Calls 降为 175 次，32,738 个三角面，22 个纹理、13 个几何对象。硬件 Edge 报告 Intel UHD/D3D11，1440×900 发牌至揭宝样本约 62.9 FPS，3.8 ms 是最后一帧 CPU 渲染提交时间；并行验证时 SwiftShader 样本约 3.3 FPS。此次采样窗口含揭宝及理牌，与第三阶段的发牌取样范围有差别。手机尺寸是桌面浏览器模拟。

[七种视口原始指标](evidence/stage-six/stage-six-browser.json) · [Intel 硬件原始数据](evidence/stage-six/hardware/wall-performance.json) · [SwiftShader 原始数据](evidence/stage-six/wall-performance.json) · [生产子路径教学](evidence/stage-six/production-rules-subpath.png)

旧版 Edge 回归首次在 `scripts/browser-test.js:931` 遇到按钮命中失败；重新运行通过该断言，随后在 `:750` 再次复现 768px 下 `.match-metrics` 和 `.r3` 约 4 px 的既有重叠。旧版代码在本阶段未修改。

成员 B 如需逐真实牌墩可视化，可提供仅含匿名座位、墩号、层、取牌端及计数前后的公开事件，省去前端用展示序号复原。当前胡牌证据和账本足以展示本局。未来如需解释备用有效胡形或回看完整决策，可提供稳定规则版本及明确公开的备选证明接口。第七阶段图表可复用已有公开候选、耗时和账本投影，详细历史回看仍另行开发。

| 改动 | 文件 |
| --- | --- |
| 真实牌墙、场景与动画 | `src/adapters/engine-presentation.js`、`public-events.js`；`src/game3d/wall-layout.js`、`table-layout.js`、`table-animations.js`、`table.js`、`tiles.js`；`src/style.css` |
| 教学入口、内容、可视化 | `src/main.js`、`src/views/HomeView.vue`、`RulesView.vue`；`src/adapters/legacy-entry.cjs`、`lessons.js`；`src/components/TeachingTable.vue`、`TileStrip.vue` |
| 结算和会话 | `src/adapters/round-review.js`、`live-session.js`；`src/views/GameView.vue`、`src/components/GameResult.vue` |
| 验证及证据 | `tests/stage-six.test.mjs`、`stage-six-browser.mjs`、`browser.mjs`、`live-browser.mjs`、本报告与 `evidence/stage-six/` |
