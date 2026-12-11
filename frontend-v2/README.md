# 临桌 · 余干麻将三维前端

在 Windows 双击根目录的 `启动新版网页.bat`。脚本会检查 Node.js、npm 和前端依赖，启动本机 5174 服务，打开游戏首页。已有新版服务会被复用。

新版使用 Vue、Three.js、GSAP、Vite、Pinia、Vue Router、ECharts 和 Web Worker。包含正式三维对局、智能出牌提示、玩法教学、详细结算、算法实验室、真实对局历史及逐步复盘。旧版是独立的 2.5D 前端，在仓库根目录运行 `npm.cmd run dev` 启动 5173。新版和旧版复用同一套规则和 AI 引擎。

| 路由 | 功能 |
| --- | --- |
| `#/home`、`#/setup`、`#/game` | 首页、开局设置、正式牌桌 |
| `#/rules`、`#/algorithm` | 15 课教学、算法实验 |
| `#/history`、`#/review?id=…` | 棋谱历史、选定棋谱的逐步复盘 |
| `#/tiles`、`#/prototype` | 34 种麻将图册、独立三维原型 |

`cd frontend-v2` 后可依次运行 `npm.cmd ci`、`npm.cmd run dev` 或 `npm.cmd run build`。生产输出为 `frontend-v2/dist/`，使用 HTTP 静态服务器访问。Edge 或 Chrome 开启硬件加速可改善发牌和三维动画表现。旧版在 768px 时有一处局况与牌列重叠。

声音设置里的音乐、动作音效和中文语音分别保存。浏览器允许播放前需要一次点击、触摸或按键。自然录音放入 `public/audio/voice/zh-CN/`，按清单的文件名替换后刷新网页。当前未附正式录音。两首背景音乐和动作音效的来源、格式以及待确认的再分发许可见报告。[配音文件清单](public/audio/voice/zh-CN/README.md) · [第九阶段](STAGE-NINE.md) · [第八阶段](STAGE-EIGHT.md)

## 第一阶段历史记录

仓库保留小型测试数据及代表截图。各阶段报告中的其余截图、录屏和日志链接指向开发工作树的本地证据。

