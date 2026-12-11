# 临桌 · 余干麻将三维前端

余干麻将课程项目的新版前端。Vue 3、Pinia 和 Vue Router 管理界面与状态，Three.js 和 GSAP 绘制三维牌桌与动画，ECharts 和 Web Worker 支撑算法实验及复盘分析。新旧前端共用规则与 AI 引擎。

## 本地运行

需要 Node.js 20.19+（20.x）或 22.12+，以及 npm。封存验证使用 Node.js 24.19.0 和 npm 11.17.0。

Windows 双击项目根目录的 `启动新版网页.bat`。脚本检查环境、按需安装依赖并启动或复用 [新版 5174](http://localhost:5174/#/home)。启动新服务时保留运行窗口。也可手动启动：

```powershell
cd frontend-v2
npm.cmd ci
npm.cmd run dev
```

旧版可在项目根目录双击 `启动网页.bat`，或执行 `npm.cmd run dev`，然后访问 [旧版 5173](http://localhost:5173/)。

## 页面入口

| 路由 | 功能 |
| --- | --- |
| `#/home`、`#/setup` | 首页、开局设置、继续存档 |
| `#/game` | 正式三维对局，包含休闲与挑战 AI、智能出牌提示和真实结算 |
| `#/rules` | 15 课交互式玩法教学 |
| `#/algorithm` | 六个算法模块，支持编辑手牌、批量博弈和导出 |
| `#/history`、`#/review?id=…` | 对局历史、结算、棋谱导入导出和三维逐步复盘 |
| `#/tiles`、`#/prototype` | 34 种牌面图册、独立三维原型 |

音乐、动作音效和中文语音可独立调整。浏览器通常需要一次用户交互才能播放。自然录音放到 `public/audio/voice/zh-CN/`，按清单命名后刷新。当前版本尚未附正式中文录音。 [配音文件清单](public/audio/voice/zh-CN/README.md) · [音频来源](STAGE-NINE.md)

## 构建与测试

在 `frontend-v2/` 执行 `npm.cmd run build`，输出到 `dist/`。通过 HTTP 静态服务器访问。Vite 使用相对资源路径，Vue Router 使用 Hash 路由，已在 `/yugan-mahjong-web/` 子路径验证资源和复盘加载。

```powershell
# 在仓库根目录执行，浏览器回归需新版服务已运行
node --test frontend-v2/tests/*.test.mjs
npm.cmd test
npm.cmd --prefix frontend-v2 run test:browser -- evidence/local-regression
```

封存基线为新版 Node 42/42、旧版 Node 91/91。新版七种模拟视口、休闲和挑战自然终局、生产构建和静态子路径通过。手机真机未测，SwiftShader 开局仍卡顿。旧版仍记录 768px 局况文字与牌列重叠，发牌动画断言在工作树和封存前 `HEAD` 独立快照均复现，预期四个飞行牌背节点、实际零个。 [第十阶段回归记录](STAGE-TEN.md) · [最终交接](FINAL-HANDOFF.md)

## 公开发布条件

本地稳定版使用 16 张 PNG 和 18 张 SVG。16 张 PNG 及参考图的公开再分发许可待确认，项目合成音乐和音效也需核实分发权限。公开部署前核对许可及 Git 历史，并用合规资源从干净副本验证。 [资源与发布清单](FINAL-HANDOFF.md)
