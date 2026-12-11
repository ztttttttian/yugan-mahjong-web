# 临桌 · 余干麻将 34 种牌面专项

四万、七万、四风、红中、發财及白板的第十阶段微调与回归证据见 [STAGE-TEN.md](STAGE-TEN.md)。

本轮在 `feature/frontend-experience` 的现有工作树上进行，起点 HEAD 为 `519bf0e`。第八、九阶段的修改已存在于工作树，开工时暂存区为空。34 份原纹理、原生成器、Three.js 材质及纹理加载模块和工作树清单备份在 `artifacts/tile-art-final-backup/`。本轮没有暂存、提交、推送或合并。[修改前图册](evidence/tile-art-final/baseline/gallery.png) · [修改前正式牌桌](evidence/tile-art-final/baseline/formal-table.png)

## 逐张重绘

制作时只对照用户这轮上传的 34 张牌面参考。第一轮重新画出字形结构、环和竹节的外形；第二轮根据浏览器截图调整书法数字高度、字牌和筒子的上方留白、白板边框位置，以及八条中央折角。

| 牌 | 主要修改 |
| --- | --- |
| 一万 | 弧形单横带收锋，统一红色繁体「萬」 |
| 二万 | 短起笔与长回转下横分别绘制 |
| 三万 | 三横长短递增，尾部保留弧线 |
| 四万 | 紧凑的圆肩外框和内部断笔 |
| 五万 | 正面写「伍萬」，牌种继续映射五万 |
| 六万 | 分开点、横、撇捺和锋尾 |
| 七万 | 上部提锋和下侧勾笔，右端转折 |
| 八万 | 两笔撇捺分开，右捺有饱满末端 |
| 九万 | 上部撇与下弯钩形成紧凑轮廓 |
| 一筒 | 大绿圈、内圈花齿与红色中心 |
| 二筒 | 同尺寸双绿环竖排 |
| 三筒 | 绿、红、黑沿斜线排列 |
| 四筒 | 绿黑双色交错的两行两列 |
| 五筒 | 四角绿黑交错，中心红 |
| 六筒 | 顶部两绿，下部四红 |
| 七筒 | 三绿斜列，四红在下方成方阵 |
| 八筒 | 黑色两列四行 |
| 九筒 | 自上而下黑、红、绿三行 |
| 一条 | 沿参考图描绘正侧相混的雀鸟，圆眼、上挑羽冠、脚部和细长尾羽均独立成形 |
| 二条 | 两个竖向绿竹节 |
| 三条 | 顶部红竹节、下方两个绿竹节 |
| 四条 | 两列两行绿竹节 |
| 五条 | 绿色四角及红色中心 |
| 六条 | 三列两行绿竹节 |
| 七条 | 一红在上，六绿成三列两行 |
| 八条 | 上下两组反向折形竹节 |
| 九条 | 三列三行，两外列绿、中列红 |
| 東 | 黑色传统字形，中段留孔，下部斜锋 |
| 南 | 黑色多层笔画、分开的内笔和外框 |
| 西 | 黑色带书法弧度的外轮廓和内部笔画 |
| 北 | 黑色左竖、右弯钩和两侧提锋 |
| 中 | 红色高竖、上下尖锋、留白分开的中框 |
| 發 | 深绿色繁体，双向开笔、下部足形收笔 |
| 白板 | 黑色双层边框，内侧四角各有斜向装饰 |

## 资源与边界

牌面统一使用 `0 0 100 140` 坐标与 320×448 源尺寸。字形为原创闭合贝塞尔轮廓，配合窄幅渐变。多层圈、竹节截面和折形结构使用透明矢量路径及小面积高光。乳白色与深绿色材料沿用原有双层几何、倒角和场景光照。参考图的纹理、立体边缘、背景和阴影未被嵌入 SVG。没有引入字体、外部图像、网络依赖、SVG 滤镜或新光源。

`faceUrl` 的 34 个键和文件名保持一致。首页、正式牌桌、原型、图册及复盘仍由 Three.js 纹理加载；教学、提示、实验室、结算牌组和复盘决策面板使用同源的 SVG。每个场景中重复牌型共享已缓存的纹理材质，场景离开后按原流程释放。引擎编码、实体 ID、存档和棋谱格式均沿用已有接口。

参考图中的轮廓由人工逐张视觉比照。交付图册按参考顺序呈现浏览器实际加载的 34 张牌。原参考图只存在于本次对话的图片消息中，未复制进项目，本地对照材料可配合该图逐张查看。原创重画仍与参考有细节差异，主要为「萬」字左下回锋、雀鸟尾羽曲度、八条折角的锐度和一筒花心齿纹。正视 SVG 与参考图的照片光泽也会因牌体光照而不同。

## 证据

- [参考牌序完整图](evidence/tile-art-final/final/reference-order.png) · [修改前后逐张对照](evidence/tile-art-final/final/before-after.png) · [实际三维图册](evidence/tile-art-final/final/gallery.png)
- [万子](evidence/tile-art-final/final/detail-man.png) · [筒子](evidence/tile-art-final/final/detail-pin.png) · [条子](evidence/tile-art-final/final/detail-sou.png) · [字牌](evidence/tile-art-final/final/detail-honors.png) · [重点牌面](evidence/tile-art-final/final/detail-focus.png)
- [雀鸟一条](evidence/tile-art-final/final/3d-Sou1.png) · [折形八条](evidence/tile-art-final/final/3d-Sou8.png) · [双层白板](evidence/tile-art-final/final/3d-Haku.png)
- [教学](evidence/tile-art-final/final/teaching.png) · [算法实验室](evidence/tile-art-final/final/algorithm.png) · [首次视觉检查](evidence/tile-art-final/round-one/reference-order.png)

