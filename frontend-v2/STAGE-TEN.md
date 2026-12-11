# 临桌 · 余干麻将第十阶段收尾

## 开工状态与资源锁定

开工分支为 `feature/frontend-experience`，仓库 HEAD 为 `0000000c309375cdcc4302b7713aa9eee970a95fb659f1`，与本机远程跟踪引用一致。暂存区、工作树及未跟踪文件清单均为空，已有成果以该提交为基线。开工时把实际使用的 16 张 PNG、18 张 SVG、Git 状态和九类浏览器截图备份到 `artifacts/stage-ten-locked-baseline/`。另从同一提交提取独立的前端基线用于复测。

16 张 PNG 和 18 张 SVG 在本轮前后逐文件 SHA-256 一致。一万至九万、四风和三元牌继续使用用户确认的 PNG，条子和筒子继续使用 SVG。规则引擎的数值牌种编码与二维、三维共用的资源映射均沿用现有实现。保留 [第九阶段报告](STAGE-NINE.md) 和 [此前牌面专项记录](TILE-ART-FINAL.md)。

[34 张锁定资源校验表](evidence/stage-ten/locked-perf/locked-tile-sha256.csv) · [完整 34 种牌面](evidence/stage-ten/locked-regression/TILE_ART-final/reference-order.png)

## 样式核查

核查了教学反馈、算法流程说明、算法及教学选中导航、提示、结算、历史、复盘、设置和棋谱导入涉及的单侧边框、阴影及伪元素。教学正确和错误反馈、算法框和选中项的装饰色条在开工版本已经取消，本轮保留现有样式。实验结果的栏间分隔和历史统计分隔属于结构边框。算法实验室的全高侧栏、历史记录全宽布局和原有关闭按钮保留。

[正确反馈](evidence/stage-ten/locked-regression/TILE_ART-final/feedback-correct.png) · [错误反馈](evidence/stage-ten/locked-regression/TILE_ART-final/feedback-wrong.png) · [算法总览](evidence/stage-ten/locked-regression/WIDE_LAYOUT/algorithm-overview.png) · [历史布局](evidence/stage-ten/locked-regression/WIDE_LAYOUT/history-full.png) · [手机竖屏](evidence/stage-ten/locked-regression/WIDE_LAYOUT/history-390x844.png) · [手机横屏](evidence/stage-ten/locked-regression/WIDE_LAYOUT/algorithm-844x390.png)

## Three.js 实测及实现

开工版本已经共享牌体几何、材质及按牌种加载的纹理，也已经对双层牌墙做实例渲染。正式开局的采样表明，牌墙在码牌时使用同一批次，发牌后暗手仍逐块提交乳白牌体和绿色牌背。把三家暗手加入现有两层实例批次后，每张暗牌仍有独立的动画姿态和可见时序，正面可见的手牌、宝牌和胡牌亮牌仍独立显示。保留牌体、光照、阴影、相机、动态牌墙和牌面比例。复盘每步结尾读取轻量的队列状态，省去此前为查询 busy 而遍历三维对象、计算牌张屏幕边界和复制调试快照的工作。

### 1440 × 900 正式开局对照

Windows 同机 Edge 158.0.4370.61，固定种子 `stage-ten-locked-opening`，正常动画速度，三个独立浏览器运行样本一组。浏览器设备像素比为 1。SwiftShader 沿用现有动画内部缓冲预算，动画结束后恢复原有 DPR 1。帧率以 `renderer.render` 提交计数差除以采样窗口，非显示器呈现计数。发牌子窗口从真实 DEAL 事件至 REVEAL_BAO 事件。P95 取设备端动画帧间隔，CPU 提交耗时为 JS 调用 renderer.render 的墙钟时间。录屏另采，不纳入测速。

| 指标，中位数 | Intel UHD 前 → 后 | SwiftShader 前 → 后 |
| --- | ---: | ---: |
| 完整开局渲染提交/秒 | 62.677 → 61.372 | 5.527 → 5.693 |
| 发牌子窗口渲染提交/秒 | 50.352 → 46.494 | 3.632 → 3.467 |
| 帧间隔 P95 | 30.4 → 36.2 ms | 366.6 → 366.7 ms |
| CPU 渲染提交用时 | 2.00 → 1.70 ms | 2.75 → 2.40 ms |
| 开局末帧 Draw Calls | 136 → 56 | 136 → 56 |
| 开局末帧三角面 | 32,676 → 32,676 | 32,676 → 32,676 |
| 几何体 / 纹理 / 可见牌模型 | 17 / 21 / 136，前后相同 | 17 / 21 / 136，前后相同 |
| 浏览器 Long Task 次数 | 0 → 0 | 55 → 55 |

