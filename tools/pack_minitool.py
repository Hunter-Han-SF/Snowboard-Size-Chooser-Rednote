"""打包小红书离线工具。只在 ZIP 内合并样式和脚本，保留开发目录原样。"""
import re
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "minitool"
OUT = ROOT / "dist" / "jones-26-27-size-helper.zip"
MAX_FILES = 200
MAX_BYTES = 10 * 1024 * 1024

# 路径由 JS 在运行时拼接。问卷只收当前题目真正使用的配图。
QUIZ_CROPS = "all beginner carve expert park steep surf touring turns".split()
QUIZ_PHOTOS = "2 46 48 72 74 92 93 96 103 106 108 boot".split()


def bundle(src, html, pattern, filename, separator, keep=()):
    """仅合并相邻的经典脚本或样式，保持原引用顺序与 CSS 相对路径。"""
    tags = [tag for tag in re.finditer(pattern, html) if tag[1] not in keep]
    if not tags or any(html[a.end():b.start()].strip() for a, b in zip(tags, tags[1:])):
        raise ValueError(f"{filename}: 入口引用缺失或不连续，无法按原顺序合并")
    parts = []
    for tag in tags:
        name = tag[1]
        content = (src / "assets" / name).read_text(encoding="utf-8-sig")
        parts.append(f"/* {name} */\n{content}")
    link = tags[0][0].replace(tags[0][1], filename)
    html = html[:tags[0].start()] + link + html[tags[-1].end():]
    return html, separator.join(parts)


def collect(src):
    html = (src / "index.html").read_text(encoding="utf-8-sig")
    html, css = bundle(src, html, r'<link rel="stylesheet" href="\./assets/([\w-]+\.css)"\s*/?>',
                       "bundle.css", "\n")
    # 问卷和尺码矩阵直接从解压目录加载数据与算法。
    core = ("data.js", "recommend.js")
    html, ui = bundle(src, html, r'<script src="\./assets/([\w-]+\.js)"></script>',
                      "bundle.js", "\n;\n", keep=core)
    js = "\n".join((src / "assets" / name).read_text(encoding="utf-8-sig") for name in core) + "\n" + ui
    files = {
        "index.html": html.encode(),
        "assets/bundle.css": css.encode(),
        "assets/bundle.js": ui.encode(),
    }
    # 入口和脚本以根目录为基准，样式中的 url() 仍然相对 assets/。
    refs = set(re.findall(r'\./(assets/[\w./-]+\.(?:webp|png|woff2|css|js))', html + js))
    refs.update("assets/" + name for name in re.findall(r"""url\(['"]?\./([\w./-]+)""", css))
    refs.update(f"assets/quiz/{key}.webp" for key in QUIZ_CROPS)
    refs.update(f"assets/photos/{key}.webp" for key in QUIZ_PHOTOS)
    # 海报配色表的 id 对应同名背景图，原三款直接使用显式路径。
    poster = (src / "assets/poster.js").read_text(encoding="utf-8-sig")
    refs.update(f"assets/photos/{key}.webp" for key in re.findall(r"\bid:\s*'([\w-]+)'", poster))
    # 以产品数据实际引用的板图为准，儿童套装的双面图和透视图复用盒内单板。
    for board in re.findall(r"\./assets/boards/([\w-]+\.webp)", js):
        if not board.endswith("-package.webp"):
            refs.update((f"assets/tops/{board}", f"assets/xray/{board}"))
    for name in sorted(refs - files.keys()):
        if ".." in name.split("/"):
            raise ValueError(f"非法资源路径: {name}")
        files[name] = (src / name).read_bytes()
    return files


def pack(src=SRC, out=OUT):
    files = collect(src)
    out.parent.mkdir(parents=True, exist_ok=True)
    # 临时包放在同一卷。按上传端计算所有 ZIP 条目，校验通过才原子替换旧包。
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        candidate = Path(temp) / out.name
        with zipfile.ZipFile(candidate, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
            for name, data in files.items():
                z.writestr(name, data)
        size = candidate.stat().st_size
        with zipfile.ZipFile(candidate) as z:
            count = len(z.infolist())
            if count > MAX_FILES:
                raise ValueError(f"ZIP 共 {count} 项，超过 {MAX_FILES} 项上限")
            if size > MAX_BYTES:
                raise ValueError(f"ZIP 共 {size} 字节，超过 10 MiB 上限")
            if z.namelist() != list(files) or any(z.read(name) != data for name, data in files.items()):
                raise ValueError("ZIP 文件清单或内容与预期不符")
        candidate.replace(out)
    print(f"zip: {size / (1024 * 1024):.2f} MiB, {count}/{MAX_FILES} files")


if __name__ == "__main__":
    try:
        pack()
    except (ValueError, OSError, zipfile.BadZipFile) as exc:
        raise SystemExit(f"打包失败: {exc}") from exc
