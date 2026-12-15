"""从 Jones 2026-27 中文目录 PDF (p134-138) 提取雪板规格表 -> data/jones-specs.json

列布局来自 PDF 表头（竖排文字）与数据词的 x 坐标锚点。
分类与更新标识参考 p30–35、p49–88 产品页及 p133 Big Horn 速查表。
"""
import json
import re
from pathlib import Path

import pymupdf as fitz
from extract_board_copy import NAME_MAP

PDF = Path(__file__).resolve().parent.parent / "2627 Jones Catlog.pdf"
OUT = Path(__file__).resolve().parent.parent / "data" / "jones-specs.json"

# (字段, 列中心 x) —— 单元格居中对齐，按词中心最近匹配，对内容宽度不敏感
CENTERS = [
    ("size", 135), ("rider_weight", 180), ("boot_us", 234), ("boot_eu", 264),
    ("bighorn", 289), ("flex", 314), ("board_weight", 353), ("sidecut_m", 388),
    ("eff_edge_cm", 413), ("waist_cm", 430), ("nose_cm", 450), ("tail_cm", 469),
    ("taper_mm", 490), ("stance_cm", 511), ("stance_in", 528),
    ("skin_precut", 541), ("skin_trim", 554),
]

# 分离板按 p80 的视觉总览分组，指向型野雪板归入全山野雪。
CATEGORY = {
    "Freecarver 6000s": "自由刻滑", "Freecarver 9000s": "自由刻滑",
    "TwinCraft": "冲浪系列", "Mind Expander 2.0": "冲浪系列",
    "Storm Chaser": "冲浪系列", "Storm Wolf": "冲浪系列",
    "Storm Chaser Split": "冲浪系列", "Ultralight Butterfly Split": "全山野雪",
    "Men’s Flagship Pro": "全山野雪", "Men’s Flagship": "全山野雪",
    "Men’s Howler": "全山野雪", "Men’s Stratos": "全山野雪",
    "Hovercraft 2.0": "全山野雪", "Men’s Frontier 2.0": "全山野雪",
    "Men’s Ultralight Project X": "全山野雪", "Men’s Ultralight Solution": "全山野雪",
    "Ultralight Hovercraft 2.0 Split": "全山野雪", "Men’s Howler Split": "全山野雪",
    "Men’s Solution": "全山野雪", "Men’s Stratos Split": "全山野雪",
    "Hovercraft 2.0 Split": "全山野雪", "Men’s Frontier 2.0 Split": "全山野雪",
    "Women’s Flagship": "全山野雪", "Women’s Howler": "全山野雪",
    "Women’s Stratos": "全山野雪", "Women’s Dream Weaver 2.0": "全山野雪",
    "Women’s Solution": "全山野雪", "Women’s Howler Split": "全山野雪",
    "Women’s Stratos Split": "全山野雪", "Women’s Dream Weaver 2.0 Split": "全山野雪",
    "Flagship Junior": "全山野雪", "Solution Junior": "全山野雪",
    "Men’s Aviator 2.0": "全山", "Men’s Mountain Twin Pro": "全山",
    "Men’s Mountain Twin": "全山", "Men’s Rally Cat": "全山",
    "Women’s Airheart 2.0": "全山", "Women’s Twin Sister": "全山",
    "Women’s Rally Cat": "全山", "Mountain Twin Junior": "全山",
    "Twin Sister Junior": "全山", "Youth Prodigy": "全山",
    "Kids Prodigy Package": "全山", "Kids Happy Mountain": "全山",
    "Kids Happy Mountain Package": "全山",
    "Men’s Tweaker Pro": "全山自由式", "Men’s Tweaker": "全山自由式",
    "Women’s Tweaker": "全山自由式",
}

SIZE_RE = re.compile(r"^(\d{2,3})([A-Z]{1,2})?$")
NUM = r"(\d+(?:[.,]\d+)?)"


def col_for(xc):
    return min(CENTERS, key=lambda c: abs(c[1] - xc))[0]


def norm(s):
    s = s.replace("ﬂ", "fl").replace("ﬁ", "fi").replace("ﬀ", "ff")
    return re.sub(r"(\d),(\d)", r"\1.\2", s.strip())


