"""将手册提取结果转换为离线小工具的数据文件。"""
import json
import re
from pathlib import Path

if __package__:
    from .import_quiz_review import validate as validate_priorities
else:
    from import_quiz_review import validate as validate_priorities

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'minitool/assets'
CATEGORIES = ['全山野雪', '全山', '全山自由式', '自由刻滑', '冲浪系列']
AUDIENCES = ['男款', '通用', '女款', '儿童']
FIELDS = {
    'size': 'size', 'len': 'length_cm', 'variant': 'variant',
    'wMin': 'weight_kg_min', 'wMax': 'weight_kg_max', 'wOpen': 'weight_kg_open',
    'usMin': 'boot_us_min', 'usMax': 'boot_us_max', 'euMin': 'boot_eu_min',
    'euMax': 'boot_eu_max', 'bigHorn': 'big_horn', 'flex': 'flex',
    'waist': 'waist_cm', 'effEdge': 'eff_edge_cm', 'stance': 'stance_cm',
    'nose': 'nose_cm', 'tail': 'tail_cm', 'sidecut': 'sidecut_m',
}


def source(name):
    try:
        return json.loads((ROOT / 'data' / name).read_text(encoding='utf-8'))
    except (ValueError, OSError) as error:
        raise SystemExit(f'无法加载 {name} {error}') from error


def display_name(name):
    # 保留规格表名称作为存档、评论和图片的稳定键，展示产品页标题。
    return name + ' 2.0' if name.endswith(('Tweaker', 'Tweaker Pro')) else name


def build():
    models = source('jones-specs.json')
    descriptions = source('jones-copy.json')
    priorities = source('quiz-priorities.json')
    validate_priorities(priorities, models)
    models.sort(key=lambda m: (CATEGORIES.index(m['category']), AUDIENCES.index(m['audience']), m['name']))
    out = []
    for m in models:
        name = m['name']
        slug = re.sub(r'[^0-9A-Za-z]+', '-', name.replace('’', '').replace("'", '')).strip('-').lower()
        image = f'boards/{slug}.webp'
        if not (ASSETS / image).is_file():
            raise SystemExit(f'缺少产品图 {image}')
        out.append({
            'name': name, 'displayName': display_name(name),
            'audience': m['audience'], 'category': m['category'],
            'page': m['page'], 'isSplit': m['is_split'], 'isNew': m['is_new'],
            **({'updateType': m['update_type']} if m['is_new'] else {}),
            **({'newSizes': m['new_sizes']} if m.get('new_sizes') else {}),
            'img': f'./assets/{image}?v=7',
            'sizes': [{key: s[field] for key, field in FIELDS.items()} for s in m['sizes']],
            **{k: v for k, v in descriptions[name].items() if v},
        })
    return ('// 26-27 Jones 产品手册，使用 tools/build_data.py 生成\n'
            'window.JONES_DATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
            'window.JONES_CATEGORIES = ' + json.dumps(CATEGORIES, ensure_ascii=False) + ';\n'
            '// 30 秒速查选板的人工校对顺序，仅含型号键\n'
            'window.JONES_QUIZ_PRIORITIES = ' + json.dumps(priorities, ensure_ascii=False, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    (ASSETS / 'data.js').write_text(build(), encoding='utf-8', newline='\n')
