# 第五阶段 · 智能出牌助手

正式对局的「提示」按当前可见牌况评估合法弃牌。推荐牌使用暖黄色牌身，预览候选使用浅青色牌身。玩家点选时牌才抬升，点「确认出牌」时才提交牌实体。设置里可关闭提示入口。两种对局模式均由玩家主动请求。

## 接口和口径

| 接口 | 真实输入与输出 | 对玩家开放的内容 |
| --- | --- | --- |
| [getPlayerView、legalActions、fourBaoAvailable](../web/src/engine/game.js) | 根据规则状态和座位返回玩家视图、逐实体合法动作，另有亮四宝判定 | 使用旧版公开提示投影。原始视图的对手暗杠牌实体需在边界剔除。 |
| [visibleAdviceView、rank](../web/src/advice.js) | 前者从引擎状态获取本席公开分析视图，后者接收该视图并把每种候选映射到合法实体 | 本人手牌和副露、宝牌及指示牌、公开副露和仍在弃牌区的牌、余牌总数、本席飞宝计数、合法弃牌。 |
| [visibleCounts、rankDiscards](../web/src/engine/ai.js) | 计数后按合法牌种分析，返回 `tileId`、`type`、`shanten`、`effective`、`routes`、`value` | 候选实体、排序、向听、估计余张、分路径估值和总评分。统计数据来自当前玩家视角。 |
| [routeShanten、standardShanten、scatteredShanten](../web/src/engine/ai.js) | 输入牌种计数、已成组数或副露与宝牌，计算普通、碰碰胡、十三烂类估值 | 取三路最低值用于候选排序。吃牌后碰碰胡路径不适用，有副露时十三烂类不适用。 |
| [evaluateHand](../web/src/engine/hu.js) | 输入本人手牌、本人副露、宝牌，返回普通胡、碰碰胡、十三烂、七星十三烂等实际判定结果 | 候选进度为 0 时用于验证假设摸牌能否成胡。十三烂与七星十三烂共用一路距离估值。 |
| [chooseAction](../web/src/engine/ai.js)、[evaluateAdvice](../web/src/advice.js) | 前者根据座位视图和难度返回实际合法决策，后者还可给出响应建议与计算耗时 | 正式助手仅复用其中的出牌排序入口。挑战 AI 通常取排序首位，休闲 AI 在条件允许时从前几项做确定性采样。AI 的响应阈值也依模式变化。 |

向听是算法估值。普通形考虑宝牌可替代牌张的估计，另外两路参与取最小值。向听估到 0 时，对仍有估计余张的牌种以实际胡牌判定检查进张。若没有可用进张，排序字段 `shanten` 从 0 调整到 1。四宝奖励及天胡等正式动作仍由规则引擎判定。

高于 0 向听时，有效进张指能降低路径估值的牌。每种有效牌的估计张数按 `max(0, 4 − 已见张数)` 计，再加总成 `effective`。已见张数包括弃牌前本人手牌、所见副露、有效弃牌和宝牌指示牌。这个估计可以超过牌墙总张数，因为未知张数也可能在三家暗手。

总评分以 `−100 × 向听 + 0.7 × 估计余张` 为基础。代码还考虑弃宝时的飞宝收益启发值，以及至少三组副露的对手数量与候选牌在本人手牌外的已知张数。当前接口只返回总评分及路径估值，未提供独立飞宝、公开安全性分值、逐种有效进张、有效牌种数或概率。浏览器面板据此标明缺项。

## 数据流和界面

1. 正式会话在本人可出牌且动画和快照已对齐时提供分析输入。适配层再次白名单投影，仅保留合法弃牌对象和公开牌况。Worker 不接收存档、引擎状态或对手内部记录。
2. Worker 调用旧版 `rank`，保持原始精度和顺序。总分相同标并列，同分推荐沿用引擎牌种编号顺序。按真实合法实体映射至 Three.js 手牌。同牌种出现多个实体时，复用旧版合法代表实体选择。
3. 主线程按 `roundId + revision + policy` 校验并缓存，同状态收起后可直接重开。出牌或阶段转换、暂停、后台、其他游戏弹窗、保存退出、终局或下一局会清除建议。旧回复通过任务编号和真实版本检查丢弃。
4. 操作区先显示一句推荐理由，点击「分析」查看摘要和备选，展开后查看全部候选、实际总评分、逐路径估值及术语。面板使用原生模态阻止误点桌面。候选行可预览，点击「定位手牌」回到桌面查看牌身标记。

## 候选结果与隔离

[逐牌输入、原始算法输出与新版结构](evidence/stage-five/candidate-comparisons.jsonl)对应以下七组用例。数字均来自实际 `rankDiscards`，逐候选排序、实体、向听、估计余张和评分相同。

| 样本 | 首选 | 向听 | 估计余张 | 评分 |
| --- | --- | ---: | ---: | ---: |
| 固定种子真实开局 | 七条 | 3 | 16 | −288.8 |
| 含宝 | 九万 | 2 | 36 | −174.8 |
| 已吃一二三万 | 北 | 0 | 8 | 5.6 |
| 碰碰胡手牌 | 一条 | 0 | 7 | 4.9 |
| 十三烂手牌 | 七条 | 0 | 18 | 12.6 |
| 七星十三烂手牌 | 七条 | 0 | 38 | 26.6 |
| 可亮四宝 | 九万 | 1 | 66 | −53.8 |

两组测试状态交换对手暗手与牌墙实体并反转牌墙顺序。公开输入、整组候选及三维快照逐字段一致。对手暗杠只保留类型，暗手 ID、暗杠实体和隐藏牌墙 ID 均未进入建议输入。另有重复牌只允许弃其中一个实体的定向测试。

