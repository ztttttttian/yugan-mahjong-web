# 女声资源与事件映射

路径相对于 `public/audio/voice/`。动作 8 个，牌名 34 个，系统 8 个。50 个文件均由 FFprobe 识别为 MP3。

## 牌种映射

牌种编号和名称来自 `web/src/engine/tiles.js`，牌面键来自新版的 `faceOfType`。

| 编号 | 牌名 | 牌面键 | MP3 |
| --- | --- | --- | --- |
| 0 | 一条 | Sou1 | tiles/tiao_1.mp3 |
| 1 | 二条 | Sou2 | tiles/tiao_2.mp3 |
| 2 | 三条 | Sou3 | tiles/tiao_3.mp3 |
| 3 | 四条 | Sou4 | tiles/tiao_4.mp3 |
| 4 | 五条 | Sou5 | tiles/tiao_5.mp3 |
| 5 | 六条 | Sou6 | tiles/tiao_6.mp3 |
| 6 | 七条 | Sou7 | tiles/tiao_7.mp3 |
| 7 | 八条 | Sou8 | tiles/tiao_8.mp3 |
| 8 | 九条 | Sou9 | tiles/tiao_9.mp3 |
| 9 | 一万 | Man1 | tiles/wan_1.mp3 |
| 10 | 二万 | Man2 | tiles/wan_2.mp3 |
| 11 | 三万 | Man3 | tiles/wan_3.mp3 |
| 12 | 四万 | Man4 | tiles/wan_4.mp3 |
| 13 | 五万 | Man5 | tiles/wan_5.mp3 |
| 14 | 六万 | Man6 | tiles/wan_6.mp3 |
| 15 | 七万 | Man7 | tiles/wan_7.mp3 |
| 16 | 八万 | Man8 | tiles/wan_8.mp3 |
| 17 | 九万 | Man9 | tiles/wan_9.mp3 |
| 18 | 一筒 | Pin1 | tiles/tong_1.mp3 |
| 19 | 二筒 | Pin2 | tiles/tong_2.mp3 |
| 20 | 三筒 | Pin3 | tiles/tong_3.mp3 |
| 21 | 四筒 | Pin4 | tiles/tong_4.mp3 |
| 22 | 五筒 | Pin5 | tiles/tong_5.mp3 |
| 23 | 六筒 | Pin6 | tiles/tong_6.mp3 |
| 24 | 七筒 | Pin7 | tiles/tong_7.mp3 |
| 25 | 八筒 | Pin8 | tiles/tong_8.mp3 |
| 26 | 九筒 | Pin9 | tiles/tong_9.mp3 |
| 27 | 东 | Ton | tiles/east.mp3 |
| 28 | 南 | Nan | tiles/south.mp3 |
| 29 | 西 | Shaa | tiles/west.mp3 |
| 30 | 北 | Pei | tiles/north.mp3 |
| 31 | 中 | Chun | tiles/red.mp3 |
| 32 | 发 | Hatsu | tiles/green.mp3 |
| 33 | 白 | Haku | tiles/white.mp3 |

## 动作和系统事件

| 已确认事件 | MP3 |
| --- | --- |
| CHOW | actions/chi.mp3 |
| PONG | actions/peng.mp3 |
| EXPOSED_KONG | system/minggang.mp3 |
| CONCEALED_KONG | system/angang.mp3 |
| ADDED_KONG | system/bugang.mp3 |
| HU | actions/hu.mp3 |
| SELF_DRAW | actions/zimo.mp3 |
| FLY_BAO | actions/feibao.mp3 |
| FOUR_BAO | actions/sibao.mp3 |
| DRAWN | actions/liuju.mp3 |
| 新局初始化 | system/game_start.mp3 |
| 本家获得可操作回合 | system/your_turn.mp3 |
| 三家胡牌 | system/triple_hu.mp3 |
| 本家获胜且未触发三响专用播报 | system/victory.mp3 |
| 确认终局后 | system/game_over.mp3 |

`actions/gang.mp3` 已入清单。三种杠使用各自的专用女声。双响缺少专用素材，省略普通胡牌叫牌。

## 文件清单

| 相对路径 | 字节数 |
| --- | ---: |
| actions/chi.mp3 | 12588 |
| actions/feibao.mp3 | 18231 |
| actions/gang.mp3 | 13842 |
| actions/hu.mp3 | 15096 |
| actions/liuju.mp3 | 16977 |
| actions/peng.mp3 | 13842 |
| actions/sibao.mp3 | 23873 |
| actions/zimo.mp3 | 15723 |
| tiles/east.mp3 | 18858 |
| tiles/green.mp3 | 18858 |
| tiles/north.mp3 | 16977 |
| tiles/red.mp3 | 18231 |
| tiles/south.mp3 | 20739 |
| tiles/tiao_1.mp3 | 15723 |
| tiles/tiao_2.mp3 | 16350 |
| tiles/tiao_3.mp3 | 18858 |
| tiles/tiao_4.mp3 | 18858 |
| tiles/tiao_5.mp3 | 15723 |
| tiles/tiao_6.mp3 | 18858 |
| tiles/tiao_7.mp3 | 16977 |
| tiles/tiao_8.mp3 | 15723 |
| tiles/tiao_9.mp3 | 16977 |
| tiles/tong_1.mp3 | 16350 |
| tiles/tong_2.mp3 | 16977 |
| tiles/tong_3.mp3 | 20739 |
| tiles/tong_4.mp3 | 20739 |
| tiles/tong_5.mp3 | 16350 |
| tiles/tong_6.mp3 | 20112 |
| tiles/tong_7.mp3 | 18231 |
| tiles/tong_8.mp3 | 18231 |
| tiles/tong_9.mp3 | 18858 |
| tiles/wan_1.mp3 | 16977 |
| tiles/wan_2.mp3 | 16977 |
| tiles/wan_3.mp3 | 18231 |
| tiles/wan_4.mp3 | 18858 |
| tiles/wan_5.mp3 | 16350 |
| tiles/wan_6.mp3 | 16350 |
| tiles/wan_7.mp3 | 16977 |
| tiles/wan_8.mp3 | 15096 |
| tiles/wan_9.mp3 | 18231 |
| tiles/west.mp3 | 20739 |
| tiles/white.mp3 | 16350 |
| system/angang.mp3 | 18231 |
| system/bugang.mp3 | 16977 |
| system/game_over.mp3 | 26381 |
| system/game_start.mp3 | 30143 |
| system/minggang.mp3 | 20112 |
| system/triple_hu.mp3 | 26381 |
| system/victory.mp3 | 25754 |
| system/your_turn.mp3 | 21992 |