## 性能与回归

同一 Intel UHD、Edge 硬件加速、1440×900 和固定开局夹具，依次采样修改前后。FPS 是发牌采样窗口内实际渲染帧除以窗口时长。

| 指标 | 修改前 | 修改后 |
| --- | ---: | ---: |
| 发牌呈现 FPS | 70.13 | 69.56 |
| 帧间隔 P95 | 24.4 ms | 24.4 ms |
| Draw Calls | 136 | 136 |
| 三角面 | 32,676 | 32,676 |
| 纹理资源 | 19 | 19 |
| 几何资源 | 16 | 16 |

本轮采样没有发现明显渲染开销变化。上个阶段的其它负载样本与本表分开记录。[修改前原始数据](evidence/tile-art-final/baseline/deal-profile.json) · [修改后原始数据](evidence/tile-art-final/performance/wall-performance.json)

新版 Node 42/42，旧版 Node 91/91。真实浏览器验证了七种视口、三维选牌、摸出牌、推荐高亮、吃碰杠、真实胡牌、保存恢复和下一局。休闲和挑战分别完成 167、129 个已提交动作的自然终局，结算积分与权威状态一致。固定种子棋谱通过逐动作一致性测试，浏览器完成历史导入、多视角、候选位置高亮和跳回终局。Vite 生产构建和 `/yugan-mahjong-web/` 子路径的三维图册、教学及算法页加载均通过。新版 5174、旧版 5173 均正常响应。

- [正常实桌](evidence/tile-art-final/final/formal-table.png) · [本家手牌特写](evidence/tile-art-final/final/hand-closeup.png) · [真实引擎夹具胡牌亮牌](evidence/tile-art-final/final/terminal-reveal.png)
- [正式出牌](evidence/tile-art-final/formal/06-discard.png) · [实际碰牌](evidence/tile-art-final/formal/fixture-pong.png) · [手机竖屏](evidence/tile-art-final/formal/formal-390x844.png) · [手机横屏](evidence/tile-art-final/formal/formal-844x390.png)
- [休闲自然终局](evidence/tile-art-final/formal/natural-casual-result.png) · [挑战自然终局](evidence/tile-art-final/formal/natural-challenge-result.png) · [历史复盘](evidence/tile-art-final/replay/replay-middle.png)

## 变更文件

本轮生产改动为 `scripts/draw-tiles.mjs`、`public/tiles/` 下的 34 份 SVG、`src/game3d/tiles.js` 的两种牌体材质。增加浏览器牌面证据、细分配色及字形测试和本报告。旧版 768px 局况文字与牌列重叠继续作为既有问题记录。

## 算法实验室与历史对局全宽布局

实验室采用左贴边、全高且独立滚动的导航。桌面宽度 280–320 px，正文和图表使用剩余宽度，手机通过原生模块选择器切换六个模块。总览保留源码对应的六个步骤，宽屏横向连成一条，窄屏沿垂直方向连接。三种手牌实验在宽屏并列展示输入和结果。策略对照和性能模块放大了图表，在图表下方分栏展示统计或复杂度说明。图表沿用原有 ResizeObserver，按实际容器重设画布。坐标、标题、图例和工具提示在实验室单独放大。

历史页将标题、战绩、筛选和自然滚动的列表对齐。统计口径为当前保留的已归档本机正式对局，胜率为胜局数除以本机总局数，包含流局。累计净积分只汇总有真实分值的本机对局，缺失时显示可用对局数或横线。导入棋谱和测试示例按来源显示。对照测试将同一份棋谱作为导入件再导入，确认本机战绩仍为 4 局、0 胜、4 负、0 流局及 −15 分。截图数据来自已存在的真实棋谱。这些记录放在独立测试浏览器的历史存储中。

两轮浏览器检查覆盖七种视口，复测修正了手机筛选栏宽度和手牌实验首屏图表高度。实验室测试覆盖六模块、自定义手牌、点击图表联动、Worker 暂停和恢复、结果导入和导出。历史测试覆盖真实战绩、筛选、排序、结算、棋谱导入和导出、三维复盘、单条删除及二次确认清空。关窗入口继续使用原有首页路由。

- 算法实验室 [修改前](evidence/tile-art-final/wide-layout/before/algorithm.png) · [全高导航和总览](evidence/tile-art-final/wide-layout/final/algorithm-overview.png) · [胡牌](evidence/tile-art-final/wide-layout/final/algorithm-hu.png) · [有效进张](evidence/tile-art-final/wide-layout/final/algorithm-shape.png) · [智能出牌](evidence/tile-art-final/wide-layout/final/algorithm-1440x900.png) · [策略对照](evidence/tile-art-final/wide-layout/final/batch-win-rates.png) · [性能](evidence/tile-art-final/wide-layout/final/performance.png)
- 历史对局 [修改前](evidence/tile-art-final/wide-layout/before/history.png) · [战绩及完整列表](evidence/tile-art-final/wide-layout/final/history-full.png)
- 手机 [实验室竖屏](evidence/tile-art-final/wide-layout/final/algorithm-390x844.png) · [实验室横屏](evidence/tile-art-final/wide-layout/final/algorithm-844x390.png) · [历史竖屏列表](evidence/tile-art-final/wide-layout/final/history-list-390x844.png) · [历史横屏列表](evidence/tile-art-final/wide-layout/final/history-list-844x390.png)
- [两页浏览器校验数据](evidence/tile-art-final/wide-layout/final/checks.json) · [算法功能回归数据](evidence/tile-art-final/wide-layout/final/browser-results.json)