def parse_range(s):
    """'54-77'/'67-91+'/'10+'/'42-44.5' -> (min, max, open_ended) 或 None"""
    m = re.match(rf"^{NUM}\s*-\s*{NUM}\s*\+?$", s)
    if m:
        return float(m.group(1)), float(m.group(2)), s.endswith("+")
    m = re.match(rf"^{NUM}\s*\+$", s)
    if m:
        return float(m.group(1)), None, True
    return None


def fnum(s):
    m = re.match(rf"^{NUM}$", s)
    return float(m.group(1)) if m else None


def product_updates(doc):
    """按产品页区分新型号、新板型和绿色标出的新增尺码。规格表的 new 有跨行出入。"""
    labels = {'NEW MODEL': '新型号', 'NEW SHAPE': '新板型', 'NEW SIZE': '新增尺码', 'NEW SIZES': '新增尺码'}
    updates = {}
    for number in range(49, 89):
        page = doc[number - 1]
        text = page.get_textpage(flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)
        spans = [s for block in text.extractDICT()['blocks'] for line in block.get('lines', [])
                 for s in line['spans']]
        for x, y, _, _, title, *_ in text.extractBLOCKS():
            name = NAME_MAP.get(title.strip())
            if not name or y >= 25:
                continue
            column = [s for s in spans if (s['bbox'][0] >= 290) == (x >= 290)]
            kind = next((labels[s['text'].strip()] for s in column
                         if 90 <= s['bbox'][1] <= 125 and s['text'].strip() in labels), None)
            if not kind:
                continue
            sizes = [s['text'].strip() for s in sorted(column, key=lambda s: s['bbox'][0])
                     if 700 <= s['bbox'][1] <= 715 and s['color'] == 0x4DB180
                     and SIZE_RE.fullmatch(s['text'].strip())]
            if bool(sizes) != (kind == '新增尺码'):
                raise ValueError(f'p{number} {name} 的更新标识与尺码颜色不一致')
            updates[name] = (kind, sizes)
    return updates


def big_horn_index(page):
    # 第 133 页专表的型号名与规格表存在词序和版本后缀差异。
    lines = [s.strip() for s in page.get_text().splitlines()]
    result = {}
    name = None
    for i in range(lines.index('Men’s Flagship Pro'), lines.index('new')):
        text = lines[i]
        if re.fullmatch(r'\d{3}[A-Z]*', text):
            result[name, text] = float(lines[i + 1])
        elif not re.fullmatch(r'\d+(\.\d+)?', text):
            name = text.replace('Split 2.0', '2.0 Split')
            if 'Tweaker' in name:
                name = name.replace(' 2.0', '')
    return result


