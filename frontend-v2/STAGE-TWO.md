# 第二阶段交付

## 预览与范围

- 新版根路径进入 [首页](http://127.0.0.1:5174/)，也可直达 [开局设置](http://127.0.0.1:5174/#/setup)、[三维牌桌](http://127.0.0.1:5174/#/prototype) 和 [34 种模型图册](http://127.0.0.1:5174/#/tiles)。
- 从仓库根目录执行 `npm.cmd --prefix frontend-v2 run dev` 启动新版。生产构建命令为 `npm.cmd --prefix frontend-v2 run build`。
- 分支为 `feature/frontend-experience`，HEAD 为 `7880c59`。开工时暂存区为空，原有未提交开发成果保留。新版源文件、锁文件、测试、文档和截图的备份在 `C:\Users\admin\AppData\Local\Temp\yugan-before-stage-two-20261209-155710`，共 135 个文件。备份排除依赖缓存和可重新生成的构建产物。

## 页面和状态

- 首页以「临桌」和「余干麻将」为品牌，右侧采用实时 Three.js 的红中、发财、一条和五筒组合。开始游戏进入开局设置。继续对局显示待接入存档，玩法教学、算法实验室和历史记录显示待开放。三维牌桌和图册位于底部「开发工具」。
- 开局设置沿用旧版 `web/src/lobby.js`、`web/src/engine/ai.js` 和 `web/src/engine/pacing.js` 对应的配置：休闲及挑战、快及适中及慢、自动理牌、牌桌动效。默认休闲、适中、自动理牌开启。牌桌动效尊重系统减少动效。
- 休闲打法在评分相近的候选中保留变化，对接受副露要求更高的收益。挑战优先采用评分最高的弃牌，并更积极地接受有收益的副露。三档普通出牌等待的展示值分别约为 1.4、2.6 和 4 秒。
- 开局配置确认后保存。进入 `#/prototype?from=setup` 时显示已保存预设及三维演示状态。牌桌动效在演示中生效，电脑打法、节奏和自动理牌等待真实引擎接入。右上角 × 返回首页，离开未确认的开局设置不会保存草稿。
- 首页和牌桌共用设置弹窗。动效和座位行动文字即时生效。背景音乐、音乐音量、动作音效、音效音量和中文语音以偏好预览形式保存，真实播放留待迁移。新版 Pinia 将已校验的值写入本地存储键 `lintable.v2.preferences`。
- 牌桌修复包含己方头像外移、横屏头像避让和宝牌底座上的「本局宝牌」字样。字号、方向和底座跟随原三维相机。七个视口的手牌最小投影宽度和贴底距离与调整前的记录一致。

## 设计体系和实现

- `ui.css` 包含全站可复用的深青灰背景 `--ui-deep`、青绿 `--ui-felt`、象牙白文字 `--ui-ink`、弱化文字、描边、暖黄主操作、圆角与标题字号变量。字体采用 Noto Sans SC、微软雅黑与系统字体。
- `GameButton` 提供主、次、低强调和图标按钮。`CloseButton` 统一 × 入口。`OptionGroup` 用原生单选组，`GameSwitch` 与 `VolumeSlider` 用原生输入。`GameDialog` 使用原生模态焦点约束，支持 Esc 和关闭后的触发器焦点恢复。
- `HomeHero` 在首页懒加载独立场景，复用第一阶段几何、贴图、材质和基础渲染器。首页相机、柔光、托盘和四张展示牌独立于对局。牌桌、首页和图册的几何、纹理和材质由各自场景拥有。
- GSAP 用于首页和开局页入场、首页轻微转动、按钮按压、选项反馈及弹窗淡入淡出。减少动效会停止首页循环及 UI 动画，演示牌桌使用即时状态。首页看不见时暂停转动。离开页面会停止时间轴、清理观察器和监听、销毁 WebGL 上下文并释放 GPU 资源。
- Vite 按 Three.js 模块边界将上一阶段约 502 kB 的单块拆为约 165 kB 的核心与 343 kB 的 WebGL 渲染器。分包消除了单块超过 500 kB 的提示，总体体积并未因此缩小。首页、开局与原型路由保持懒加载。

## 文件清单

| 变更 | 文件 |
| --- | --- |
| 新页面与路由 | 新增 `src/App.vue`、`src/views/SetupView.vue`，改写 `src/views/HomeView.vue`，更新 `src/main.js` |
| UI 体系 | 新增 `src/ui.css`、`src/launch.css`、`src/components/SettingsDialog.vue`，以及 `src/components/ui/` 下的 `GameButton.vue`、`CloseButton.vue`、`OptionGroup.vue`、`GameDialog.vue`、`GameSwitch.vue`、`VolumeSlider.vue` |
| 首页三维 | 新增 `src/components/HomeHero.vue`、`src/game3d/hero.js`，扩展 `src/game3d/renderer.js` 的透明背景选项 |
| 新版偏好和开局 | 新增 `src/adapters/configuration.js`、`src/stores/preferences.js`，更新 `src/stores/table.js`、`src/views/TableView.vue` |
| 牌桌细修 | 更新 `src/components/GameHud.vue`、`src/style.css`、`src/game3d/table.js`、`src/game3d/props.js` |
| 分包与验证 | 更新 `vite.config.js`、`tests/browser.mjs`，新增本报告与 `evidence/stage-two/` 中的截图、录屏和测量数据 |

## 截图与录屏

[原首页与最终首页对照，上前下后](evidence/stage-two/home-before-after.png) · [第一轮首页](evidence/stage-two/round-one/home-1440x900.png) · [最终首页](evidence/stage-two/final/home-1440x900.png) · [Edge 实录](evidence/stage-two/stage-two.mp4)

第一轮实拍检查发现发财与红中有字面遮挡，首页托盘投影偏重，手机横屏开局空间偏紧。第二轮拉开两张立牌、降低阴影强度和托盘画面占比，压缩横屏表单垂直间距，并验证设置弹窗恢复焦点。

| 视口 | 首页 | 开局设置 | 设置弹窗 | 牌桌 |
| --- | --- | --- | --- | --- |
| 1920×1080 | [首页](evidence/stage-two/final/home-1920x1080.png) | [开局](evidence/stage-two/final/setup-1920x1080.png) | [设置](evidence/stage-two/final/settings-1920x1080.png) | [牌桌](evidence/stage-two/table/table-1920x1080.png) |
| 1440×900 | [首页](evidence/stage-two/final/home-1440x900.png) | [开局](evidence/stage-two/final/setup-1440x900.png) | [设置](evidence/stage-two/final/settings-1440x900.png) | [牌桌](evidence/stage-two/table/table-1440x900.png) |
| 1366×768 | [首页](evidence/stage-two/final/home-1366x768.png) | [开局](evidence/stage-two/final/setup-1366x768.png) | [设置](evidence/stage-two/final/settings-1366x768.png) | [牌桌](evidence/stage-two/table/table-1366x768.png) |
| 1024×768 | [首页](evidence/stage-two/final/home-1024x768.png) | [开局](evidence/stage-two/final/setup-1024x768.png) | [设置](evidence/stage-two/final/settings-1024x768.png) | [牌桌](evidence/stage-two/table/table-1024x768.png) |
| 768×1024 | [首页](evidence/stage-two/final/home-768x1024.png) | [开局](evidence/stage-two/final/setup-768x1024.png) | [设置](evidence/stage-two/final/settings-768x1024.png) | [牌桌](evidence/stage-two/table/table-768x1024.png) |
| 390×844 | [首页](evidence/stage-two/final/home-390x844.png) | [开局](evidence/stage-two/final/setup-390x844.png) | [设置](evidence/stage-two/final/settings-390x844.png) | [牌桌](evidence/stage-two/table/table-390x844.png) |
| 844×390 | [首页](evidence/stage-two/final/home-844x390.png) | [开局](evidence/stage-two/final/setup-844x390.png) | [设置](evidence/stage-two/final/settings-844x390.png) | [牌桌](evidence/stage-two/table/table-844x390.png) |

[声音设置](evidence/stage-two/final/settings-audio.png) · [己方头像与暗手间距](evidence/stage-two/table/east-seat-detail.png) · [宝牌底座](evidence/stage-two/table/bao-detail.png)

## 验证结果

- Edge CDP 实测七种视口的首页、设置、开局与牌桌，覆盖根路径、触摸开始游戏、Esc 与焦点恢复、开局选项默认值、关闭回首页、预设及音量刷新恢复、系统减少动效、首页和牌桌反复切换。牌桌回归覆盖鼠标与触摸拾取、智能提示、掷骰、发牌、摸牌、出牌、吃碰杠、设置及退出，34 张模型逐张加载。
- Windows Edge 无头软件渲染中，1440×900 首页到模型纹理就绪的一次测量约 1.82 秒。四次重复进入首页都只有一个 Canvas，首页 renderer 均为 7 张纹理、6 个几何体；关闭动效后场景静止。测试验证离开首页后旧 WebGL 上下文已丢失。此测量为桌面浏览器，手机尺寸采用模拟视口。
- 生产构建成功，并从 `/yugan-mahjong-web/` 子路径实测首页、开局、牌桌与图册的 Hash 路由。旧版 Node 基线 91/91，`npm.cmd run check`、`git diff --check` 通过。旧版 `web/` 的 94 个文件与第一阶段改动前备份逐文件哈希一致，5173 与 5174 均返回 200。
- [首页测试数据](evidence/stage-two/final/launch-results.json) · [牌桌测试数据](evidence/stage-two/table/browser-results.json) · [修改前牌桌基线](evidence/stage-two/baseline/browser-results.json)

当前牌局和操作仍为演示。继续对局、存档、正式音频、真实引擎、完整教学、算法实验室和历史记录留待后续。无提交、推送或合并。
