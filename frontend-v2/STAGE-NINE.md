# 临桌 · 余干麻将第九阶段

第九阶段加入正式游戏音频、原创麻将矢量牌面、三维终局展示，并扩展教学页布局。开发分支为 `feature/frontend-experience`，HEAD 为 `519bf0e`，与本地远程跟踪分支相同。前七阶段已进入提交，第八阶段在工作树中。开工前工作树的差异、未跟踪文件及第八阶段本地截图和录屏均备份在仓库忽略的 `artifacts/stage-nine-stage-eight-backup/`。本轮没有暂存、提交、推送、合并或部署。

## 本地音频

| 用途 | 新版资源 | 来源与格式 |
| --- | --- | --- |
| 大厅与开局设置 | `public/audio/music/hall.ogg` | 旧版「松间」合成 WAV 转 Opus，约 20.8 秒，循环 |
| 正式牌桌 | `public/audio/music/table.ogg` | 旧版「听泉」合成 WAV 转 Opus，约 20.8 秒，循环 |
| 按钮、选牌、掷骰、洗牌、码牌和发牌 | `ui.wav`、`dice.wav`、`shuffle.wav`、`open.wav`、`deal.wav` | 旧版动作包，本地生成 PCM |
| 摸牌、摸宝、打出 | `draw.wav`、`draw-bao.wav`、`discard.wav` | 旧版动作包，本地生成 PCM |
| 吃碰、三种杠 | `chow.wav`、`pong.wav`、`exposed-kong.wav`、`concealed-kong.wav`、`added-kong.wav` | 旧版动作包，本地生成 PCM |
| 胡牌、流局、飞宝、亮四宝、胜负 | `hu.wav`、`drawn.wav`、`fly-bao.wav`、`four-bao.wav`、`settle.wav`、`loss.wav` | 前五个来自旧版动作包。失败反馈是本轮两音下行合成 PCM |
| 中文播报 | `public/audio/voice/zh-CN/` | 预留 8 条本地自然录音，当前未附录音 |

旧版音乐由项目内 MIDI 音符序列合成，音效来自项目脚本合成的噪声和谐波，WAV 为 22.05 kHz 单声道 16 位 PCM，时长约 0.08–0.70 秒。旧版另有本机中文合成后备代码，历史文档记录过实机失败。新版配音只读取本地 WAV。旧版音乐和动作包的公开再分发许可仍需项目授权方确认。现有路径、生成脚本及授权状态可追溯。[旧版音源记录](../docs/audio-assets.md) · [中文替换清单](public/audio/voice/zh-CN/README.md)

统一管理器有音乐、音效和语音三个独立通道。设置在原有新版偏好键中保存。音乐复用两实例，随路由交叉淡入淡出约 360 ms。大厅与开局设置共享同一实例。音效和语音经 Web Audio 独立增益，首次使用才解码并缓存。短音效最多同时播放四个，语音只播放当前句。首次可信手势后启动，播放限制或资源失败会单独处理。退出、隐藏页面、暂停、跳过、WebGL 丢失及新一局会取消过期短音频。复盘和历史定位不补播正式动作音效。

牌桌音效绑定到已提交动作的公开动画事件，使用 roundId 与 eventId 去重。候选选择只响普通界面反馈，吃碰杠胡的声音在裁决和公开事件发生后触发。动效关闭时即时呈现的真实事件仍可播放音频。存档恢复和已结算牌桌的重新进入只恢复状态。回放中的原始 AI 用时、展示等待、GSAP 时间轴和音频播放各自独立。

## 牌面、终局和布局