固定种子 `stage4-casual` 和 `stage4-challenge` 分别逐动作对照原 LocalSession。在每次真人弃牌前重复计算并比较序列化状态，手牌、牌墙、积分、动作日志、随机状态和自然结局均一致。休闲为自摸，积分 `[-2, 8, -4, -2]`。挑战为点炮，积分 `[6, -4, -1, -1]`。过期及销毁后的 Worker 消息另有定向测试。

## 性能和浏览器证据

七组 Node 排序样本约 7.0–48.2 ms。正式浏览器把算法计算和接收任务前的调度时间分别记录在分析面板。前端 User Timing 另记提示 DOM 更新、弹窗 DOM 更新和 Three.js 材质赋值，DOM 时间不含浏览器绘制，材质时间不含 GPU 下一帧。缓存命中复用原算法耗时。

Edge 首次请求测得算法 32.4 ms、调度 33.8 ms、快速提示 DOM 更新 3.8 ms、摘要面板 DOM 更新 1.5 ms、Three.js 标记赋值 0.2 ms。七种视口通过提示条边界、操作区和密集弃牌检查，竖屏用触摸选牌，横屏及竖屏均用 Escape 关闭分析后继续对局。

| 浏览器自然终局 | 实际弃牌 | 提示请求 | 结果 | 四家总分 |
| --- | ---: | ---: | --- | --- |
| 休闲 | 21 | 3 | 点炮胡牌 | −4、−2、−2、8 |
| 挑战 | 7 | 3 | 自摸胡牌 | −4、−4、−4、12 |

[正式对局浏览器结果](evidence/stage-five/browser-results.json)记录实际种子、终局积分对照、暂停和存档恢复、WebGL 恢复、进入下一局、七种视口的 64 张弃牌和 34 种图册。[自然终局录屏](evidence/stage-five/natural-rounds-test.mp4)

- [正式入口](evidence/stage-five/advice-entry.png) · [快速推荐与三维高亮](evidence/stage-five/advice-quick-and-highlight.png) · [摘要与有效余张](evidence/stage-five/advice-summary.png)
- [全部候选与分路径估值](evidence/stage-five/advice-full-comparison.png) · [候选定位](evidence/stage-five/advice-candidate-location.png)
- [1920×1080](evidence/stage-five/advice-1920x1080.png) · [1440×900](evidence/stage-five/advice-1440x900.png) · [1366×768](evidence/stage-five/advice-1366x768.png) · [1024×768](evidence/stage-five/advice-1024x768.png) · [768×1024](evidence/stage-five/advice-768x1024.png) · [390×844](evidence/stage-five/advice-390x844.png) · [844×390](evidence/stage-five/advice-844x390.png)
- [手机竖屏分析](evidence/stage-five/advice-panel-390x844.png) · [手机横屏分析](evidence/stage-five/advice-panel-844x390.png) · [实际对局操作录屏](evidence/stage-five/formal-game.mp4)
- [静态子路径 Worker 与牌面实拍](evidence/stage-five/production-advice-subpath.png)

## 基线、文件和后续接口

开工分支为 `feature/frontend-experience`，HEAD 为 `7880c59`，暂存区为空。基线工作树、未跟踪文件清单、暂存及工作区补丁保存在 `artifacts/stage-five-baseline-20261209-200902`。排除可重建的依赖和构建目录。旧版 Web、测试和脚本共 111 个文件逐文件 SHA-256 一致，包括 11 个旧引擎文件。两份旧版启动脚本也保持相同哈希。[完整性结果](evidence/stage-five/legacy-integrity.json)

基线旧版 Node 91/91，新版 13/13。第五阶段新版 Node 23/23，包括 10 个助手、7 个适配和 6 个动画测试。新版生产构建通过。旧版浏览器再次在 768px 重现 `.match-metrics` 与 `.r3` 约 4px 的既有重叠，原测试在该断言停止。

附加启动脚本从 `C:\` 启动位于中文目录的工程，使用项目缓存对无依赖副本执行实际 `npm ci`，安装 52 个包并启动 5174。随后用根目录脚本在原工作区冷启动并再次调用，同一监听进程得到复用。启动时自动打开 `http://localhost:5174/#/home`，退出错误会停留显示。旧版 5173 返回 HTTP 200。

| 范围 | 文件 |
| --- | --- |
| 算法适配与执行 | `src/adapters/discard-advice.js`、`discard-advice.worker.js`、`advice-client.js`、`live-session.js`、`vite.config.js` |
| 提示与设置 | `src/components/DiscardAdvice.vue`、`LiveHud.vue`、`SettingsDialog.vue`、`src/stores/preferences.js`、`src/views/GameView.vue`、`src/style.css` |
| 三维 | `src/game3d/table.js`、`tiles.js` |
| 验证和交付 | `tests/discard-advice.test.mjs`、`live-game.test.mjs`、`live-browser.mjs`、`browser.mjs`、本报告及 `evidence/stage-five/` |
| 附加启动需求 | 根目录 `启动新版网页.bat`，独立启动或复用 5174。 |

成员 B 后续可为每个候选提供进张列表（牌种、可见数、估计余张、改善前后路径），直接返回算法实算评分项（基础分、飞宝增量、公开安全性增量）及策略版本。若七星十三烂支持独立距离，可增加路径字段。只有实际概率模型及其校准数据可用于胜率或放铳概率。

第六阶段可以复用公开会话事件和实际结算快照对接音频及计分展示。第七阶段可复用按策略版本标记的候选数组与完整对照记录，直接构建路径、进张和评分图表。
