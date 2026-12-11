# 临桌 · 余干麻将｜成员 A 最终交接

## 1. Git 基线与成员边界

- 分支为 `feature/frontend-experience`，HEAD 为 `0c309375cdcc4302b7713aa9eee970a95fb659f1`（`almost`）。远程 `origin` 为 `https://github.com/ztttttttian/yugan-mahjong-web.git`。本轮通过只读 `git ls-remote` 确认服务器分支与 HEAD 相同，ahead/behind 为 0/0。远端 `main` 为 `7880c59ea95b63d152f74ca22965023a8c4b654c`。
- 历史顺序为 `7880c59` 初始导入、`315e65d` 三维前端及智能提示、`519bf0e` 教学与算法实验室、`0c30937` 后续功能及资源。当前分支含有前期成果。相对最初导入，封存前工作树差异为 381 个文件。相对三维里程碑 `315e65d` 为 222 个文件，差异集中在新版前端、素材和测试证据，`web/`、根目录 `scripts/` 和 `tests/` 在该里程碑之后无差异。
- 开工时有 419 个跟踪路径、10 个已修改文件及 63 个未跟踪文件，暂存区为空。未跟踪文件是第十阶段证据，主要为棋谱、机器测量和回归结果。忽略清单包含依赖、构建产物、本地日志、截图及录屏。整理后新增本文并更新新版 README，暂存区仍为空。
- `web/src/engine/` 自 `7880c59` 起无差异，成员 B 核心规则、AI 和计分不在本次拟提交范围内。相对初始导入的新版适配和旧版外围 UI 改动属于前期界面里程碑。当前工作树没有待核实归属的核心引擎改动。本轮未切换其他分支。

## 2. 仓库外稳定版备份

备份位于 `F:\算法\yugan-mahjong-stable-20261211-110602`，保存整理文档前的完整运行源码及本地证据，包含新版、旧版引擎依赖、根启动脚本、依赖锁、Vite 配置、资源、测试、报告和实验资料。依赖、构建产物、浏览器临时用户目录及缓存可重新生成。

复制并独立重读校验 **2,363 个文件、912,024,579 字节**，另有 Git 状态、历史、工作树补丁和 `SHA256-manifest.json` 四个元数据文件。确认新旧启动脚本、前端入口、锁文件、Vite 配置和引擎入口均存在。16 张 PNG 和 18 张 SVG 的哈希同时匹配第十阶段锁定清单。恢复时将目录复制到普通项目路径，在 `frontend-v2/` 执行 `npm ci`，再运行根目录启动器。源文件备份可以独立运行，Git 提交历史仍由原仓库保管。 [34 张资源清单](evidence/stage-ten/locked-perf/locked-tile-sha256.csv)

## 3. 拟提交范围

| 分类 | 路径及处理 |
| --- | --- |
| 本轮运行时代码 | `frontend-v2/src/game3d/{table,tiles}.js`、`frontend-v2/src/views/{GameView,ReviewView}.vue` |
| 本轮自动化 | `frontend-v2/tests/browser.mjs`、`stage-six-browser.mjs`、`stage-seven-browser.mjs`、`stage-eight-browser.mjs`、`tile-art-browser.mjs` |
| 本轮交接文档 | `frontend-v2/README.md`、`FINAL-HANDOFF.md`、`STAGE-TEN.md` |
| 保留的前期源码 | `frontend-v2/src/`、`scripts/`、`tests/`、Vite 配置、入口、`package*.json`、根目录新旧启动脚本、阶段报告及引擎依赖。旧版外围功能已包含在已有提交中 |
| 可选精简证据 | 牌面哈希表、统计 CSV、说明性图表，以及实际自动化引用的去标识固定样本。完整运行证据继续保存在封存及本地交付目录 |
| 排除 | `node_modules/`、`dist/`、缓存、备份、临时日志、重复截图、大型录屏、原始私有棋谱及浏览器用户目录、私有绝对路径配置和凭据。对授权待确认素材采用下节发布条件 |

现有根目录和前端 `.gitignore` 已覆盖依赖、构建、敏感配置、绝大多数截图与录屏。前端证据目录的 JSON/JSONL 例外仍会暴露原始棋谱和重复测量，应逐文件审阅。历史跟踪文件不受 ignore 规则影响。历史 HEAD 最大单个对象为纹理 ZIP（2,798,536 字节）。本地封存内最大录屏约 5.79 MB，保留作课程材料。常见私钥头与高特征令牌模式在扫描的前端、引擎、测试及文档中无匹配。公开前仍应审阅截图、棋谱内昵称及标识、下载文件中的本机路径以及历史对象。本文的机器路径服务于本地交接，公开版本使用相对路径。