- 五张牌桌截图用于参考乳白与鲜绿牌体、高对比粗笔字、传统筒条配色、宝牌角标和终局层次。第六张展示教学页修改前的布局。牌面由项目脚本生成，原始参考截图的图片资源未纳入网页。34 份透明 SVG 为 320×448，汉字全部为原生路径，沿用所有原牌种键。全站共用 `faceUrl`。现有场景几何尺寸、常规手牌角度、摸牌留缝、摄像机及真实牌墙排列继续复用。
- 仅为实际可见且匹配宝类型的三维实体绘制暖黄色「宝」角标。暗手、未公开暗杠和牌墙模板没有正面。选牌位移、建议高亮、宝牌角标独立。
- 真实终局结束后，Three.js 把获胜玩家手牌按引擎证据分组翻平，保留四席方向和现有真实副露。点炮牌最多移动一个物理实体，一炮三响各赢家的证据引用同一实体。正分为暖黄，负分为浅蓝，零变化不显示增减。标题来自权威终局方式，牌型来自实际证明，流局照原状态展示。飞宝和亮四宝按引擎定义作为行为与计分事件呈现，保留原有胡牌和流局规则。
- 终局预览可在约 2.35 秒后自动打开详细结算，也可点击「查看结算」立即进入。关闭动效仍能看到终局布局。结算继续支持真实账本、替牌、下一局、继续复盘与棋谱导出。终局展示不改变引擎积分或归档次数。
- 教学采用贴左全高侧栏、独立滚动和 18–20 px 导航文字，正文占用剩余空间，窄屏可从章节选择控件访问 15 课。放大首页入口、教学牌面和图表坐标文字。固定关闭按钮保持原有方式。

## 性能和资源管理

Three.js 仍使用共享几何体、材质、纹理和匿名牌墙批绘。牌墙实例矩阵只在有移动或可见项压缩改变矩阵时写入。实测把暗手及隐藏杠也并入批绘后，绘制调用从 136 降到 56，Intel UHD 发牌样本却降到 13–14 FPS，因此撤回了这项试验。SwiftShader 动画使用较低的像素比和阴影图分辨率，模型数量、牌面和桌面坐标均随真实引擎。复盘选步沿用 Worker 和检查点。ECharts 游标变化只提交标线补丁，常量数据系列由原图实例持有。音频局内按需解码，两个音乐文件仅在首次进入对应场景时加载。生产构建保留路由、Worker、Three.js 和图表的既有分包。

以当前 Windows、Edge 和 Intel UHD 硬件加速测量。发牌 FPS 为实际渲染帧除以采样时长，CPU 提交时间、GPU 能力和整体呈现 FPS 分开记录。各次浏览器回归负载不完全相同，FPS 变化不能单独归因于一次代码更改。移动视口为浏览器模拟，手机硬件帧率未测。本轮没有宣称稳定达到 60 FPS。

| 1440×900 发牌样本 | 呈现 FPS | 就绪耗时 | 帧间隔均值 / P95 | 绘制 / 三角面 |
| --- | ---: | ---: | ---: | ---: |
| 开工前 Intel UHD | 52.64 | 5.11 s | 未采样 | 未采样 |
| 第一轮 Intel UHD | 49.15 | 5.04 s | 19.16 / 36.30 ms | 136 / 32,676 |
| 最终 Intel UHD | 14.30 | 5.08 s | 69.12 / 78.80 ms | 136 / 32,676 |
| 第一轮 SwiftShader | 1.87 | 18.18 s | 547.75 / 683.30 ms | 136 / 32,676 |
| 最终 SwiftShader | 4.04 | 5.98 s | 242.84 / 333.20 ms | 136 / 32,676 |

最终样本中两种渲染路径各保留 19 张纹理和 16 份几何资源，浏览器报告的 JS 堆约为 28.45 MB 和 26.31 MB。硬件最终复测帧率低于开工前，无法确认硬件端提升。软件模式降低了开局就绪耗时，仍需实机优化。首页 Canvas 在本轮自动化的可见等待窗口约 2.14 s。密集牌桌、图表、批量实验和随机复盘有功能自动化覆盖，尚缺同条件下的完整逐场景性能对照及长时间内存曲线。

构建日志中全部 JS 块合计由 1,544.57 kB 增至 1,554.57 kB，gzip 合计由 520.11 kB 增至 524.25 kB。完整 `dist/` 为 2,419,556 字节，包含按需加载的本地音频。入口块由 193.50 kB 增至 198.59 kB。最终静态子路径通过棋谱导入与三维复盘，OGG、WAV 和 SVG 路径均返回 HTTP 200 和对应媒体类型。[静态复盘截图](evidence/stage-nine/static/production-replay.png)

[发牌优化前原始数据](evidence/stage-nine/baseline/hardware-opening.json) · [修改后真实牌墙与视口数据](evidence/stage-nine/after-3d/stage-six-browser.json) · [撤回的暗手批绘实验](evidence/stage-nine/performance/hardware-repeat/wall-performance.json) · [最终硬件加速采样](evidence/stage-nine/performance/final-hardware/wall-performance.json) · [最终软件渲染采样](evidence/stage-nine/performance/final-software/wall-performance.json)