开局末帧少提交了 80 次绘制（58.8%），硬件和软件的 CPU 提交耗时分别减少约 15% 和 13%。硬件发牌子窗口仍高于 30 FPS 目标，但 P95 变差，发牌和软件渲染卡顿仍然存在。硬件样本开局 FPS 范围分别为 60.53–62.94 和 60.68–62.66。136 个可见牌模型和几何体、纹理计数均持平。1440×900 固定视角对照的 1,296,000 像素中有 4 个像素变化，RGB 每通道最大差 1。由现有数据能确认主要的 CPU 侧可削减成本是牌体提交，其后是复盘诊断遍历。帧间隔超出 CPU 提交时间，尤其是 SwiftShader，仍需 GPU 时间查询与主线程轨迹才能进一步拆分光栅、阴影及浏览器调度成本。

[对照 CSV](evidence/stage-ten/locked-perf/comparison.csv) · [中位数和像素差 JSON](evidence/stage-ten/locked-perf/summary.json) · [图表](evidence/stage-ten/locked-perf/comparison.png) · [同局优化前](evidence/stage-ten/locked-perf/before-hardware-1/same-table.png) · [同局优化后](evidence/stage-ten/locked-perf/after-hardware-1/same-table.png) · [优化前完整开局](evidence/stage-ten/locked-perf/before-record/opening.mp4) · [优化后完整开局](evidence/stage-ten/locked-perf/after-record/opening.mp4)

### 1920 × 1080 Intel UHD 对照

同种子三次配对，开局渲染提交中位数为 42.84 → 42.98 次/秒，帧间隔 P95 为 42.5 → 42.6 ms。固定快照的 Draw Calls 分别为多副露 175 → 151、中盘 258 → 178、残局 377 → 299。三个正式牌桌快照在随后 500 ms 观察期间均为按需静止。首页主视觉维持 15 次 Draw Calls 和约 17 次实际渲染提交/秒。

[1920 × 1080 原始样本汇总](evidence/stage-ten/locked-perf/1920-opening.csv) · [多组副露](evidence/stage-ten/locked-perf/after-1920-opening-1/dense-melds.png) · [中盘](evidence/stage-ten/locked-perf/after-1920-opening-1/midgame.png) · [剩余三张牌墙](evidence/stage-ten/locked-perf/after-1920-opening-1/late.png) · [首页](evidence/stage-ten/locked-perf/after-1920-opening-1/home.png)

### 实际落牌、亮牌及复盘跳转

在相同固定牌局连续三次执行真实落牌，中盘的引擎版本每次均为 199 → 204，残局为 399 → 404。统计动画忙碌期间观察到的相邻渲染提交间隔。中盘 P95 中位数为 30.6 → 30.2 ms，CPU 提交中位数为 6.45 → 4.40 ms。残局 P95 为 30.0 → 26.6 ms，CPU 提交为 8.25 → 6.45 ms。自摸胡亮牌场景的中位 Draw Calls 均为 175，符合亮牌继续单独显示的设计。启用了真实提示并通过牌桌坐标选牌，对照时使用同一操作序列。

同一已归档棋谱各执行 3 次、每次固定 6 个非顺序跳转。1920 × 1080 的浏览器视口内，复盘 Canvas 为 1092 × 560。输入后到正确版本首次完成渲染的全部 18 次样本中位数由 150.3 降到 109.8 ms，下降 26.9%。跳转样本 Draw Calls 中位数由 174.5 降到 102.5。软件渲染的配对数据仅覆盖开局。

[真实落牌及亮牌采样](evidence/stage-ten/locked-perf/actions-comparison.csv) · [三维复盘跳转 CSV](evidence/stage-ten/locked-perf/replay-jump-comparison.csv) · [实拍复盘](evidence/stage-ten/locked-perf/after-1920-replay-1/replay-jump.png)

## 游戏与发布