def extract(doc):
    big_horn = big_horn_index(doc[132])
    updates = product_updates(doc)
    models = []
    current = None
    for pno in range(133, 138):  # PDF 第 134-138 页
        rows = {}
        for x0, y0, x1, _y1, w, *_ in doc[pno].get_text("words"):
            y = round(y0)
            key = min(rows, key=lambda k: abs(k - y)) if rows else None
            if key is not None and abs(key - y) <= 4:
                y = key
            rows.setdefault(y, {})
            if x0 < 120:
                if w != 'new':
                    rows[y].setdefault('_model', []).append((x0, norm(w)))
                continue
            c = col_for((x0 + x1) / 2)
            # p135 Stratos 164W 的 kg. 和 + 被分成两个词，加号仍属于体重列。
            if w == '+' and rows[y].get('rider_weight', '').endswith(('kg.', 'kg')):
                c = 'rider_weight'
            cell = rows[y].get(c, '')
            rows[y][c] = (cell + ' ' + norm(w)).strip()
        for y in sorted(rows):
            r = rows[y]
            model_words = r.pop("_model", None)
            if model_words:
                name = " ".join(w for _, w in sorted(model_words))
                if name and name != "雪板规格":
                    current = {"name": name, "page": pno + 1, "sizes": []}
                    models.append(current)
            if not r.get("size") or not current:
                continue
            if not SIZE_RE.match(r["size"]):
                continue
            current["sizes"].append(r)

    # 解析数值字段 + 附加元信息
    out = []
    for m in models:
        if not m["sizes"]:
            continue
        sizes = []
        for s in m["sizes"]:
            size_m = SIZE_RE.match(s["size"])
            if size_m is None:
                raise ValueError(s['size'])
            row = {
                "size": s["size"],
                "length_cm": int(size_m.group(1)),
                "variant": size_m.group(2) or "",  # W=宽 N=窄 UW=超宽
                "rider_weight": s.get("rider_weight", ""),
                "boot_us": s.get("boot_us", ""),
                "boot_eu": s.get("boot_eu", ""),
                "big_horn": s.get("bighorn") == "✓",
                "flex": s.get("flex", ""),
                "board_weight": s.get("board_weight", ""),
                "sidecut_m": s.get("sidecut_m", ""),
                "eff_edge_cm": fnum(s.get("eff_edge_cm", "")),
                "waist_cm": fnum(s.get("waist_cm", "")),
                "nose_cm": fnum(s.get("nose_cm", "")),
                "tail_cm": fnum(s.get("tail_cm", "")),
                "taper_mm": fnum(s.get("taper_mm", "")),
                "stance_cm": fnum(s.get("stance_cm", "")),
                "stance_in": fnum(s.get("stance_in", "")),
            }
            # 体重: '120-170 lbs. / 54-77 kg.' -> kg 区间
            # 目录的公斤列同时使用 67-91+ kg. 与 77-100 kg.+ 两种格式。
            wm = re.search(rf"{NUM}\s*-\s*{NUM}\+?\s*kg\.?(?:\s*\+)?$", row["rider_weight"])
            if wm:
                row["weight_kg_min"] = float(wm.group(1))
                row["weight_kg_max"] = float(wm.group(2))
                row["weight_kg_open"] = "+" in wm.group(0)
            else:
                raise ValueError(f"无法解析体重 {m['name']} {row}")
            listed = big_horn.pop((m['name'], row['size']), None)
            if listed is not None and listed != row['waist_cm']:
                raise ValueError(f"p133 板腰不一致 {m['name']} {row['size']}")
            if row['big_horn'] != (listed is not None):
                # 只在专表和勾选冲突时按 W 后缀裁决。保留两份原始标记以便复查。
                row['big_horn_mark'] = row['big_horn']
                row['big_horn_listed'] = listed is not None
                row['big_horn'] = row['variant'] == 'W'
            pr = parse_range(s.get("boot_us", ""))
            row["boot_us_min"], row["boot_us_max"], row["boot_us_open"] = pr or (None, None, False)
            pr = parse_range(s.get("boot_eu", ""))
            row["boot_eu_min"], row["boot_eu_max"], row["boot_eu_open"] = pr or (None, None, False)
            bw = re.match(rf"^{NUM}kg", s.get("board_weight", ""))
            row["board_weight_kg"] = float(bw.group(1)) if bw else None
            sizes.append(row)
        name = m["name"]
        update, new_sizes = updates.pop(name, (None, []))
        if not set(new_sizes).issubset(s['size'] for s in sizes):
            raise ValueError(f'{name} 的新增尺码与规格表不一致')
        low = name.lower()
        audience = ("儿童" if any(k in low for k in ("junior", "youth", "kids", "prodigy"))
                    else "女款" if name.startswith("Women")
                    else "男款" if name.startswith("Men")
                    else "通用")
        out.append({
            "name": name,
            "audience": audience,
            "category": CATEGORY.get(name, ""),
            "page": m["page"],
            "is_split": "Split" in name or "Solution" in name,
            "is_new": bool(update),
            **({'update_type': update} if update else {}),
            **({'new_sizes': new_sizes} if new_sizes else {}),
            "size_count": len(sizes),
            "sizes": sizes,
        })

    if updates or big_horn or len(out) != 48 or sum(m['size_count'] for m in out) != 276:
        raise ValueError(f'请复核型号、尺码和未对应的记录 {updates=} {big_horn=}')
    return out


def main():
    with fitz.open(PDF) as doc:
        out = extract(doc)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding='utf-8', newline='\n')
    total = sum(m["size_count"] for m in out)
    print(f"models: {len(out)}, size rows: {total} -> {OUT}")
    bad = [m["name"] for m in out if not m["category"]]
    print("models without category:", bad or "none")
    for m in out:
        tag = " [NEW]" if m["is_new"] else ""
        print(f"  {m['audience']}·{m['category']}{tag} {m['name']}: "
              f"{', '.join(s['size'] for s in m['sizes'])}")


if __name__ == "__main__":
    main()