## 测试范围和证据

- 新版正式对局、存档、恢复、自动历史归档、智能提示、动态牌墙、图表与复盘联动继续使用现有回归。补充四席胡牌、普通、全刻、十三烂、宝替代、同一实体被多家胡入等检查。
- 七视口为 1920×1080、1440×900、1366×768、1024×768、768×1024、390×844 和 844×390。教学页检查侧栏位置、宽度、滚动及 34 个牌面，正式游戏检查触摸选牌、牌墙、副露、弃牌和结算。新版 5174 与旧版 5173 是独立服务。
- 新版 Node 40/40、旧版 Node 91/91。浏览器录制的休闲、挑战两局分别有 179、165 个已提交动作，实际 AI 计时记录分别为 34、31 条。两局在界面完成落牌、提示、终局、归档、图表跳转和棋谱下载。[自然终局摘要](evidence/stage-nine/natural/natural-rounds-summary.json)
- Edge CDP 画面录屏使用页面帧编码为 MP4，未包含系统声音。音频验证单独记录浏览器 `AudioContext` 状态、曲目播放进度、已解码且调用播放的音效及其采样时长。测试浏览器将 `zimo.wav` 请求映射到已知可解码音效，实测在动作音效和音乐关闭时，语音通道仍独立工作，退出后资源归零。该样本没有中文台词。自然中文录音尚待提供。[语音通道实测](evidence/stage-nine/voice-test/voice-transport.json) · [动效关闭的手机终局](evidence/stage-nine/voice-test/mobile-terminal-no-motion.png)
- 旧版浏览器复测仍在 `768 .r3` 处复现局况文字与牌列重叠。旧版前端、规则引擎、测试和根目录启动脚本与起点 Git 文件逐项核对。`git diff --check` 通过。两个本地服务均返回 HTTP 200，在服务运行时双击对应脚本会复用 5174 上的新版。

[34 种新旧牌面对照](evidence/stage-nine/visual/34-tile-comparison.png) · [三维图册](evidence/stage-nine/visual/three-dimensional-gallery.png) · [正式桌面](evidence/stage-nine/after-3d/layout-1440x900.png) · [教学布局修改前](evidence/stage-nine/baseline/teaching-1440x900.png) · [教学布局修改后](evidence/stage-nine/visual/teaching-1440x900.png) · [首页修改前](evidence/stage-nine/baseline/home-1440x900.png) · [首页修改后](evidence/stage-nine/visual/home-after.png)

[本家普通胡](evidence/stage-nine/visual/terminal-east-ordinary.png) · [AI 碰碰胡](evidence/stage-nine/visual/terminal-south-triplets.png) · [AI 十三烂](evidence/stage-nine/visual/terminal-west-scattered.png) · [宝参与胡牌](evidence/stage-nine/visual/terminal-north-wild.png) · [实际终局与复盘录屏](evidence/stage-nine/natural/natural-rounds-and-replay.mp4) · [音效实测数据](evidence/stage-nine/natural/audio-playback.json)

## 文件与第十阶段

- 音频管理器 `src/audio.js`、启动注入 `src/main.js`、偏好与设置弹窗、`public/audio/`。
- 牌面生成器 `scripts/draw-tiles.mjs`、34 份 `public/tiles/` 资源、Three.js 渲染器、贴图和牌桌布局。
- 终局投影 `src/adapters/engine-presentation.js`、`src/components/TerminalReveal.vue`、`GameView.vue`、`LiveHud.vue` 及复盘视角适配。
- 教学、首页、TileStrip、ECharts，阶段测试 `tests/stage-nine.test.mjs`、`tests/stage-nine-browser.mjs` 及浏览器驱动、证据和新版 README。
- 成员 B 的原始 AI 候选评分和理由接口尚未交付。仍使用第八阶段的原始实际动作、原始计时与赛后重算标识。最终联调可在同一次 `chooseAction` 调用注册可选回调，包含 roundId、actionId、revision、seat、实际策略、可授权输入、合法候选、已实际计算的评分及分项、理由和最终动作。原测时继续由外层适配器采集。验收需核对选牌和随机序列逐步一致。
- 第十阶段可合并确认实际授权音源、替换八条自然配音、进行实机听音和长局内存采样，并在发布前复验静态仓库子路径。