## 4. 资源来源与发布门槛

以下文件均由 `0c30937` 引入，该提交已在远端个人分支。ZIP 同样已被跟踪。

```text
frontend-v2/public/tiles/Man1.png
frontend-v2/public/tiles/Man2.png
frontend-v2/public/tiles/Man3.png
frontend-v2/public/tiles/Man4.png
frontend-v2/public/tiles/Man5.png
frontend-v2/public/tiles/Man6.png
frontend-v2/public/tiles/Man7.png
frontend-v2/public/tiles/Man8.png
frontend-v2/public/tiles/Man9.png
frontend-v2/public/tiles/Ton.png
frontend-v2/public/tiles/Nan.png
frontend-v2/public/tiles/Shaa.png
frontend-v2/public/tiles/Pei.png
frontend-v2/public/tiles/Chun.png
frontend-v2/public/tiles/Hatsu.png
frontend-v2/public/tiles/Haku.png
```

| 资源 | 来源和许可核对 |
| --- | --- |
| 16 张 PNG、纹理 ZIP、参考图及其衍生截图 | 用户提供参考图的提取纹理。公开再分发、网页展示及证据截图权限待核实。发布审查一并覆盖素材包、参考图、预览 PNG/HTML 中实际嵌入的图案和 Git 历史 |
| `tiles/Sou1.svg` 至 `Sou9.svg`、`Pin1.svg` 至 `Pin9.svg` | 项目矢量重绘记录可追溯。保留原文件与贡献来源，公共分发采用项目成员确认的授权 |
| 万字与字牌的备用 SVG、字体轮廓 | 旧版 SVG 仍在目录内。部分字形源自霞鹜文楷 TC，附 SIL OFL 许可证。网页未随仓库分发字体文件。确认备用 SVG 的项目部分许可及字体附带声明后再进入公开配置 |
| 三维材质、桌布、头像 SVG | 三维材质、牌体和桌布由项目代码生成。四张头像已定位到 `frontend-v2/public/avatars/`，发布清单仍需确认头像贡献者和许可 |
| OGG、WAV | `hall.ogg`、`table.ogg` 转自仓库音符序列合成的 WAV。新版 18 个动作 WAV 中，17 个追溯到项目动作合成包，`loss.wav` 为两音下行合成。旧版另有 `web/public/assets/tap.wav`，其制作来源和许可待核对。新版录音路径目前只含说明，合成资源的公开分发权限待贡献方确认 |
| npm 依赖 | 以锁文件版本及包内许可证为准。公开发布清单应包含 GSAP Standard License 等适用声明及第三方通知 |

[音源说明](../docs/audio-assets.md) · [新版音频记录](STAGE-NINE.md) · [字体许可证](scripts/LXGW-WenKai-TC-OFL.txt) · [牌面生成记录](TILE-ART-FINAL.md)

当前 `faceUrl` 将 16 个牌种直接映射为 PNG，二维及 Three.js 均消费此路径，纹理加载失败会报告错误。当前没有自动 SVG 降级、本地覆盖包或独立的公开构建配置。音频缺失会按通道降级，但发布前仍需从干净副本验证。

可供用户选择的发布处理：

1. 获得 PNG、相关参考图及音频的适用授权，补齐许可范围、署名和再分发记录，再从干净副本验证生产构建。
2. 许可无法确认时，另建经确认的公开资源配置，由统一牌面映射默认加载可分发的 SVG，本机配置显式加载已封存 PNG。用允许分发的音频或关闭相关通道，分别验证两个配置。公开分支须基于不含受限对象的历史或经协商清理后生成，避免仅从当前提交删除文件而保留历史访问。已有远端分支的处理需仓库所有者与协作者确认。

上述方案均保留本地封存资源。本轮未调整映射、资源、忽略规则或历史。

## 5. 测试与未决问题

| 项目 | 核对结果 |
| --- | --- |
| 新版和旧版 Node | 42/42 与 91/91 |
| 新版生产构建 | 通过 |
| 静态子路径 | 第十阶段已覆盖牌面、音频、算法及复盘。本轮用新产物复测了三维复盘以及 PNG、SVG、OGG 请求，均通过 |
| 新版浏览器回归 | 七种模拟视口、休闲和挑战自然终局、浏览器复盘均有第十阶段记录 |
| 旧版发牌动画 | 完整回归及 `--phase3-only` 失败。独立导出的纯 `0c30937` 也复现 `scripts/browser-test.js:303` 预期 4 个飞行牌背节点、实测 0，证明问题在第十阶段工作树变更前即可复现。初始提交并无这一测试，未追溯更早起点 |
| 旧版布局和其他限制 | 保留既有 768px 局况文字与牌列重叠记录。手机真机未测，正式自然中文配音尚未提供。SwiftShader 开局仍卡顿，硬件开局 P95 未改善 |