- 两局自然终局均在正式浏览器页面完成。休闲 199 个已接受动作、41 条 AI 决策记录，点炮胡。挑战 58 个已接受动作、11 条 AI 决策记录，自摸胡。两局有智能提示、真实亮牌、结算和归档复盘证据。四席胡牌及特殊牌型另由规则引擎夹具覆盖。[自然终局 JSON](evidence/stage-ten/locked-natural/natural-rounds-summary.json) · [录屏](evidence/stage-ten/locked-natural/natural-rounds-and-replay.mp4) · [实拍手牌](evidence/stage-ten/locked-regression/TILE_ART-final/hand-closeup.png) · [胡牌分组](evidence/stage-ten/locked-regression/TILE_ART-final/winning-groups.png)
- 旧版规则、AI、计分及音频系统沿用现有版本，`web/` 相对开工提交无差异。原始 AI 记录包含已执行动作及算法用时，候选评分和理由继续明确标记为赛后重算。正式自然中文配音仍待提供。旧版 768px 局况文字重叠继续列为已知问题。
- 公开分发前须核实 16 张 PNG、原始参考图及 ZIP 的许可。开工提交已跟踪这些 PNG 与 ZIP，本轮没有把它们加入新的提交。音频按既有素材记录核实公开分发许可，旧 SVG 中使用的霞鹜文楷轮廓附 OFL 许可证。发布时应一并审查文件清单及已存在的分支历史。新生成的对照录屏和重复截图留作本地证据。
- 保持原有 Vue 路由懒加载、Three.js 和 ECharts 分块、Worker 及相对资源路径。现有 npm 锁文件与 Windows 启动脚本均保留。子路径验证使用本机生产预览。

## 回归与修改范围

- 新版 Node 42/42，旧版 Node 91/91。真实引擎适配、动画、AI、历史与音频用例包含在对应的测试套件。浏览器覆盖 1920×1080、1440×900、1366×768、1024×768、768×1024、390×844 和 844×390，均为桌面 Edge 模拟视口。手机真机未测。
- 旧版完整浏览器套件完成了自然对局、密集布局、静态子路径和本地音效的检查，随后在 `scripts/browser-test.js:303` 的发牌飞行动画断言失败。期望四个牌背节点，实测为零，`--phase3-only` 单独复跑仍可复现。旧版业务代码和旧版测试脚本相对基线均无差异。本轮平板密集副露夹具通过，仍保留此前 768px 局况文字重叠记录。
- 完整正式牌桌回归覆盖 14 张手牌、摸牌、稠密弃牌、选牌、提示、吃碰杠胡、下一局、保存恢复和 WebGL 上下文恢复。教学和结算七视口、四席夹具、音频独立开关和出入复盘也通过浏览器验证。首页和演示牌桌来回挂载 10 轮，首页始终只有一个 Canvas，纹理及几何计数均为 7。[正式游戏](evidence/stage-ten/locked-regression/STAGE_FIVE-final/browser-results.json) · [教学与动态牌墙](evidence/stage-ten/locked-regression/STAGE_SIX-final/stage-six-browser.json) · [首页重复挂载](evidence/stage-ten/locked-regression/STAGE_TWO-final/launch-results.json)
- 六个算法实验模块、Worker 暂停及取消、四局真实试验、既有 100 局棋谱实验的导入和导出已回归。300 局现有实验保留。生产子路径明确验证了牌面和音频媒体类型、算法结果图表及棋谱导入与复盘。中文路径启动器在新版服务已运行时成功复用 5174。
- 生产构建通过，`dist/` 体积由 5,127,527 变为 5,127,582 字节。入口 JS 仍约 198.59 kB，复用现有工作线程和懒加载分块。`git diff --check` 通过。最终检查时新版 5174 与旧版 5173 均返回 HTTP 200。
- 运行时代码修改限于 `src/game3d/table.js`、`src/game3d/tiles.js`、`src/views/GameView.vue` 和 `src/views/ReviewView.vue`。其余改动为浏览器验证脚本和本报告。修改未暂存或提交。

发布联调仍需解决素材授权、正式中文录音及原始 AI 候选分项接口。若继续处理帧时间尖峰，优先补采 GPU 各渲染阶段耗时、完整主线程轨迹和真机数据，再决定阴影或渲染调度的改动。浏览器回归覆盖连续复盘，配对性能采样针对固定的随机跳转序列。
