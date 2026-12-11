# 临桌 · 余干麻将第十阶段

开发分支 `feature/frontend-experience`，起点 `519bf0e`。修改前暂存区为空。工作树差异、可纳入 Git 的未跟踪文件清单与副本，以及全部 34 张旧牌面备份在 `artifacts/stage-ten-backup/`。

## 牌面与反馈样式

四万的外框和内笔、七万的竖弯钩、東南西北、中和繁体發统一改用准确字形的闭合矢量轮廓。按参考图调整字框、位置和字重。白板重绘为圆角外框、双层结构和内框四斜角。其余 25 份 SVG 逐文件 SHA-256 核对一致。原有运行时贴图路径、牌种键、纹理尺寸和规则数据不变。

八个汉字的源字形为 LXGW WenKai TC Bold，许可为 SIL OFL。项目保留许可证和已提取的 SVG 路径，网页不加载字体文件。字形结构已校正，笔锋仍与参考照片里的雕刻字有差异。参考图仅用于会话内比照，项目提供本轮新旧同尺寸对照。[字体源](https://github.com/google/fonts/tree/main/ofl/lxgwwenkaitc) · [许可证](scripts/LXGW-WenKai-TC-OFL.txt)

教学练习反馈改为浅绿圆角，算法流程说明和开局提示移除了单侧色条。实验室选中项保留浅绿色背景、文字和图标。历史统计隔线、实验输入与结果分隔、导航边界和焦点轮廓均为结构或交互线条，继续保留。

## Three.js

当前牌桌已经共用牌体几何和材质、按牌种缓存纹理、批量绘制匿名牌墙，并在静止时按需绘制。本轮减少了已处于目标姿态的牌在校准时的重复变换，预计算固定牌体子网格的局部矩阵。每帧世界变换仍随父对象移动。相机、阴影、牌数及动画队列保持原有设置。新增帧时间中位数及实际像素比采样。

硬件和软件基线均为 Edge 无头浏览器、1440×900、固定开局。以 `renderer.render` 提交次数计帧。第一轮硬件回归在多套测试并发时约 40.27 FPS，软件约 7.12 FPS，基线分别为 69.02 FPS 和 9.06 FPS。后续串行复测另存。该轮数据未证明帧率提升。

| 样本 | FPS | P95 | Draw Calls |
| --- | ---: | ---: | ---: |
| Intel UHD 基线 | 69.02 | 24.3 ms | 136 |
| Intel UHD 并发回归 | 40.27 | 48.5 ms | 136 |
| SwiftShader 基线 | 9.06 | 133.4 ms | 136 |
| SwiftShader 并发回归 | 7.12 | 266.6 ms | 136 |

[硬件基线](evidence/stage-ten/before-hardware/wall-performance.json) · [软件基线](evidence/stage-ten/before-software/wall-performance.json) · [硬件回归](evidence/stage-ten/after-hardware/wall-performance.json) · [软件回归](evidence/stage-ten/after-software/wall-performance.json)

## 验证资料

- [九张修改前后](evidence/stage-ten/final/nine-before-after.png) · [完整图册](evidence/stage-ten/final/reference-order.png) · [实桌手牌](evidence/stage-ten/final/hand-closeup.png) · [胡牌翻开](evidence/stage-ten/final/terminal-reveal.png)
- [答对反馈](evidence/stage-ten/after-hardware/rules-correct.png) · [答错反馈](evidence/stage-ten/after-hardware/rules-wrong.png) · [七视口与动态牌墙](evidence/stage-ten/after-hardware/stage-six-browser.json)

当前原始 AI 追踪仍提供实际动作和原始用时，候选分项与原始理由仍需要成员 B 提供决策调用内的可选只读回调。音频和中文录音状态沿用第九阶段，正式自然中文录音仍待提供。公开分发前需要确认音乐和音效许可。

旧版的 768px 局况文字重叠继续作为既有问题。正式提交前可逐项复核本轮截图、棋谱和音频许可，待阶段确认后再在现有开发分支提交和部署。
