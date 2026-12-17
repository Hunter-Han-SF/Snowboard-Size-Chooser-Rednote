<div align="center">

<img src="docs/assets/jones-wordmark-dark.png" width="180" alt="Jones Snowboards" />

# Jones Next Astra · 雪板尺码选择助手

**在小红书内离线运行的选板 · 选码 · 站姿 H5 小工具，R 系列当前版本 R8。**
冰川白界面、多滑手档案、自选 LINEUP 与 14 款分享海报，48 款 Jones 雪板逐码核对。

[![Version](https://img.shields.io/badge/version-R8-d2611f?style=flat-square)](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8)
[![License](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/%E5%B0%8F%E7%BA%A2%E4%B9%A6-%E5%B0%8F%E5%B7%A5%E5%85%B7-ff2442?style=flat-square)](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/)
[![Runtime](https://img.shields.io/badge/runtime-offline%20H5%20%C2%B7%20ES2017-1f6feb?style=flat-square)](#-本地运行和验证)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen?style=flat-square)](#-本地运行和验证)
[![Catalog](https://img.shields.io/badge/catalog-48%20boards%20%C2%B7%20276%20sizes-8b949e?style=flat-square)](data/jones-specs.md)
[![Posters](https://img.shields.io/badge/posters-14%20themes-d2611f?style=flat-square)](#-功能一览)

[⬇️ 下载小红书上传包](dist/jones-26-27-size-helper.zip) · [📦 R8 Release](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8) · [📘 63 页设计指南](docs/jones-next-astra/Jones-Next-Astra-UI-02-R8-Design-Guide-Lite.pdf) · [🚀 快速开始](#-快速开始) · **[English](README.en.md)**

<br/>

<img src="docs/screenshots/home.webp" width="200" alt="首页" />
<img src="docs/screenshots/detail.webp" width="200" alt="雪板详情" />
<img src="docs/screenshots/result.webp" width="200" alt="适配结果" />
<img src="docs/screenshots/xray.webp" width="200" alt="结构透视" />

<img src="docs/screenshots/compare.webp" width="200" alt="型号对比" />
<img src="docs/screenshots/finder.webp" width="200" alt="型号搜索" />
<img src="docs/screenshots/poster-air.webp" width="280" alt="分享海报 · 追雪" />

</div>

> **两条产品线，并行且互不影响**　本分支 `jones-next-astra` 是 **Jones Next Astra** 的唯一开发线，版本号一律以 **R** 开头（当前 **R8**）。[`main`](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/blob/main/README.md) 是另一条独立产品线（V 系列，当前 V2.5.1）。两线自 `v2.5.1` 分叉后各自演进，功能、修复和发版都不跨线同步。详见[版本线与版本历史](#-版本线与版本历史)。

## 目录

<table>
<tr><td>✨ <a href="#-功能一览">功能一览</a></td><td>🚀 <a href="#-快速开始">快速开始</a></td><td>🧭 <a href="#-使用方法">使用方法</a></td></tr>
<tr><td>📊 <a href="#-如何解读结果">如何解读结果</a></td><td>📐 <a href="#-如何给候选尺码排序">候选尺码排序</a></td><td>🔒 <a href="#-分享和隐私">分享和隐私</a></td></tr>
<tr><td>👤 <a href="#-多滑手档案">多滑手档案</a></td><td>⭐ <a href="#-收藏和历史">收藏和历史</a></td><td>🧾 <a href="#-数据来源与取舍">数据来源与取舍</a></td></tr>
<tr><td>🔧 <a href="#-本地运行和验证">本地运行和验证</a></td><td>🧩 <a href="#-项目结构">项目结构</a></td><td>🧬 <a href="#-用官方手册重新生成数据">用手册重新生成数据</a></td></tr>
<tr><td>🎨 <a href="#-设计资料与历史交付">设计资料与历史交付</a></td><td>📌 <a href="#-版本线与版本历史">版本线与版本历史</a></td><td>📜 <a href="#-声明与许可">声明与许可</a></td></tr>
</table>

## ✨ 功能一览

<div align="center">
<table>
<tr>
<td align="center"><img src="docs/screenshots/detail.webp" width="240" alt="雪板详情" /><br/><b>首页与雪板详情</b><br/><sub>点型号进入详情，地形评分突出最高分（含并列），板型与轮廓并排，按尺码查规格，「用这款选码」直接带入</sub></td>
<td align="center"><img src="docs/screenshots/story.webp" width="240" alt="更多雪板信息" /><br/><b>更多雪板信息</b><br/><sub>适用场景、板型与轮廓、滑行特点分层展示，设计故事默认收起，缺项自动隐藏</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/quiz.webp" width="240" alt="30 秒速查选板" /><br/><b>30 秒速查选板</b><br/><sub>成人 8 题、儿童 7 题，每题配手册实景图，最多推荐 3 款并保持排名</sub></td>
<td align="center"><img src="docs/screenshots/result.webp" width="240" alt="适配结果" /><br/><b>适配结果与依据</b><br/><sub>两条刻度标出体重与鞋码在手册区间的位置，完整规格与站姿、其他尺码与板款、选码依据一屏可达</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/xray.webp" width="240" alt="结构透视" /><br/><b>结构透视</b><br/><sub>扫描线查看板面、构造与侧视轮廓，支持中缝半剖、全板透视与多板同步扫描</sub></td>
<td align="center"><img src="docs/screenshots/trio-scan.webp" width="240" alt="三板同步扫描" /><br/><b>三板同步扫描</b><br/><sub>型号对比里一条扫描线同时扫过 A / B / C，点列头换型号</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/stance.webp" width="240" alt="站姿与鞋底视图" /><br/><b>站姿俯视与鞋底视图</b><br/><sub>前后脚的脚尖、脚跟出界量分别标出，鞋底视图沿板身翻转，只把伸出板刃的鞋底标为橙色</sub></td>
<td align="center"><img src="docs/screenshots/compare.webp" width="240" alt="型号对比" /><br/><b>型号对比与对比记忆</b><br/><sub>换板、换码、增删列后自动记住自选组合，返回时用当前身体数据重新核对，「恢复推荐」一键清除</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/profile.webp" width="240" alt="多滑手档案" /><br/><b>多滑手档案</b><br/><sub>为每位滑手新增、命名和保存预设，首页一键切换，访客模式单独填写不记录</sub></td>
<td align="center"><img src="docs/screenshots/profile-editor.webp" width="240" alt="档案编辑" /><br/><b>图卡与标签式偏好</b><br/><sub>操控偏好用图卡点选，常滑地形与玩法用标签点选，再点一次取消</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/lineup.webp" width="240" alt="自选 LINEUP" /><br/><b>自选 LINEUP</b><br/><sub>选两到三款型号、尺码与排名，直接沿用对比表，应用到海报与导出</sub></td>
<td align="center"><img src="docs/screenshots/lineup-applied.webp" width="240" alt="LINEUP 海报" /><br/><b>LINEUP 海报</b><br/><sub>按自选顺序排列，笔记和评论沿用同一排名与尺码</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/posters.webp" width="240" alt="14 款海报背景" /><br/><b>14 款分享海报</b><br/><sub>追雪、黑白山脊、山野地图、日照金山、刃线、逐日、镜中焰、月下狼影、凌空、像素雪浪、绒雪、鸦羽、霓虹缆车、岩角</sub></td>
<td align="center"><img src="docs/screenshots/share.webp" width="240" alt="隐私模式" /><br/><b>隐私模式</b><br/><sub>只展示当前单板的型号、尺码、规格与结论，隐藏其他推荐及滑手数据；手动选择的背景会保留</sub></td>
</tr>
</table>
</div>

## 🚀 快速开始

| 场景 | 做法 |
| --- | --- |
| **小红书上传** | 从 [R8 Release](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8) 下载附件 `Jones-UI-02-R8-Minitool.zip`（即 [dist/ 下的 ZIP](dist/jones-26-27-size-helper.zip)），直接上传小红书创服平台。包内根目录即 `index.html`，无需构建，离线运行。 |
| **本地预览** | 推荐在仓库根目录运行 `python -m http.server 8080 --bind 127.0.0.1 --directory minitool`，打开 <http://127.0.0.1:8080/>。双击 HTML 时部分浏览器限制读取本地图片像素，海报会回退为简化效果。保存、评论、发笔记和原生分享由小红书容器提供。 |
| **参与开发** | 回归与打包只需 Python 3.10+ 和 Node.js 18+，见[本地运行和验证](#-本地运行和验证)。 |

<p align="center"><img src="docs/screenshots/poster-lineup.webp" width="260" alt="LINEUP poster" /></p>

## 🧭 使用方法

- **查找型号**　首页点型号浏览，点「搜索」直接输入。型号对比、同款双码和反查页点板图也能查找。列表按系列名称首字母分组，可点右侧字母跳转，或按人群、板型和玩法筛选。支持名称片段、缩写、部分中文别名和尺码，如 `MT`、`女款 旗舰`、`159W`。尺码只用来筛选有该规格的型号，个人适配仍按滑手数据计算。在「最近与收藏」优先展示最多三款，帮别人选板时隐藏。搜索词不会写入档案或历史。
- **雪板详情**　点型号进入详情。地形评分标出最高分，并列时同时高亮，板型与轮廓并排呈现。按尺码查看板长、板腰、有效边刃与侧切，点「用这款选码」后按身体数据和偏好重新计算。无完整资料的套装只显示已有内容。
- **结构透视**　点首页板图或「结构透视」，拖动扫描线或点两侧标注，查看板面、构造和侧视轮廓。也可以切换到中缝半剖和全板透视。在「雪板对比 → 型号对比」点「结构透视对比」横幅，可同步扫描当前选中的雪板，点列头换型号。入口使用所选型号的真实板面和构造图，每次进入对比最多演示两次，启用减少动态效果后显示静态预览。键盘可用方向键微调、Home 和 End 查看两端。
- **问卷选型号**　成人回答 8 题，儿童回答 7 题。先选男款、女款或儿童，再区分普通板与分离板。成人会同时考虑通用款。问卷最多列出三款符合条件的雪板，切换卡片时保持排名。跳过鞋码会标记待确认，临界或不建议的结果不会用来补足三款。
- **对比型号**　从首页、问卷、精确选码或问卷转精确调参进入，首次按同一套排名显示最多三款符合条件的雪板。A、B、C 依次对应前三名。点板图换型号，点下方尺码换码。换板、换码、增删列或对比已选收藏后自动记住自选组合。返回页面时沿用所选板款和尺码，使用当前身体数据重新核对适配。点「恢复推荐」可清除这组选择。默认以 A 为基准，切换基准可查看其余板款与它的差值，顺序不变。「只看差异」隐藏相同参数。地形评分仅在同项有不同分数时突出最高分，并列时一起标出。输入完整站姿后可比较最大单侧出界估算。
- **同款双码**　选择两个不同尺码，直接查看 B 相比 A 的板长、板腰和有效边刃差值。只有一个尺码的型号会显示说明。双码和反查共用一组选择，独立于型号对比。点「恢复默认」可清除这一组。
- **反查尺码**　点板图和尺码分别更换型号和尺码，逐项核对体重、鞋码和板腰，查看超出范围的差值及可用的同款推荐。
- **查尺码**　输入身高 75–205 cm、体重 10–150 kg 和雪鞋 EU 24–50。体重支持一位小数，鞋码支持半码，也可以跳过。点「其他尺码与板款」查看备选。这里的「雪板对比」默认进入型号对比，可切换至双码对比或尺码反查。「手册与选码说明」位于其下。「完整匹配依据与参数」先展示结论与关键差距，再按表格核对输入值及建议范围，并用板图标明板头、板腰和板尾宽度。点击任一尺码即可重新核对。
- **看站姿**　填写前后脚角度和鞋码或实测鞋底长度。可补充站距和固定器居中偏移，查看前后脚的脚尖、脚跟各自超出板边多少。偏移量向脚尖为正，向脚跟为负。「俯视」展示板面和固定器。「鞋底」沿板身长轴翻转，露出板底，仅将超出板刃的鞋底标为橙色。档案中的站姿图以当前型号中间尺码示意脚位，不提供出界结论。实际估算按选中的尺码进行。
- **保存与分享**　从问卷或精确选码结果打开预览，点按海报放大。默认展示当前板款和尺码，可轻扫换图，或点「全部」浏览 14 款背景。单板和型号对比均提供追雪、黑白山脊、山野地图、日照金山、刃线、逐日、镜中焰、月下狼影、凌空、像素雪浪、绒雪、鸦羽、霓虹缆车和岩角。凌空中滑手脚下的板底跟随选中板款，对比版使用第一款，儿童套装使用盒内单板。
- **自选 LINEUP**　分享预览的「型号对比」优先读取已保存的对比表，未自选时使用本次推荐。点「编辑阵容」可再修改，也可在「雪板对比 → 型号对比」点「分享型号对比卡」，直接带入当前的型号和尺码。点板图搜索或移除型号，点尺码选择这款板实际提供的规格，用上下箭头调整排名。可选两款或三款不同型号。若自选列表或推荐不足两款，分享预览会直接进入补选。点「应用到海报」更新预览和导出，可取消未应用的修改或恢复初始选择。
- **排名与隐私**　自选卡标明「按自选顺序排列」，笔记和评论沿用自选排名与尺码。评论回流到第一款。海报里调整排名不会改动推荐或已保存的对比表。同一条结果重新打开分享时可继续编辑。重新选码、关闭工具或修改型号对比表后，分享预览会重新读取对比表。

## 📊 如何解读结果

| 状态 | 条件 | 建议 |
| --- | --- | --- |
| 规格匹配 | 体重、最佳鞋码和适用的板腰要求均满足 | 在可选范围内按玩法取舍 |
| 待确认鞋码 | 体重合适，用户跳过鞋码 | 补填雪鞋标签上的欧码，再确认板宽 |
| 临界尺码 | 体重和板腰满足，鞋码与手册最佳区间相差半码 | 带雪鞋实际试装 |
| 不建议 | 体重在范围外、板腰不足或鞋码偏差超过半码 | 该尺码仅供对照，优先检查其他尺码或型号 |

结果框里的两条刻度分别表示体重与雪鞋欧码在当前尺码手册区间的位置。切换到手动对照时两项独立更新。超出范围的圆点放到对应端点外侧，文字给出实际差距。鞋码未填时只显示手册范围。箭头表示该端开放，`77–100+ kg` 的 100 kg 仍有参考刻度，超过该数字也可能满足体重要求。板腰不足时另列差值。尺码旁只保留板宽版本、Big Horn 和新品标记。

## 📐 如何给候选尺码排序

本章沿用分叉时主线的选码算法：`recommend.js` 与 `data.js` 和 `main` 保持一致，R 系列未改动排序规则。

同款先筛体重，再核对通用板腰下限和手册最佳 EU 区间。跳过鞋码时优先无后缀尺码，结果保留待确认。EU 44 以下优先常规宽度。所有手动尺码也要单独核对，临界、超范围和宽度不足都不能靠排序加分变为匹配。

1. **体重位置**　同一体重处在不同尺码的推荐区间中，越接近区间中部，对基准板长的影响越大。相同长度的不同宽度只计一个长度档。开放区间保留真实下限，对超过印刷值的体重逐渐减小权重，排序只参考至同型号最大印刷上限。结果图中不把开放档画成封闭区间。
2. **尺码连续性**　鞋码分界处参考相邻半码的合格板长中心，最多修正 1 cm。EU 46 和 46.5 共用一档。相邻鞋码只参与计算目标，用户能选的匹配尺码仍由本人鞋码决定。
3. **相邻尺码**　多档符合要求时，先比较各自的体重余量、鞋码和板腰，再结合板型、操控偏好和站姿选择。两码接近时，结果页对照实际板长、板腰和有效刃。相同装备下，短而宽的尺码能增加装靴余量，换刃也可能更费力。选择「灵活优先」时，候选板腰不能比已经核对过装备的均衡基准更宽。超出手册体重范围的尺码仅供对照。
4. **偏好与水平**　先求均衡基准，再按偏好给目标板长加减 2–3 cm。均衡模式才按水平微调，成人入门目标减 2 cm，高阶加 1.5 cm。偏好或水平单独引起的最终变化不得超过 4 cm，也不会反向选码。体重或鞋码改变导致原码不再合格时，仍会按新范围重新筛选。
5. **特殊板型**　儿童板按当前体重选择，最多微调目标 1 cm，不预留成长长度。Storm Chaser、Hovercraft、Mind Expander、TwinCraft 系列采用短宽板策略，收窄偏好调整量。刻滑板兼顾有效边刃与板宽余量，全山自由式板选长更保守，野雪及分离板选稳定时目标可增加 3 cm。
6. **站姿复核**　双脚角度齐全时，用实填外底长度，缺省时用 EU 估算。站距未填时按每个尺码的手册参考站距，用鞋底投影和脚位估宽计算最大单侧出界。实测外底下，EU 44 以下的常规候选均估计超过 2 cm 时，额外比较同样合格且估算出界更小的宽版。站距超过板长 68% 或有效刃长时提示核对。算法未建模真实孔位后移、鞋壳和固定器高度，请装靴复核。
7. **结果解读**　前两档的内部排序分相差不超过 4 分时提示两码接近。体重接近上下限、板长需要试滑确认或单侧估计出界超过 2 cm 时提示复核。可点备选卡切换，或打开双码对比。没有满足要求的尺码时只显示对照与差距。

内部权重由本项目设定，尚未通过大样本试滑校准。分数仅用于同款候选排序。未填鞋码时先按体重初选，补填雪鞋欧码后才能核对鞋码与板宽。

`tests/sizing-matrix.js` 固定身高 175 cm、进阶、均衡，遍历 40 款成人和通用板，体重 40–110 kg 每 1 kg 一档，EU 35–49 每半码一档。另检查手册体重上下界相邻 0.1 kg 的变化，并对有多个合格尺码的输入模拟偏好和站姿变化。各组合等权，统计用于发现算法退化。

### 速查选板、型号对比和精确选码的共同排名

[校对表](data/quiz-priorities.json) 按人群、普通板或分离板、地形、水平和偏好记录 159 组优先型号。成人每个人群 72 组，儿童 15 组。150 组各有三款，儿童分离板 9 组仅有 Solution Junior。表中只保存确认的 459 个型号名次，不保存校对样本的身体数据、尺码、备注或其余名次。

问卷、默认型号对比和精确选码「更多选择」中的「其他符合条件的型号」共用同一份前三名。先逐款为当前滑手计算尺码，再按场景保留符合条件的优先型号。若有空位，其余合格型号按地形、硬度、玩法偏好和个人适配评分补入。入门场景补位时优先其他合格款，最后考虑 Ultralight Project X。跳过鞋码时沿用同一玩法顺序，标明待确认鞋码。没有合格型号时可手动添加对照。没有自选时，双码对比和反查以当前查看的型号与尺码为起点。

当前尺码为临界或不建议、没有同款合格备选，或触发复核条件时，精确选码会显示「其他符合条件的型号」。从前三名中去掉当前款，其余型号的顺序和推荐尺码保持不变。当前款在榜内时最多显示两款，在榜外时最多显示三款，没有其他合格型号时隐藏。手动选择尺码不改变排名。

精确选码和默认对比按所选型号区分普通板与分离板。通用板沿用本次选板最近使用的男款或女款分组，首次默认男款。该分组不写入档案。未选风格时，成人普通板按全山、分离板按综合登滑、儿童普通板按机道练习。道内和全山自由式归入全山，自由式和平花归入公园，分离板粉雪冲浪归入野雪深粉。儿童型号顺序使用问卷的固定均衡组。

更新校对表时可在本地运行 `python tools/import_quiz_review.py <校对文件.json> --backup <保存副本.html>`，再运行 `python tools/build_data.py`。导入脚本加 `--check` 可只核对顺序。生成的上传包不包含原始校对文件。

`tests/quiz-matrix.js` 会逐项核对前三名的规格、顺序、去重和缺位处理。传入解压目录可直接测试上传包。`tests/compare-ranking-browser.js` 对照填写和跳过鞋码两种情况，检查各入口的默认型号对比，以及手动选择不合适的尺码后，其他型号与问卷排名、尺码是否一致。

### 离线复核试滑反馈

如有经授权的匿名试滑记录，可用 `node tools/evaluate_rides.js tmp/rides.json` 比较实际偏好与推荐。末尾可加解压后的工具目录，以同一批样本复测不同版本。文件是 JSON 数组，每条记录对应一个型号的一次试滑，`preferred` 是试滑后选定的实际尺码。下方仅为格式示意。

```json
[{"model":"Men’s Frontier 2.0","input":{"H":175,"W":76,"EU":44,"level":"mid","pref":"none"},"preferred":"158W"}]
```

脚本只在本地统计首选、两项备选、其他合格尺码、缺少鞋码及超出规格的条数。网页不采集反馈，也不会自动修改权重。用独立的试滑样本评估调参结果，避免将调参用的记录重复当成验证数据。

## 🔒 分享和隐私

**分享预览默认关闭隐私模式。** 单板版包含身高、体重、鞋码和偏好，算出站姿数据后还会显示站姿角度。对比版展示推荐或自选的板款、排名和规格，不含滑手数据。开启隐私模式后只展示当前单板的型号、尺码、板腰、有效边刃、侧切半径和适配结论，隐藏其他推荐及滑手数据。手动选择的背景会保留，隐私模式未手选时使用「追雪」。隐私开关只作用于本工具「保存与分享」中的预览和导出，原结果页仍显示本人数据。自行截屏或使用其他入口分享前请留意当前画面。

| 预览操作 | 行为与平台条件 |
| --- | --- |
| 存相册 | 用户单独点击 [保存图片](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-save-image)，需要 9.42+。拒绝权限时提示检查权限，保存后停留在预览。 |
| 写笔记 | 单独打开[笔记编辑页](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-post-note)，带入当前卡片及简短说明。文字不带身体数据，用户可编辑或取消。 |
| 分享选板卡 | [原生分享](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-share)需要 9.53+ 全屏容器。站内私信用预览图片，站外由宿主截取页面生成海报。调用时隐藏结果页及预览按钮，只保留本次卡片。 |
| 分享小工具 | 同一分享接口使用 `type: card`，截图期间展示工具介绍。回到预览时恢复隐私模式。原生分享由平台限制每人每工具每天最多 10 次，回调不表示送达。 |
| 去评论区 | [评论接口](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-interaction)需要 9.49+。预览草稿后选择「仅带文字」或「带图继续」，宿主会关闭工具并打开评论区。设置 `saveToAlbum: false`，图片句柄无效时留在预览中。 |

评论快照只保存格式版本、型号和尺码。如果宿主从评论返回时在 `launchOptions.miniToolSnapshotInfo` 提供有效字符串，首页会显示反查入口。校验型号和尺码后，用户点击可按自己当前的表单重新核对。快照不会覆盖档案或表单。返回字段位置与实际截图时机需在小红书真机上核对。

1080 × 1440 的 Canvas 导出为 JPEG。「存相册」仅在按钮的可信 `click` 事件内直接调用 `saveImageToPhotosAlbum`，同步传入小于 1 MiB 的当前预览图片数据 URI。程序生成的点击、打开预览、切换隐私模式及其他分享操作均不会写入相册。拒绝或取消授权后不会自动重试。

笔记、站内图片分享和带图评论使用 [writeTempFile](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-write-temp-file) 生成临时文件，不保存句柄。笔记和站内图片分享可回退到本地数据 URI，带图评论必须取得有效句柄。用户取消后立即结束本次操作。未确认版本或方法缺失时隐藏依赖该能力的操作。

窗口布局优先使用启动快照。9.49+ 调用 [getWindowInfo](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-window-info) 实测，尺寸变化和页面恢复可见后重新读取。9.55+ 优先避让整个胶囊，否则使用返回、作者和分享按钮的实际矩形。顶部取遮挡下缘与安全区上沿的较大值，同时避开底部、左右安全区及左侧手势区域。无法测量时使用 CSS 安全区和常规留白。

## 👤 多滑手档案

首次打开可以直接选板。在「滑手档案」里为每位滑手新增、命名和保存预设。首页点「切换滑手」或在身体数据页点「从档案填入」即可切换。旧档案沿用原本机加密缓存键，首次写入时升级为 v2，原滑手默认名为「我」。自选对比按滑手独立保存，只记录型号、尺码和顺序。使用支持加密缓存的小红书客户端时可以跨次恢复，其他环境仅本次有效。未建档时的自选组合会随首位滑手保留。旧版收藏与历史仍按原型号和尺码打开，同时用当前算法核对适配。

| 操作 | 结果 |
| --- | --- |
| 首页精确选码 | 「记住我的滑手信息」默认关闭。勾选后点击「找到我的尺码」，通过输入校验并得出结果时才创建档案。 |
| 首次完成成人问卷 | 结果页可以「保存到本机」或「暂不保存」。选过的型号与尺码不会写进档案。 |
| 再次打开 | 自动选中上次使用的滑手，填入身体数据、水平、风格、偏好和站姿。读取期间如果已经开始填写，保留本次输入。成人问卷自动预填可用字段，仍可逐题修改。 |
| 临时调整 | 首页和结果页会显示与档案的差异。「恢复档案」撤销临时修改，「更新档案」才会保存新值。问卷更新时保留未询问的站姿与测量值。 |
| 编辑档案 | 首次点「建立滑手档案」直接进入编辑页，确认后点「保存并使用」。操控偏好用图卡点选，常滑地形与玩法用标签点选，再点一次取消。手选或已保存的偏好优先保留。取消或关闭不提交。删除只影响当前滑手，有其他预设时会自动切换到下一位。各滑手共用设备上的收藏和历史，档案昵称不写入历史或分享卡。 |
| 帮别人选板 | 点「切换滑手」里的「帮别人选板」，单独填写对方的数据。此时隐藏个人档案、收藏与历史，不记入本次或设备历史。访客的自选对比仅在本次访客模式内保留，退出时清除。点击「返回我的选板」恢复本人档案，没有档案则恢复进入前的有效输入。 |
| 给孩子挑 | 儿童问卷始终单独填写，完成时进入帮别人选板模式。仅在首页切换雪板型号仍沿用当前滑手。直接替孩子查尺码时请先点「切换滑手」里的「帮别人选板」。 |

## ⭐ 收藏和历史

- **收藏**　只记录型号和尺码。打开时使用当前输入重新核对。勾选同款两个尺码进入双码对比，选择不同型号进入型号对比。
- **历史**　保留最近 20 次不同的选码结果和当时的输入。重复查看会移至最前。默认仅在本次打开期间保留。用户在「历史」中主动开启设备留存后，才会写入本机。关闭留存会移除设备副本，点击「清空历史」可同时清除本次记录。档案、收藏和历史可以分别管理。

持久化使用小红书 9.46.0 起支持的 [Storage API](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-storage)，对 `jones.2627.library.v1` 使用 `encrypt: true`。数据只在本机，不提供云同步。浏览器、版本未知、接口缺失或版本过低时使用页面内存，不写浏览器存储。读取或校验失败时暂停写入，设备没有确认写入时保留当前更改并提示重试。卸载或清理缓存可能丢失数据。

<p align="center"><img src="docs/screenshots/favorites.webp" width="240" alt="Favorites" /></p>

## 🧾 数据来源与取舍

- 仓库根目录的 `2627 Jones Catlog.pdf` 是本版产品数据来源。第 134–138 页共 **48 款、276 个尺码**，含 40 个开放体重上限。男款 Stratos 164W 的 `73–95 kg. +` 按 `73–95+ kg` 处理，最佳鞋码 US 11+、EU 44.5+。英磅与公斤换算有差异时保留印刷公斤值。第 49–88 页提供产品介绍、地形评分和板图。两款儿童套装没有独立的地形评分。
- 第 133 页 Big Horn 专表列出 74 个尺码。仅在专表和规格页勾选冲突的三行按 W 后缀裁决，纳入 Men’s Ultralight Project X 161W 及 Men’s Rally Cat 155W，排除 Men’s Rally Cat 154。工具共标记 **75 个尺码**。`big_horn_listed` 和 `big_horn_mark` 在冲突行分别保留专表收录和规格页勾选，`big_horn` 为最终标记。其他 W 尺码沿用手册名单。
- 点结果页 Big Horn 标记可查看该尺码的板腰和最佳鞋码。Rally Cat 155W 按第 136 页勾选纳入，腰宽仍为 25.8 cm，最佳 EU 42.5–44.5。系列标记不豁免鞋码和板腰检查。
- 两款 Hovercraft 分离板依照第 34–35 页概览与第 134 页规格表，统一使用中等硬度（Medium，3/5），产品页第 81、84 页另标 4/5。普通 Hovercraft 2.0 的自由式评分采用第 58 页 4/10，第 68 页重复展示为 5/10。Ultralight Butterfly Split 依照第 80 页指向型野雪板分组归入全山野雪。
- 更新类型与新增尺码取产品页徽标和绿色尺码。女款 Flagship 仅 143、女款 Howler 仅 142、Youth Prodigy 仅 80 和 90 标为新增。Tweaker 系列按产品页显示 2.0，存档、图片和评论快照仍使用规格表原名。侧切按第 134–138 页精度展示，差值保留至 0.01 m，双侧切保留原文。
- EU 44 起的通用板腰建议沿用 [Jones 在线尺码指南](https://www.jonessnowboards.com/pages/a-guide-on-how-to-find-your-perfect-snowboard-size)，表格末档以上沿用末档值。产品各尺码的板腰实测规格仍取自手册。
- 透视蓝图使用手册第 49–88 页的 46 款单板图，侧视线采样自同页，材料和技术说明结合第 38–45 页。两款儿童套装分别参考 Youth Prodigy 和 Kids Happy Mountain。多板图按相同高度展示，标注说明对应区域，位置与比例仅供参考。具体尺寸和孔位以实板为准。
- 临界定义、候选排序与站姿估算均为本项目规则，手册提供逐码规格。

## 🔧 本地运行和验证

前端零运行时依赖，兼容目标为 ES2017 / Chrome 61。可直接打开 `minitool/index.html`，也可以运行 `python tools/dev_server.py` 后访问 <http://127.0.0.1:8734/>。

已有数据和图片时，运行回归与打包只需要 Python 3.10+ 和 Node.js 18+。

```bash
python tools/check_specs.py
python tools/build_data.py
node tmp/test_algo.js
node --test tests/recommend.test.js tests/library.test.js tests/social.test.js
node tests/quiz-matrix.js
node tests/sizing-matrix.js
python -B -m unittest discover -s tests -p test_minitool_pack.py
python tools/pack_minitool.py
python .skill/minitool-zip-builder/scripts/audit_artifact.py dist/jones-26-27-size-helper.zip
```

浏览器测试需要本地 Edge 和 `playwright-core`。测试在 320 px 窄屏、常规竖屏及横屏中加载解压后的入口。使用模拟接口验证存储、分享、相册、笔记、评论和窗口信息，不发送真实内容。设置 `V22_SCREEN_DIR` 可保存分享测试截图。其他已安装的 Chromium 浏览器可用 `BROWSER_CHANNEL` 指定通道。

```bash
npm install --no-save --no-package-lock playwright-core
python -m zipfile -e dist/jones-26-27-size-helper.zip tmp/v2-package
node tests/browser.js tmp/v2-package/index.html
node tests/detail-browser.js tmp/v2-package/index.html
node tests/finder-browser.js tmp/v2-package/index.html
node tests/xray-browser.js tmp/v2-package/index.html
node tests/shop-browser.js tmp/v2-package/index.html
node tests/compare-ranking-browser.js tmp/v2-package/index.html
node tests/comparison-memory-browser.js tmp/v2-package/index.html
node tests/profile-browser.js tmp/v2-package/index.html
node tests/stance-browser.js tmp/v2-package/index.html
node tests/social-browser.js tmp/v2-package/index.html
node tests/poster-browser.js tmp/v2-package/index.html
node tests/lineup-browser.js tmp/v2-package/index.html
```

README 使用的产品截图位于 `docs/screenshots/`（390 × 844 逻辑像素、2 倍像素密度）。多滑手、LINEUP、站姿鞋底与海报画廊等页面取自 [guide-src/screens/](docs/jones-next-astra/guide-src/screens/) 的 R8 成品截图，其余在 Edge 中按 R8 界面截取。全部截图使用虚构的身体数据。

发布前建议用同一个 ZIP 在创服模拟器及 iOS、Android 真机检查全屏和半屏入口、胶囊避让、相册拒绝授权、笔记取消、私信图片、站外实际截图、评论编辑器与评论回流。测试数据可使用虚构的身高、体重及雪鞋尺码。

## 🧩 项目结构

```
minitool/              小工具源码，入口 index.html
├─ assets/
│  ├─ main.js · selection.css       首页、详情、精确选码、结果与备选
│  ├─ recommend.js                  尺码判断、型号排序、站姿估算
│  ├─ quiz.js · quiz.css            问卷
│  ├─ shop.js · compare.js · finder.js   工具面板、对比、搜索
│  ├─ xray.js · xray-data.js · xray/     结构透视
│  ├─ profile.js · library.js · platform.js · social.js
│  ├─ stance.js · lineup.js · poster.js · board-copy.js · ui.js
│  ├─ data.js                       由 data/ 生成的前端数据
│  └─ home/ · boards/ · tops/ · photos/ · quiz/ · fonts/
data/                  手册规格、校对表与生成的 JSON / Markdown
dist/                  小红书上传包
docs/jones-next-astra/ 设计指南、设计稿、R8 截图与历史交付归档
docs/screenshots/      README 截图
Jones-Next-Astra/      设计评审 01 评审包
tests/                 单元测试、矩阵测试与 Edge 浏览器回归
tools/                 数据提取、打包与校验
```

| 文件 | 用途 |
| --- | --- |
| `minitool/assets/recommend.js` | 尺码判断、型号排序、站姿估算 |
| `minitool/assets/quiz.js`、`quiz.css` | 问卷分支、数值与半码输入 |
| `minitool/assets/shop.js`、`shop.css` | 前三款、个人记录、对比与反查的界面 |
| `minitool/assets/finder.js`、`finder.css` | 首页、对比与反查共用的型号搜索、筛选和首字母索引 |
| `minitool/assets/xray.js`、`xray.css`、`xray-data.js`、`xray/` | 扫描交互、构造资料、侧视线及按需加载的双帧 WebP |
| `minitool/assets/compare.js`、`compare.css` | 型号对比、同款双码与反查 |
| `minitool/assets/profile.js`、`profile.css` | 档案编辑、自动加载、临时调整和帮别人选板 |
| `minitool/assets/library.js` | 档案、收藏、历史和加密缓存 |
| `minitool/assets/platform.js` | 启动参数、客户端版本、能力判断和窗口安全区 |
| `minitool/assets/social.js`、`social.css` | 隐私预览、分享、笔记、评论草稿与相册保存 |
| `minitool/assets/lineup.js`、`lineup.css` | 对比分享卡的自选型号、尺码与排名编辑 |
| `minitool/assets/main.js`、`selection.css` | 首页、产品详情、精确选码、推荐结果与备选 |
| `minitool/assets/board-copy.js` | 以型号全名关联详情短标题、适用场景和滑行特点。详情突出地形最高分（含并列），设计故事按需展开，缺项自动隐藏 |
| `minitool/assets/ui.js`、`style.css`、`fonts/` | 全局样式、板图和图标，Anton、Inter Tight、Lucide 许可说明见 ui.js |
| `minitool/assets/stance.js`、`stance.css` | 进阶测量、站姿俯视与鞋底投影 |
| `minitool/assets/poster.js`、`photos/`、`fonts/` | 14 套单板、对比和隐私版海报。按实测字宽排版长型号，独立加载六款海报字体，关闭时释放背景缓存 |
| `minitool/assets/data.js` | 从手册规格、产品文案和 `data/quiz-priorities.json` 生成的前端数据 |
| `minitool/assets/home/` | 首页字标、雪峰摄影、Jonestopia 山脊插画及收藏与历史空状态的完整雪场地图 |
| `minitool/assets/boards/`、`tops/` | 48 张本地产品图和 46 张对应另一面的板图，两款儿童套装沿用整套产品图 |
| `minitool/assets/quiz/` | 从手册裁剪的问卷选项配图，供滑行水平、板型和地形题使用 |

## 🧬 用官方手册重新生成数据

将 `2627 Jones Catlog.pdf` 放到仓库根目录。在 Python 虚拟环境中安装 PyMuPDF 和 Pillow。下列命令重新生成数据，按标题和透明蒙版补齐缺少的产品图，再将源数据、前端数据和 PDF 逐页核对。

```bash
python -m pip install PyMuPDF Pillow
python tools/extract_jones_specs.py
python tools/extract_board_copy.py
python tools/extract_board_images.py
python tools/extract_quiz_images.py
python tools/gen_specs_md.py
python tools/build_data.py
python tools/check_specs.py
python tools/recheck_specs.py
```

`extract_board_images.py` 默认保留已有高清图。需要重新生成个别图片时，传入不带扩展名的文件名，如 `python tools/extract_board_images.py youth-prodigy kids-prodigy-package`。替换已有图后，同步更新 `tools/build_data.py` 的图片缓存版本，再生成前端数据和 ZIP。

更新构造资料时，额外运行以下命令。`extract_xray.py` 先读取产品图透明蒙版，再沿闭合轮廓做平滑和抗锯齿处理，板面与蓝图共用同一份透明通道。有 `data/boards_raw_hd/` 时，只复用与手册板面匹配的高清底稿。四张位图的文字标注在脚本的 `LABELS` 中维护。`check_xray.py` 验证双帧边缘逐像素一致、轮廓无破洞，并在有手册时检查轮廓交并比。

```bash
python -m pip install numpy opencv-python-headless
python tools/extract_xray.py
python tools/check_xray.py
```

首页使用 Jones 横版组合标及黑白山脊摄影。收藏或历史为空时，点按完整地图可放大查看，再点一次收起。四张成品图均随源码提供。更新时，把原始品牌包放在 `materials/Brand Ressources 2/`，安装 PyMuPDF 和 Pillow 后执行 `python tools/extract_home_brand.py`。脚本生成 `minitool/assets/home/` 下的图片，字标的净空由首页样式控制。

上传包只包含根目录 `index.html`、本地脚本、样式、字体和图片。品牌原文件、手册、开发工具、测试和 `minitool/card_test.html` 都留在包外。

打包时按入口顺序合并界面脚本和样式，保留独立的 `data.js`、`recommend.js` 方便直接测试解压包。新增动态拼接路径的问卷配图时，同步更新 `tools/pack_minitool.py` 里的清单。脚本会重新打开 ZIP 校验每个文件，超过 200 项或 10 MiB 就停止并保留上一次的包。

## 🎨 设计资料与历史交付

| 内容 | 链接 |
| --- | --- |
| **UI-02 R8 设计指南**（63 页） | [轻量版 PDF](docs/jones-next-astra/Jones-Next-Astra-UI-02-R8-Design-Guide-Lite.pdf) · [高清版 PDF](docs/jones-next-astra/Jones-Next-Astra-UI-02-R8-Design-Guide.pdf)。第 7–8 页为地形表现和滑行特点，第 60–61 页记录素材来源，第 62–63 页为可选反馈表。 |
| 设计稿与实装对照 | [Howler 详情](docs/jones-next-astra/Jones-UI-02-R8-Howler.png) · [设计与实装对照](docs/jones-next-astra/details/comparison.png) · [设计稿与适配样例](docs/jones-next-astra/details/) |
| 文档制作资料 | [guide-src/](docs/jones-next-astra/guide-src/)：可编辑的页面文案、80 张界面截图、海报样张、排版与校验脚本 |
| 历史交付 | [archive/](docs/jones-next-astra/archive/) 按原始文件名保存 R2–R7 的上传包、候选插画、海报选稿与旧版说明；[交付清单](docs/jones-next-astra/archive/manifest.json) 记录 49 项成果的路径与 SHA-256 |
| 设计评审 01（冰川白） | [下载评审包](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/raw/refs/heads/jones-next-astra/Jones-Next-Astra.zip) · [评审指南](Jones-Next-Astra/README.md) · [37 页 PDF](Jones-Next-Astra/Jones-Design-Review.pdf) · [离线批注页](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/raw/refs/heads/jones-next-astra/Jones-Next-Astra/index.html)。解压后打开 `Jones-Next-Astra/index.html` 可查看 60 张界面图与 18 张海报样张，逐页批注并导出反馈。 |
| 资料索引 | [docs/jones-next-astra/README.md](docs/jones-next-astra/README.md) |

R8 上传附件的 SHA-256 为 `f783913354427d94993ae78a4928c85c4b6c047dc39b46e0d7310f141f9521d9`，共 191 个文件、9,979,978 字节。本地重新打包会写入新时间戳，可解压后逐文件比对。产品图、品牌标识、摄影、字体与图标按各自来源和许可使用。

## 📌 版本线与版本历史

仓库同时维护两条互不相关的产品线，在 `96aafcf`（`v2.5.1`）分叉后各自演进。功能、修复和发版都不跨线同步：本分支不合并 `main` 的改动，`main` 也不合并本分支的改动。

| 产品线 | 分支 | 版本前缀 | 当前版本 | Release 标签 | 说明 |
| --- | --- | --- | --- | --- | --- |
| Jones 26–27 雪板尺码选择助手 | `main` | V | V2.5.1 | `v2.x.y` | [分支 README](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/blob/main/README.md) |
| **Jones Next Astra** | `jones-next-astra` | **R** | **R8** | `jones-next-astra-ui-02-rN` | 本文档 · [R8 Release](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8) |

本分支的版本号一律以 R 开头，不使用 V 编号；`main` 上的 V2.x 与本分支无关。选码算法（`recommend.js`、`data.js`）与分叉时的主线保持一致，R 系列的改动集中在首页与雪板详情、多滑手档案、型号对比与自选 LINEUP、站姿视图和分享海报。

### R 系列版本

| 版本 | 归档内容 | 交付物 |
| --- | --- | --- |
| 评审 01 | 冰川白设计评审：60 张界面图、18 张海报样张、37 页 PDF 与离线批注页 | [Jones-Next-Astra/](Jones-Next-Astra/) |
| UI-02 首轮 | UI-02 设计包与首个测试上传包 | [Jones-Next-Astra-UI-02.zip](docs/jones-next-astra/archive/Jones-Next-Astra-UI-02.zip) · `Jones-UI-02-Minitool.zip` |
| R2 | 早期测试上传包 | `Jones-UI-02-R2-Minitool.zip` |
| R3 | 候选插画（赤峰、镜中焰、月下狼影）与上传包 | `Jones-UI-02-R3-*` |
| R4 | 海报选稿与单板 / 对比总览 | [Jones-R4-Selection.pdf](docs/jones-next-astra/archive/Jones-R4-Selection.pdf) · `Jones-R4-Poster-Art.zip` |
| R5 | 品牌说明、长型号与宽板、儿童套装排版 | `Jones-Next-Astra-UI-02-R5-Brand-Review*.pdf` · `Jones-R5-Art/` |
| R6 | 自选 LINEUP 海报 | `Jones-UI-02-R6-Lineup.jpg` · `Jones-R6-Lineup-Poster.jpg` |
| R7 | 设计指南与上传包 | `Jones-Next-Astra-UI-02-R7-Design-Guide*.pdf` |
| **R8** | **当前版本**：雪板详情、多滑手档案与访客、站姿俯视与鞋底视图、对比记忆、自选 LINEUP、14 款分享海报 | [Release](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8) · [设计指南](docs/jones-next-astra/) · [上传包](dist/jones-26-27-size-helper.zip) |

R2–R4 的早期上传包、候选插画、海报选稿和对比图部分未进入产品；R5–R7 保留长型号排版、自选 LINEUP、对比记忆和旧版说明资料。全部历史交付按原始文件名保存在 [archive/](docs/jones-next-astra/archive/)，路径与 SHA-256 见[交付清单](docs/jones-next-astra/archive/manifest.json)。早期上传包可能超过平台限制，测试请使用 R8 成品。

## 📜 声明与许可

选码仅供参考，购买前请核对产品规格并实际试装。

[MIT](LICENSE) © 2026 HunterH
