# 第三阶段交付 · 三维动画与公开事件

[新版牌桌](http://127.0.0.1:5174/#/prototype) · [开局设置](http://127.0.0.1:5174/#/setup) · [麻将图册](http://127.0.0.1:5174/#/tiles)

从开局设置进入会自动播放完整开局。牌桌右上角「演示工具」也可单独播放开局、洗牌码牌、理牌、各家摸牌、三种杠、飞宝、四宝、流局或连续演示。播放时可暂停、恢复、跳过，或者在工具菜单取消。演示骰点和所有演示牌局均为固定夹具。

## 保留范围与备份

仓库为 `F:\算法\yugan-mahjong-web`，分支 `feature/frontend-experience`，HEAD `7880c59`。开工前暂存区为空，现有未提交工作保留。有效新版备份位于 `C:\Users\admin\AppData\Local\Temp\yugan-before-stage-three-20261209-170418`，含 224 个文件，排除依赖、缓存及构建输出。

旧版 `web/` 94 个文件与项目早期备份逐文件 SHA-256 一致，5173 仍能访问。新版手牌几何、材质、原有相机和首页设计保留，七种视口的手牌投影最小宽度与底边距与开工前相同。额外副露和公开亮牌位置专属于动画过程中新增的展示。无提交、推送和合并。

## 结构与生命周期

- `animation-queue.js` 为单场景串行队列。`begin(snapshot)` 显式指定活动牌局，`accept(batch)` 接收一组按序的公开事件和同版本目标快照。批次和点数先校验，事件 ID 去重，同一版本仅提交一个批次，旧版本与非活动牌局被拒绝。用户取消后保留已接收版本边界，下一次演示使用新版本。
- `table-animations.js` 把队列批次编排成 GSAP 时间轴。同一批中多张牌可交错并行，副露使用源牌实体，飞宝与对应出牌在同批按时间偏移衔接。完成回调只更新展示快照，并把公开事件交给反馈层，供后续音频使用。
- `table-layout.js` 由快照生成手牌、暗手、牌墙、牌河、副露及宝牌的目标位置。`table.js` 复用旧模型和稳定实体 ID，实现模型复用、按公开身份拾取与推荐。暗手、抽象墙和未公开的暗杠只按数量生成匿名模型。
- 暂停分手动、设置、退出弹窗和图形上下文四种来源，各自解除。跳过会直接采用已接收的最终快照，取消回到上一个已完成快照。窗口重布局与 WebGL 恢复后重新校准。关闭动效时直接应用目标快照。已取消时间轴的回调用执行代次隔离，重置或离开页面时销毁时间轴和临时模型。
- 动画节奏倍率为快 1.22、适中 1、慢 0.87，只影响展示时间。自动理牌在演示开局可用。选择抬升和推荐颜色沿用原来表现，通过实体 ID 和理牌后的位置解耦。

## 公开事件适配

核对了旧版 `engine/game.js`、`engine/wall.js`、`view-model.js` 与 `public-feedback.js`。首局在 `ROLL_DEALER` 定庄，`ROLL_OPEN` 开牌，`DEAL` 操作确定牌墙及发牌。发牌是庄家起顺序三轮每人四张，随后庄家起每家一张、庄家额外一张，再翻指示牌。演示中按照该顺序播放两次骰子、洗牌码牌、分批发牌、揭宝和理牌。演示公开发财指示牌和白板宝牌，场上的双层墙是抽象展示。

旧版已有 `publicFeedback` 产生已提交事件，带 `eventId`、`roundId`、`revision`、`type`、`seat`，视具体动作带来源牌、弃牌或副露引用。`buildView` 提供手牌显示、暗手数量、活动牌河、副露、骰点、指示牌及结算亮牌等实有数据。旧版公开反馈没有独立的 DICE、码牌、理牌和揭宝事件，第三阶段这些是**演示编排步骤**。正式接入时，应由会话适配器消费已确认的掷骰结果和公开快照变化。

`projectLegacyView` 投影真实 `buildView` 格式，并由会话提供 `roundId`、`revision` 和行动座位。投影层只在允许公开时传递他家亮牌，显式剥离未亮牌对手暗杠的实体和牌种。`projectLegacyEvents` 在事件侧再剥离对手摸牌与暗杠隐私字段。两段适配由实有旧版接口的测试夹具验证，当前演示运行时无需调用旧版引擎。

## 已实现动作

完整开局、两次定庄及开牌骰、洗牌、双层码牌、四家发牌、揭宝、理牌、四家摸牌、本家摸宝、选牌与独立推荐高亮、出牌、吃碰、明杠、暗杠、补杠、胡、自摸、飞宝、四宝、流局及结算过渡。点数经真实立方体法向校验全部 36 种双骰组合。结算过渡可显示演示允许公开的牌面。点击胡或特色动作展示的是演示结果，正式计分、音频、AI 决策和存档尚未连接。

连续演示依次经过开局、一次普通出牌、三家摸牌、本家摸宝和飞宝、吃碰和三种杠、四宝、自摸以及结算。独立工具可查看流局。连续夹具会在个别动作前设置适合展示的手牌或碰牌底稿，其目的是验证动作衔接。

## 真实浏览器证据

- [硬件加速完整录屏](evidence/stage-three/stage-three.mp4)
- 开局：[起始](evidence/stage-three/animation/opening.png)、[掷骰](evidence/stage-three/animation/dice.png)、[洗牌](evidence/stage-three/animation/shuffle.png)、[双层码牌](evidence/stage-three/animation/wall-stack.png)、[四家发牌](evidence/stage-three/animation/deal.png)、[理牌](evidence/stage-three/animation/sort.png)、[开局最终状态](evidence/stage-three/animation/opening-ready.png)。
- 动作：[摸牌](evidence/stage-three/animation/draw.png)、[出牌](evidence/stage-three/animation/discard.png)、[吃](evidence/stage-three/animation/chow.png)、[碰](evidence/stage-three/animation/pong.png)、[明杠](evidence/stage-three/animation/exposed-kong.png)、[暗杠](evidence/stage-three/animation/concealed-kong.png)、[补杠](evidence/stage-three/animation/added-kong.png)。
- 特殊：[飞宝](evidence/stage-three/animation/fly-bao.png)、[四宝](evidence/stage-three/animation/four-bao.png)、[自摸](evidence/stage-three/animation/self-draw.png)、[结算](evidence/stage-three/animation/settlement.png)、[流局](evidence/stage-three/animation/drawn.png)。

| 视口 | 底边距 | 牌桌截图 |
| --- | ---: | --- |
| 1920×1080 | 5.2 px | [Edge 实拍](evidence/stage-three/table/table-1920x1080.png) |
| 1440×900 | 5.1 px | [Edge 实拍](evidence/stage-three/table/table-1440x900.png) |
| 1366×768 | 5.0 px | [Edge 实拍](evidence/stage-three/table/table-1366x768.png) |
| 1024×768 | 4.9 px | [Edge 实拍](evidence/stage-three/table/table-1024x768.png) |
| 768×1024 | 19.7 px | [Edge 实拍](evidence/stage-three/table/table-768x1024.png) |
| 390×844 | 8.3 px | [Edge 实拍](evidence/stage-three/table/table-390x844.png) |
| 844×390 | 4.7 px | [Edge 实拍](evidence/stage-three/table/table-844x390.png) |

## 性能与验证

Windows Edge 无头模式，1440×900，DPR 1，独立发牌样本。FPS 从实际 renderer 刷新次数和墙钟时间计算，平均帧时间为逐帧间隔取样。数值适用于该测试机和该场景。

| 渲染后端 | 实际刷新 | 发牌耗时 | FPS | 平均帧时间 |
| --- | ---: | ---: | ---: | ---: |
| Intel UHD / D3D11 硬件加速 | 175 帧 | 2.12 s | 82.5 | 12.1 ms |
| SwiftShader 软件渲染 | 21 帧 | 2.23 s | 9.4 | 101.4 ms |

发牌场景采样峰值为 243 次 Draw Calls，结束时 24,298 个三角形、13 个几何资源、34 张纹理。四次重新进入牌桌的资源计数一致。共享模型几何、材质和纹理，闲置时按需渲染，软件后端在动画期间降低 Canvas 绘制像素数，静止恢复原分辨率。手机为桌面模拟视口，尚无手机真机帧率或驱动级显存测量。

- [硬件原始采样](evidence/stage-three/hardware-probe.json) · [软件原始采样](evidence/stage-three/software-profile.json) · [动画验证](evidence/stage-three/animation/animation-results.json) · [七种视口及原型回归](evidence/stage-three/table/browser-results.json) · [首页与开局回归](evidence/stage-three/launch/launch-results.json)。
- 动画 Node 测试 6/6，旧版 Node 测试 91/91，旧版项目校验通过。Edge 回归包含鼠标与触摸选牌、动效开关、重复事件和旧牌局隔离、开局和连续演示、暂停恢复跳过取消、WebGL 模拟丢失与恢复、图册与资源释放。
- Vite 生产构建通过，并从 `/yugan-mahjong-web/` 子路径实测首页、开局、牌桌和图册。 `git diff --check` 通过。

## 文件清单与第四阶段接入

| 类型 | 文件 |
| --- | --- |
| 事件与夹具 | 新增 `src/adapters/public-events.js`、`src/adapters/demo-flow.js` |
| 队列与场景 | 新增 `src/game3d/animation-queue.js`、`src/game3d/table-animations.js`、`src/game3d/table-layout.js`，修改 `src/game3d/table.js`、`motion.js`、`renderer.js`、`props.js` |
| UI | 新增 `src/components/ActionFeedback.vue`，修改 `GameHud.vue`、`SettingsDialog.vue`、`ui/GameDialog.vue`、`src/style.css`、`src/views/TableView.vue`、`src/stores/table.js` |
| 验证与交付 | `package.json` 增加 `test:animation`，新增 `tests/animation.test.mjs`，扩展 `tests/browser.mjs`，新增本报告及 `evidence/stage-three/` |

第四阶段应由单一会话所有者在提交成功后按版本组装事件与公开快照。调用 `begin` 装载新牌局、`accept` 提交已裁决批次、`synchronize` 做断线或恢复校准。跨多个版本的反馈要按真实中间快照逐批提交，缺少中间快照时直接校准。实际骰点取公开视图或会话提交结果，发牌轨迹仅消费引擎允许公开的数据。正式动作按钮读取真实合法动作，动画完成回调不提交游戏操作。