本轮运行 `git diff --check` 并核对了 5174 与 5173 的 HTTP 响应。阶段证据包括真实 Draw Calls 136 → 56、复盘跳转中位数 150.3 → 109.8 ms、硬件残局 P95 30.0 → 26.6 ms。性能口径和帧时间限制见阶段报告。 [第十阶段报告](STAGE-TEN.md)

## 6. 成员 B 联调契约

| 接口 | 当前消费关系及联调关注点 |
| --- | --- |
| 引擎入口 | `legacy-entry.cjs` 汇总 `web/src/engine` 和旧版公开视图辅助接口。Vite 插件将其打包为 `virtual:legacy-mahjong`。重点核对 `createGame`、`makeAction`、`dispatch`、`serialize`、`restore` 和牌种顺序 |
| 正式会话与合法动作 | `createLiveSession` 包装 `LocalSession` 和 `SYSTEM`，基于 `legalActions` 和 `buildView` 生成前端控制，按 revision 防止过期输入。暂停、动画、可见性及存档锁通过前端调度；合法性和提交顺序由引擎决定 |
| 公开事件和状态快照 | `publicFeedback(previous,next)` 经 `public-events.js` 投影，事件以 `eventId / roundId / revision / seat / type` 关联返回快照。视觉过程另有内部版本，`engineRevision` 保留规则版本。押尾补牌、宝牌、暗杠可见范围、四席牌列与赋值时序需共同回归 |
| AI 与智能提示 | 正式 AI 由 `chooseAction(getPlayerView(state, seat), {difficulty})` 选择，前端记录耗时后提交实际动作。助手和实验室使用 `visibleAdviceView`、`rank`、`routeShanten`、`visibleCounts`。如 `LocalSession.schedule` 或系统动作优先级改变，应检查 `tracked-session.js` 的同序实现 |
| 胡牌证据与结算 | `evaluateHand`、`validateMelds` 和 `settlement.details[].candidate` 提供牌型、分组和宝牌替代；`round-review.js` 读取 `state.ledger` 的分数、原因及倍率明细。保持牌 ID、牌种、赢家顺序、暗手脱敏和结算字段兼容 |
| 棋谱与复盘 | `replayRecord`、`replay`、`dispatch` 恢复真实动作序列。归档格式 `lintable-mahjong-history` v1 带种子、会话和已提交动作。对种子、动作编解码、规则及存档 schema 的任何改动均用现有棋谱回放与终局校验 |
| 原始 AI 追踪 | 已保留实际接受的 `actionId`、决策前版本、席位、难度、`algorithmMs`。界面将候选估值标为赛后重算。建议引擎增加可选只读观察回调，实次返回稳定候选动作标识、原始总分与分项、排序/同分处理、实际胜出标识、策略版本和可展示理由。关闭或开启回调应得到同一合法动作和随机序列；不得暴露其他席私有牌与未摸牌 |

潜在冲突点集中在 `session.js` 的系统动作及 AI 调度、`game.js` 的动作记录与回放版本、`view-model.js` 与 `public-feedback.js` 的字段协议，以及 `hu.js` 和记分账本的字段。当成员 B 提供具体分支后，先比较共同祖先、跑固定种子与档案回放，再单独安排联调。当前没有可核对的成员 B 开发分支内容。

## 7. GitHub Desktop 下一步

建议提交标题：`Complete Mahjong 3D frontend, algorithm lab and replay system`。

用户确认文件范围和素材方案后，在 GitHub Desktop 打开现有 `feature/frontend-experience`，核对 Changes 中仅勾选批准的代码、测试、文档和必要小数据。授权待确认资源、原始归档、日志和录屏留在本地。完成本地 Commit 后，**当前已有远端同名分支，应使用 Push origin**；本轮暂不执行。若最终采用独立的合规发布分支，则在新分支尚无远端引用时使用 Publish branch。

正式部署前确认素材授权和历史处理、协作者联调、从干净副本安装依赖并构建、静态子路径与资源响应验证。当前 [新版 5174](http://localhost:5174/#/home)和[旧版 5173](http://localhost:5173/)可访问，未暂存、提交、推送、合并或部署。