新版牌桌在 [127.0.0.1:5174/#/prototype](http://127.0.0.1:5174/#/prototype)，另有[麻将模型图册](http://127.0.0.1:5174/#/tiles)和[入口页](http://127.0.0.1:5174/#/home)。旧版正式入口为 [127.0.0.1:5173](http://127.0.0.1:5173)，从仓库根目录执行 `npm.cmd run dev` 即可单独启动。

```powershell
cd frontend-v2
npm.cmd ci
npm.cmd run dev
# 另一个终端运行
npm.cmd run test:browser -- evidence
npm.cmd run build
```

网络环境本次通过 Yarn 的 npm 镜像获取依赖，具体包与完整性摘要已锁定。生产输出在 `dist/`。Vite 使用相对资源路径，Vue Router 使用 Hash 路由。以 Edge 实测构建产物在 `/yugan-mahjong-web/#/prototype` 和 `#/tiles` 的子路径加载，牌面资源可用，页面运行期间无外部 HTTP 资源请求。

## 仓库与备份

- 工作目录 `F:\算法\yugan-mahjong-web`，分支 `feature/frontend-experience`，HEAD 为 `7880c59`，检查时暂存区为空。开工前 Git 状态列出 98 条已修改及未跟踪路径。
- 备份在 `C:\Users\admin\AppData\Local\Temp\yugan-before-v2-20261209-112339`。包含 137 个项目文件及开工前 Git 状态清单，已逐文件核对 SHA-256。
- 本次实际变动均在 `frontend-v2/`。没有提交、推送或合并。旧版目录、引擎、策略、随机序列与存档相关文件与备份逐字节相同。

## 工程组织

| 路径 | 职责 |
| --- | --- |
| `src/main.js` | 装配 Vue、Pinia 与 Hash 路由，按需加载三个页面 |
| `src/views/` | 入口页、牌桌页面、34 种模型图册 |
| `src/components/GameHud.vue` | 四席身份、局况、演示控件、动效设置和退出确认 |
| `src/stores/table.js` | 选牌、推荐标记、演示状态和动效偏好 |
| `src/adapters/demo.js` | 公开演示数据，本家牌面及三家暗手数量 |
| `src/game3d/` | 渲染生命周期、模型和贴图、世界坐标、牌桌组合、GSAP 动画 |
| `public/tiles/` | 34 张本地透明 SVG 图案 |
| `tests/browser.mjs`、`evidence/` | Edge CDP 自动化、原始截图、录屏及实测数据 |

## 依赖与工具

| 包 | 实际版本 | 许可证 |
| --- | --- | --- |
| Vue | 3.5.47 | MIT |
| Pinia | 3.0.4 | MIT |
| Vue Router | 4.6.5 | MIT |
| Vite | 7.3.8 | MIT |
| @vitejs/plugin-vue | 6.1.1 | MIT |
| Three.js | 0.183.2 | MIT |
| GSAP | 3.15.1 | GSAP Standard |
| @lucide/vue | 1.88.0 | ISC |

使用 frontend-skill 制定构图和交互取向。运行环境为 Windows、Node 24.19.0、Edge 158.0.4370.61。验证工具是 Node WebSocket 直连 Edge DevTools Protocol，录制通过 Edge 页面捕获帧并用 FFmpeg 封装。[Vue 快速开始](https://vuejs.org/guide/quick-start.html)、[Vue Router 安装](https://router.vuejs.org/installation)、[Pinia 安装](https://pinia.vuejs.org/getting-started)、[Three.js 几何文档](https://threejs.org/docs/pages/RoundedBoxGeometry.html)、[Lucide Vue](https://lucide.dev/guide/vue)、[GSAP 许可证](https://gsap.com/standard-license/)。

## 三维模型、布局和交互

- 参考材料包括仓库内的 PNG、HTML 原型和用户提供的游戏截图。采用统一透视、双层牌体和公开牌面贴图的思路，桌椅构图、HUD、风位符号和配色为本项目独立设计。
- 默认牌体宽、高、厚为 `0.94 × 1.29 × 0.65` 个世界单位，接近 30∶40∶22。象牙白树脂层和翡翠绿色层使用共享的 `RoundedBoxGeometry`，圆角半径分别为 `0.052` 和 `0.042`，粗糙度为 `0.39` 和 `0.43`。绿色占牌厚约三成。
- 贴图复用旧版工作树中的 34 张自绘图案，保留原有 `viewBox` 和图形，只把纹理源尺寸从 100×140 提升至 320×448。共用网格，逐种缓存透明贴图，正面贴图离实体表面 `0.002` 单位。三家暗手模型只接收数量。图册支持正面、背面、侧面、顶部、平放视角和自由旋转。
- `Y=0` 为布面，`Y` 向上，本家在 `+Z`，顺时针以 `π/2` 整体布置四席。平牌绕局部 X 轴旋转，使用牌体厚度求落地高度。牌桌以同一世界坐标呈现四家牌列、四向弃牌、桌心白板、两段双层牌墙和代表性副露。双层墙和余牌数为固定演示数据。
- 桌面和横屏相机在 `(0,15.2,18.6)`，竖屏在 `(0,10,29)`，基础 FOV 为 34°。ResizeObserver 根据画布尺寸调整投影与裁切，并考虑系统底部安全区。窄竖屏使用独立机位、向镜头倾斜的两排三维牌列和延伸的桌面。方向光、半球光、冷色补光、PCF 阴影和轻微的程序化桌布纹理共同塑造体积和接触感。
- Raycaster 按真实网格拾取。选牌用位移抬起，演示推荐用琥珀色材质，两种状态可独立存在。GSAP 驱动抬牌、两颗圆角骰子滚动及弹跳、四家发牌、摸牌、出牌和吃碰杠牌组移位。固定骰点 3、5 在停稳时通过世界法向核验。胡按钮说明后续会接入规则，过按钮演示反馈。支持跳过、重置、切换动作、关闭动效和离开时取消。声音入口说明当前演示的音频状态。
- 主场景按需渲染。卸载时移除监听和画布，断开 ResizeObserver，取消帧请求和时间轴，释放几何体、材质、贴图、阴影及 WebGL renderer。画布提供 WebGL 初始化失败和上下文丢失提示。

## 三轮浏览器观察

1. 1440×900 初次实际渲染，两侧暗手被画布截断，阴影偏重。内收暗手，减轻阴影，居中本家牌河。[第一轮](evidence/round-one-1440x900.png) → [第二轮桌面](evidence/round-two-1440x900.png)。
2. 390×844 实测原机位看到了本家牌背，第二排贴边。使用独立透视相机和倾斜双排布局，重新布局本家弃牌和副露。[第二轮竖屏](evidence/round-two-390x844.png) → [最终竖屏](evidence/table-390x844.png)。
3. 提升贴图源分辨率以改善近景轮廓，并整理横屏局况和控件位置。[最终图册](evidence/gallery-front.png)、[最终横屏](evidence/table-844x390.png)。

## 测试结果

| 视口 | 本家牌最小投影宽度 | 底边距 | 截图 |
| --- | ---: | ---: | --- |
| 1920×1080 | 109.5 px | 9.0 px | [全桌](evidence/table-1920x1080.png) |
| 1440×900 | 91.3 px | 8.7 px | [全桌及 HUD](evidence/table-1440x900.png) |
| 1366×768 | 77.9 px | 8.4 px | [全桌](evidence/table-1366x768.png) |
| 1024×768 | 67.6 px | 8.2 px | [全桌](evidence/table-1024x768.png) |
| 768×1024 | 92.2 px | 24.5 px | [平板竖屏](evidence/table-768x1024.png) |
| 390×844 | 46.8 px | 12.4 px | [手机竖屏](evidence/table-390x844.png) |
| 844×390 | 39.5 px | 7.7 px | [手机横屏](evidence/table-844x390.png) |

新版 Edge 回归通过。覆盖七种视口手牌边界和页面宽度、390×844 最后一张手牌触摸选牌、桌面鼠标选牌、推荐、出牌、骰点、发牌、摸牌动画跳过、杠演示、关闭动效、34 张牌面逐张加载以及重复进入与退出。Vite 生产构建通过，Three.js 独立块约 499 KB，gzip 后约 127 KB。

性能测量使用 Intel i5-13500HX、16 GiB 内存、Edge 无头模式与 SwiftShader、DPR 1。1440×900 从导航到主要牌面纹理就绪约 2.34 秒。七种视口读到 240 次 Draw Calls、22,276 个三角形、9 个常驻几何体和 31 张纹理。最后一次 CPU 提交耗时样本约 1.0–2.7 ms，发牌取样 1.21 秒内实际呈现 10 帧，约 8.2 FPS。后者包括软件栅格化和无头合成。四次进入的新 renderer 计数一致，四次退出均移除 Canvas。计数可对照[原始浏览器结果](evidence/browser-results.json)。仍需在硬件加速桌面与手机真机测帧时间、纹理显存和持续进入退出的内存变化。

旧版 Node 测试 91/91 通过，`npm.cmd run check` 和 `git diff --check` 通过。旧版浏览器在开发前及开发后均复现相同问题，46 项检查通过后，768 px 宽视口在 `checkDepth` 中因 `.match-metrics` 和 `.r3` 重叠而中断。该布局缺陷仍在旧版工作树中。[旧版日志](evidence/legacy-browser.log)。

## 截图和录屏

- 模型 [正面近景](evidence/tile-front-detail.png)、[绿色背层近景](evidence/tile-back-detail.png)、[侧面](evidence/gallery-side.png)、[平放](evidence/gallery-flat.png)、[34 种完整图册](evidence/gallery-front.png)。
- 牌桌 [四家立牌](evidence/table-1920x1080.png)、[双层牌墙](evidence/wall-detail.png)、[平放弃牌与副露](evidence/rivers-and-meld-detail.png)、[选牌与推荐](evidence/selected-and-hint.png)。
- 动作 [掷骰过程](evidence/dice-in-motion.png)、[骰点结果](evidence/dice-result.png)、[发牌](evidence/dealing.png)、[出牌](evidence/discard-animation.png)、[杠牌演示](evidence/meld.png)。
- [Edge 实录 MP4](evidence/webgl-demo.mp4)约 10.5 秒，包含模型旋转、选牌、出牌、掷骰和发牌。近景及局部截图从 Edge 原始截图裁切。

## 阶段结论与引擎接入

第一阶段已具备可独立运行的三维桌面原型，可进行视觉确认。真实规则、AI、结算、存档、复盘和音频仍由旧版承载。新版提示与余牌为演示。密集全桌牌河和多组副露在真实公开状态接入后再专项验证，当前用例覆盖固定四向牌河及可操作的本家出牌和副露演示。

下一接入点是建立引擎适配器，以现有 `buildView` 和会话生命周期喂给场景。随后由公开动作事件控制动画时点，用合法动作生成 HUD 和可操作牌，直接消费真实骰点及公开牌墙数量，再引入 AI 决策记录、结算、存档和复盘。渲染层只接受可公开状态，暗手牌面与随机序列由真实引擎管理。
