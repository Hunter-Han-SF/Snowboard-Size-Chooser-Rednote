# UI-02 R8 文档制作

两版成品位于[上级目录](../)。在本目录下执行命令，生成文件全部写入 `tmp/`，不会覆盖已发布的 PDF。

| 路径 | 内容 |
| --- | --- |
| `pages.json` 和 `screens/` | 40 组页面的文案与 80 张界面图。结构透视另有一张半剖图。 |
| `motifs.json` 和 `posters/` | 14 个海报主题、三种导出样式、自选阵容和特殊型号展示。 |
| `prepare.cjs` | 从界面截图、样张和仓库内的小工具资源生成高清与轻量两套配图。 |
| `book.py`、`sections.py`、`end.py` | 页面排版、目录、品牌标识、素材清单、链接和反馈表。 |
| `verify.py` | 检查 R8 页码、章节、书签、跳转、两版正文一致性及表单保存与重开。调整章节数量时需一并更新页码断言。 |

## 从仓库生成

在装有微软雅黑和 Arial 的 Windows 环境中使用 Python、Node.js 和 npm。Anton 字体随附于 `font/`，许可见 [OFL](font/OFL.txt)。若本地未放置原品牌包，脚本从随仓库附带的高清 PDF 读取已使用的深浅两款标识。

```powershell
python -m pip install -r requirements.txt
npm install --no-package-lock
node prepare.cjs
python run.py hi
python run.py lite
python verify.py
```

成品为 `tmp/pdfs/review-hi.pdf` 和 `tmp/pdfs/review-lite.pdf`。名称含 `formtest` 的文件已自动填入测试选项，仅供验证。调整界面后，在 390 × 844 视口以 2 倍像素密度重新截取受影响页面，替换 `screens/` 对应文件。
