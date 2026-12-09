# 背景音乐资源与授权状态

| 曲目 | 仓库路径 | 文件格式 | 时长 |
|---|---|---|---:|
| 松间 · 大厅 | `web/public/assets/music/hall.wav` | RIFF/WAVE PCM，单声道、22,050 Hz、16 位 | 20.8 秒 |
| 听泉 · 牌桌 | `web/public/assets/music/table.wav` | RIFF/WAVE PCM，单声道、22,050 Hz、16 位 | 20.8 秒 |

两曲均由 [scripts/generate-music.js](../scripts/generate-music.js) 的 `scores` 数组提供原始 MIDI 音符序列，以 0.65 秒为一格写入 32 格，休止用 `null` 表示。脚本以基频和谐波合成，加入攻击与衰减包络、延迟声部和低八度声部，采样首尾按循环时长拼接。未使用外部音频、采样包或网络资源。运行 `node scripts/generate-music.js` 可重建文件，每首 917,324 字节。现有 `tap.wav` 为既有出牌音效，不属于这两首生成音乐。

**权利归属及公开再分发授权尚未确认。** 在公开部署或发布源码资源包前，请项目成员核对音符序列与合成脚本的贡献者、授权主体和适用范围，并保留书面记录。确认后按实际授权填写是否允许随仓库、静态网页或分发包发布，是否有署名及其他条件。


音符序列如下，按脚本原顺序记录。

- 松间：`62,64,69,null,67,64,62,null,57,62,64,67,69,null,74,null,72,69,67,null,64,67,69,null,62,null,57,60,62,64,62,null`
- 听泉：`50,57,62,64,67,64,62,57,55,62,67,69,67,62,57,null,52,59,64,67,64,59,55,52,57,60,64,67,64,60,57,null`


## 阶段三动作音效

`web/public/assets/effects/` 中的 17 个 WAV 由 `node scripts/generate-effects.js` 可重复生成。合成使用固定种子的噪声、低通平滑、谐波和衰减包络，未使用外部音频、网络素材或商业游戏配音。均为 22,050 Hz、16 位、单声道 PCM，时长 0.08–0.70 秒。

| 场景 | 文件名 |
|---|---|
| 界面点击、开局、洗牌、发牌 | `ui.wav`、`open.wav`、`shuffle.wav`、`deal.wav` |
| 摸牌、出牌、本人摸宝 | `draw.wav`、`discard.wav`、`draw-bao.wav` |
| 吃、碰、明杠、暗杠、补杠 | `chow.wav`、`pong.wav`、`exposed-kong.wav`、`concealed-kong.wav`、`added-kong.wav` |
| 胡、飞宝、亮四宝、流局、结算 | `hu.wav`、`fly-bao.wav`、`four-bao.wav`、`drawn.wav`、`settle.wav` |

新生成音效的权利归属及公开再分发许可也待项目成员确认。

## 阶段四中文播报

本阶段未纳入中文录音。浏览器可从本机中文语音列表选择后备音色，但本机 Edge 实测合成失败。 Windows 能枚举中文音色，SAPI 试写 WAV 返回 `0x80045040`，也未获得对应生成录音的再分发许可。未使用在线语音服务。

已实现本地片段优先播放。由成员录制并取得网页播放及资源再分发的书面许可后，将片段加入 `web/public/assets/voice/` 并在 `web/src/local-voice.js` 的 `APPROVED_VOICE_CLIPS` 注册 `./assets/voice/文件名.wav`。保留录制人、录制日期、版本、许可范围和署名要求。

| 台词 | 文件 | 台词 | 文件 |
| --- | --- | --- | --- |
| 吃 | `chi.wav` | 碰 | `peng.wav` |
| 杠 | `gang.wav` | 胡了 | `hu.wav` |
| 自摸 | `zimo.wav` | 飞宝 | `feibao.wav` |
| 四宝 | `sibao.wav` | 流局 | `liuju.wav` |

建议使用 16 位 PCM 单声道 WAV、22,050 或 44,100 Hz，每条约 0.3–1.5 秒，去除口误、背景音乐、过长静音和削波。留 20–60 毫秒首尾缓冲，峰值控制在约 −3 dBFS，八段响度尽量一致。用浏览器验证解码、音量、真实播放和退出取消后，再由成员戴耳机听辨每句。动作音效的解码测试不作为中文台词已录制或已试听的依据。

## 2.5D 牌桌掷骰音效

骰子碰撞使用 `web/public/assets/effects/dice.wav`。现有 `node scripts/generate-effects.js` 以固定种子的噪声和短谐波脉冲合成该片段，格式为 22,050 Hz、16 位、单声道 PCM，时长 0.34 秒。它使用原有动作音量和音效开关，在跳过、暂停或离桌时随牌桌音效清理。音源无外部采样，既有资源发布许可状态见上文。
