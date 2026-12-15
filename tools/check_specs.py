"""jones-specs.json 数据质量校验"""
import json
from pathlib import Path

try:
    data = json.loads((Path(__file__).resolve().parents[1] / 'data/jones-specs.json').read_text(encoding='utf-8'))
except (OSError, ValueError) as error:
    raise SystemExit(f'规格文件不可用 {error}') from error
errors = []

need_fields = ["length_cm", "waist_cm", "eff_edge_cm", "nose_cm", "tail_cm",
               "taper_mm", "stance_cm", "flex", "rider_weight", "boot_eu",
               "weight_kg_min", "weight_kg_max"]
for m in data:
    if not m["category"]:
        errors.append(f"{m['name']}: 无分类")
    if len(m['sizes']) != m['size_count'] or len({s['size'] for s in m['sizes']}) != m['size_count']:
        errors.append(f"{m['name']}: 尺码数不符或重复")
    if m['is_new'] != bool(m.get('update_type')) or bool(m.get('new_sizes')) != (m.get('update_type') == '新增尺码'):
        errors.append(f"{m['name']}: 更新类型与尺码不符")
    for s in m["sizes"]:
        if s.get('boot_eu_min') is None or (s.get('boot_us_min') is None and 'C' not in s.get('boot_us', '')):
            errors.append(f"{m['name']} {s['size']}: 鞋码未解析")
        if s['weight_kg_open'] != ('+' in s['rider_weight'].split('/')[-1]):
            errors.append(f"{m['name']} {s['size']}: 体重区间上限与原文不符")
        for k in need_fields:
            if s.get(k) is None and k == 'taper_mm' and m['name'].startswith('Kids Happy Mountain'):
                continue  # p138 原表以横线表示缺失
            if s.get(k) is None or s.get(k) == "":
                errors.append(f"{m['name']} {s['size']}: 缺 {k}")
        if s["weight_kg_min"] and s["weight_kg_max"] and s["weight_kg_min"] > s["weight_kg_max"]:
            errors.append(f"{m['name']} {s['size']}: 体重区间倒置")
        if s["nose_cm"] and s["tail_cm"] and s["waist_cm"]:
            if not (s["waist_cm"] < s["nose_cm"] and s["waist_cm"] < s["tail_cm"]):
                errors.append(f"{m['name']} {s['size']}: 板腰应最窄")
            taper_calc = round((s["nose_cm"] - s["tail_cm"]) * 10, 1)
            if s['taper_mm'] is not None and abs(taper_calc - s["taper_mm"]) > 1.1:
                errors.append(f"{m['name']} {s['size']}: taper 不一致 "
                              f"({s['taper_mm']} vs 计算 {taper_calc})")
        # 仅 P136 勾选的男款 Rally Cat 155W 按冲突规则例外，P133 专表门槛保持不变。
        exception = (m['name'], s['size'], s['waist_cm']) == ('Men’s Rally Cat', '155W', 25.8)
        if s['big_horn'] and s['waist_cm'] and s['waist_cm'] < 26.3 and not exception:
            errors.append(f"{m['name']} {s['size']}: p133 Big Horn 腰宽不足 26.3")

conflicts = {(m['name'], s['size']): (s['big_horn_listed'], s['big_horn_mark'], s['big_horn'])
             for m in data for s in m['sizes'] if 'big_horn_mark' in s}
if conflicts != {
    ('Men’s Ultralight Project X', '161W'): (True, False, True),
    ('Men’s Rally Cat', '154'): (False, True, False),
    ('Men’s Rally Cat', '155W'): (False, True, True),
}:
    errors.append(f'Big Horn 冲突项有变动 {conflicts}')
bh = sum(1 for m in data for s in m['sizes'] if s['big_horn'])
opened = sum(s['weight_kg_open'] for m in data for s in m['sizes'])
if (bh, opened) != (75, 40):
    errors.append(f'Big Horn 尺码 {bh}，体重上限开放 {opened}，请复查')
print(f"models: {len(data)}, rows: {sum(m['size_count'] for m in data)}, big_horn rows: {bh}")
print("\n".join(errors) if errors else "ALL CHECKS PASSED")
if errors:
    raise SystemExit(1)
