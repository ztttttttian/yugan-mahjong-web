# 临桌 · 余干麻将第四阶段

[首页](http://127.0.0.1:5174/#/home) · [开局设置](http://127.0.0.1:5174/#/setup) · [正式对局](http://127.0.0.1:5174/#/game) · [动画原型](http://127.0.0.1:5174/#/prototype) · [34 种牌面](http://127.0.0.1:5174/#/tiles)

在仓库根目录运行 `npm.cmd --prefix frontend-v2 run dev` 启动新版。首页开始游戏后可配置电脑打法、节奏、自动理牌及动效。正式牌桌可从首页继续有效存档。牌局结束时可查看赢家、总积分、本局分差和公开胡牌组，继续下一局会沿用累计积分。

## 实际引擎接口

| 现有文件和函数 | 输入及结果 | 复用方式 |
| --- | --- | --- |
| `web/src/engine/game.js` 的 `createGame(options)` | 可传种子、会话 ID 和四席姓名，返回待定庄的引擎状态。非法配置抛出异常。 | 正式开局直接调用，实际种子由引擎生成。 |
| 同文件的 `legalActions(state, seat)`、`makeAction(state, type, seat, payload)` | 返回当前席位许可的实体动作，动作包含当前局和版本。 | 出牌按实体 ID 查询。响应及多选使用 `buildView` 返回的真实动作。 |
| 同文件的 `dispatch(state, action)`、`getPlayerView(state, seat)` | 同步返回新状态或拒绝信息，公开席位视图剔除其他席位暗手。 | `LocalSession` 提交规则动作。适配层重放已确认的动作以获取展示检查点。 |
| `web/src/engine/session.js` 的 `LocalSession` | 构造器接收初始状态、难度、节奏、自定义计时器和回调。 `send`、`control` 提交，`dispose` 取消调度。 | 直接复用系统回合、三个 AI、唯一合法的自动过牌和定时版本检查。 |
| `web/src/engine/random.js`、`wall.js` | 引擎内置种子转换、骰点、开牌切口、洗牌、发牌及宝牌指示牌。 | 通过真实状态和已确认的开局动作间接使用。首局定庄骰后由庄家掷开牌骰，续局由引擎决定庄家，直接由庄家掷开牌骰。 |
| `web/src/engine/ai.js` 的 `chooseAction(view, { difficulty })`、`pacing.js` 的 `decisionDelay(view, speed)` | 对席位可知的信息进行启发式策略评分。 `casual` 保留近分候选变化，`challenge` 更积极副露并优先最高评分弃牌。 | `LocalSession` 调用。快、适中、慢对应基础等待 1200、2400、3800 毫秒，另有受控抖动及响应窗口调整。该等待独立于实际同步 AI 计算时间和 GSAP 时间。 |
| `web/src/view-model.js` 的 `buildView(state, sorted)`、`reviewView(state)` | 返回人类席动作分组、可见牌面、座位、分数、余牌及结算证据。 | 适配层白名单投影。首个结算屏同步展示引擎公开组合。 |
| `web/src/public-feedback.js` 的 `publicFeedback(previous, next)`、`openingEvent` | 以已接受的动作推导可验证的反馈，包含唯一事件 ID、局 ID、引擎版本、席位、类型。状态不可验证时返回空批次。 | 直接调用 `publicFeedback` 获取洗牌、发牌、摸打、副露、胡牌、亮四宝、飞宝及流局事件。 `openingEvent` 已存在，正式首局直接从权威开局状态挂载。 |
| `web/src/advice.js` 的 `visibleAdviceView(state)`、`rank(view)` | 以自家手牌及公共牌面评估可弃牌，返回排序列表。 | 基础推荐复用真实评分。界面仅接收合法实体推荐 ID。 |
| `game.js` 的 `serialize`、`restore`、`replayRecord`、`replay` | 存档包含引擎版本、校验和、随机状态、等待响应、账本和动作历史。读取失败时引擎抛出异常，回放按原种子执行。 | 保存权威状态。结算保留独立归档和回放接口，复盘界面留待对应阶段。 |
| `web/src/audio.js` 的 `AudioManager`、`web/src/feedback-player.js` | 旧版拥有本地音频文件和媒体调度。公开反馈独立于播放器。 | 新版接入真实视觉反馈，音乐、动作音效及语音设置标明播放待接入。旧音频素材完整保留。 |

## 正式数据流、存档与信息边界

设置页面 → `createGame` → 隔离的本地存档 → `createLiveSession` → 原 `LocalSession` → 原 `dispatch` → 权威存盘与公开投影 → Vue HUD 和 Three.js/GSAP 队列。Vite 插件使用 esbuild 从原 CommonJS 入口构建浏览器 ESM，不复制规则代码，发布时仅部署静态前端。开发时监听实际导入的原文件。

- 每次提交先校验引擎版本和真实合法动作，随后由旧会话处理响应优先级和自动过牌。适配层按接受的日志后缀推导逐动作公开快照，验证最终状态相等后再送入动画队列。动画门控只暂停和恢复会话计时，GSAP 回调没有提交规则动作的权限。
- 保留真实公共事件 ID，并标记 `source`。真实定庄、开牌骰点取提交后的规则结果。码牌、揭宝、理牌和无动画检查点是派生展示步骤，分配局部展示版本。多个显示步骤共享原引擎版本。跳过、恢复和缺失检查点按最新权威公开快照校准。
- 对手只展示匿名暗手、公开弃牌及允许公开的副露。暗杠在允许亮牌前仅展示背面和数量。动画期间对手摸牌无实体 ID 或牌面。双层牌墙模型按余牌渐缩，仅用于展示。精确余牌数直接来自引擎。结算后按旧版规则亮牌。浏览器本地存档保留引擎所需数据，这一措施用于界面和提示的信息隔离。
- `lintable.v2.game` 保存新版权威状态和设置。局内每次合法提交后保存，刷新时按本次已确认状态重新建场。 `lintable.v2.result.<roundId>` 保留结算。保存退出销毁会话，放弃经二次确认后移除匹配的当前存档。页面隐藏、模态、手动暂停、WebGL 丢失和动画分别持有调度锁。
- 同源环境可读取并校验旧版 `yugan.web.game.v2`，旧键保留。5173 和 5174 是不同源，本地端口之间不会自动读取存档。损坏存档可看到提示，在开局设置中确认后可新建。

## 测试和浏览器实拍

固定种子对照使用同一个原 `LocalSession`，并在每个真人或系统动作后比较完整序列化结果。下面的两局均自然结束。

| 难度 | 可复现种子 | 两次骰点 | 终局 | 最终积分（东、南、西、北） |
| --- | --- | --- | --- | --- |
| 休闲 | `stage4-casual` | 3、6 / 1、4 | 南家自摸，版本 126，余 61 张 | −2、+8、−4、−2 |
| 挑战 | `stage4-challenge` | 4、1 / 5、6 | 东家点炮胡，版本 136，余 58 张 | +6、−4、−1、−1 |

固定真实规则夹具覆盖多组吃牌、碰、明杠、暗杠、补杠、飞宝、亮四宝、流局和待响应恢复。另一组浏览器完整对局由自动化通过正式页面点击所有人类动作，测试运行可缩短 AI 等待并关闭动效，未改变引擎骰点或随机序列。录屏使用常速场景。

- 常速录屏 [首页、开局、真实摸打、暂停、退出与恢复](evidence/stage-four/formal-game.mp4)，另有 [两种难度的自然终局浏览器测试录屏](evidence/stage-four/natural-rounds-test.mp4)，后一段使用缩短的调度等待和关闭动效的测试设置。
- 关键实拍 [首页](evidence/stage-four/01-home.png) · [设置](evidence/stage-four/02-setup.png) · [骰点](evidence/stage-four/03-opening-dice.png) · [揭宝](evidence/stage-four/04-opening-reveal.png) · [选牌和提示](evidence/stage-four/05-choose-discard.png) · [玩家出牌](evidence/stage-four/06-discard.png) · [AI 出牌](evidence/stage-four/07-ai-discard.png) · [暂停](evidence/stage-four/08-paused.png) · [保存退出](evidence/stage-four/09-save-exit.png) · [恢复](evidence/stage-four/10-resumed.png)。
- 固定真实规则场景 [多组选吃](evidence/stage-four/fixture-chow-options.png) · [吃](evidence/stage-four/fixture-chow.png) · [碰](evidence/stage-four/fixture-pong.png) · [明杠](evidence/stage-four/fixture-exposed_kong.png) · [胡牌](evidence/stage-four/fixture-hu.png)。
- 浏览器自然终局 [休闲结算](evidence/stage-four/natural-casual-result.png) · [挑战结算](evidence/stage-four/natural-challenge-result.png)。
- 七种视口从正式牌桌固定规则场景截图 [1920×1080](evidence/stage-four/formal-1920x1080.png) · [1440×900](evidence/stage-four/formal-1440x900.png) · [1366×768](evidence/stage-four/formal-1366x768.png) · [1024×768](evidence/stage-four/formal-1024x768.png) · [768×1024](evidence/stage-four/formal-768x1024.png) · [390×844](evidence/stage-four/formal-390x844.png) · [844×390](evidence/stage-four/formal-844x390.png)。
- 静态站点 [GitHub Pages 风格子路径正式牌桌](evidence/stage-four/formal-production-subpath.png)。
- [正式对局原始浏览器报告](evidence/stage-four/browser-results.json)记录两种随机种子、终局计分、七视口 64 张弃牌、开局跳过、恢复与 WebGL 上下文恢复。另附[密集弃牌](evidence/stage-four/formal-dense-844x390.png)、[首页回归](evidence/stage-four/home-regression/launch-results.json)和[独立原型回归](evidence/stage-four/prototype-regression/animation-results.json)。

用 `npm.cmd test` 检查旧版 Node，结果 91/91。新版 `npm.cmd --prefix frontend-v2 run test:game` 为 7/7，`npm.cmd --prefix frontend-v2 run test:animation` 为 6/6。生产构建和 Git 空白检查通过。旧版实际 Edge 回归在 `scripts/browser-test.js:750` 重现已知的 768px 布局重叠，`.match-metrics` 与 `.r3` 约重叠 4px，流程在该断言停止。

新版正式对局浏览器回归可在 PowerShell 运行以下命令。 `RECORD=1` 时需要 FFmpeg，选用硬件模式时要确保 Edge 能访问本机图形设备。

```powershell
$env:STAGE_FOUR = '1'
$env:HARDWARE = '1'
$env:RECORD = '1'
node frontend-v2/tests/browser.mjs frontend-v2/evidence/stage-four
```

## 变动范围和下一阶段

| 类别 | 文件 |
| --- | --- |
| 复用旧引擎 | `vite.config.js`、`package.json`、`package-lock.json`、`scripts/legacy-plugin.mjs`、`src/adapters/legacy-entry.cjs`、`browser-game.js` |
| 会话及公开事件 | `src/adapters/live-session.js`、`session-clock.js`、`game-storage.js`、`engine-presentation.js`、`public-events.js` |
| 正式页面 | `src/main.js`、`src/views/GameView.vue`、`HomeView.vue`、`SetupView.vue`、`src/components/LiveHud.vue`、`GameResult.vue`、`src/style.css` |
| 真实场景同步 | `src/game3d/table.js`、`table-layout.js`、`table-animations.js`、`layout.js`、`props.js` |
| 测试与交付 | `tests/live-game.test.mjs`、`tests/live-browser.mjs`、`tests/browser.mjs`、`README.md`、本报告及 `evidence/stage-four/` |

开工时分支为 `feature/frontend-experience`，HEAD 为 `7880c59`，暂存区为空。新版备份在 `C:\Users\admin\AppData\Local\Temp\yugan-before-stage-four-20261209-175332`。新版以外 94 个旧版 Web 源文件及原资源与基线 SHA-256 一致，旧版 5173 继续可用。第四阶段所有代码调整位于 `frontend-v2`。

当前引擎接口足以完成对局闭环。若成员 B 后续提供统一的提交事件，可直接返回按提交顺序排列的 `roundId`、`revision`、`eventId`、`type`、`seat` 及同版本的公开快照，替代已确认日志的临时重放。若需要真实开墙位置和逐包动画，可为当前席位单独提供包序、座位和匿名槽位号。第五阶段可在现有可见牌评分接口上增加候选理由与 Worker 调度。正式音频播放、交互式计分账本、历史和复盘界面仍按后续阶段接入。
