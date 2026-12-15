# 网页字体 · 方案 A

新版前端使用思源宋体搭配 MiSans。`src/fonts.css` 负责字体声明和回退。`src/style.css` 接入常规 UI 与表单。`src/launch.css` 设置首页「临桌」为 900（Heavy），副标题「余干麻将」为 500（Medium）。主要页面标题采用 600（Semibold），结算揭示标题采用 900。算法图表读取同一套正文字体配置。

## 字体来源和许可

- `LinzhuSerifSC.woff2` 取自 [Adobe 官方的思源宋体简中可变 WOFF2](https://github.com/adobe-fonts/source-han-serif/tree/release/Variable/WOFF2)。按项目源码字符裁剪，包含 824 个编码字符，保留 250–900 字重，大小为 262,672 字节。内部名称依据 SIL OFL 1.1 改为 Linzhu Serif SC。
- `MiSans-*.woff2` 来自 [小米官方 MiSans 网页字体服务](https://cdn-font.hyperos.mi.com/font/css?family=MiSans_VF:VF:Chinese_Simplify,Latin&display=swap)。保留覆盖项目字符的 26 个官方分片，共 1,790,332 字节。分片原样使用，`MiSans.css` 保留对应的 Unicode 范围。
- [思源宋体许可](../../../public/font-licenses/SourceHanSerif-OFL.txt)和 [MiSans 许可](../../../public/font-licenses/MiSans-License.pdf)位于 `public/font-licenses/`，随生产构建发布。网页入口的 `font-credits` 标注 MiSans 署名。

浏览器从本站加载 WOFF2。MiSans 按页面使用的字符加载分片，两种字体都配置了系统字体回退。此配置适用于网页界面文字。麻将牌面图片、模型和 Canvas 牌面文字由原有渲染路径提供。
