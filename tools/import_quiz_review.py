"""从本地校对文件提取问卷的型号优先序，不导出滑手资料、示例尺码、备注或后续名次。"""
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'data' / 'quiz-priorities.json'


def scene_keys():
    for audience in ('男款', '女款', '儿童'):
        solid = ('piste', 'freeride') if audience == '儿童' else ('all', 'carve', 'freeride', 'park', 'surf')
        prefs = ('none',) if audience == '儿童' else ('none', 'short', 'long')
        for kind, terrains in (('solid', solid), ('split', ('all', 'freeride', 'carve'))):
            for terrain in terrains:
                for level in ('new', 'mid', 'pro'):
                    for pref in prefs:
                        yield '/'.join((audience, kind, terrain, level, pref))


def validate(priorities, models):
    expected = set(scene_keys())
    if set(priorities) != expected:
        raise ValueError(f'问卷场景缺漏或多余 {sorted(expected ^ set(priorities))}')
    for scene, names in priorities.items():
        audience, kind, *_ = scene.split('/')
        pool = {m['name'] for m in models if m['is_split'] == (kind == 'split') and
                (m['audience'] == audience or (audience != '儿童' and m['audience'] == '通用'))}
        if not isinstance(names, list) or len(names) != min(3, len(pool)) or len(set(names)) != len(names):
            raise ValueError(f'{scene} 优先型号数量不符或重复')
        if not set(names) <= pool:
            raise ValueError(f'{scene} 型号错误或人群、板种不符 {set(names) - pool}')


def extract(review, backup=None):
    if review['schema'] != 'jones-quiz-review-1':
        raise ValueError('不支持的校对文件版本')
    records = review['state']['records']
    result = {}
    # Q 为已填鞋码的标准场景。跳过鞋码和自定义样本不覆盖已确认的场景顺序。
    for row in review['reviewed']:
        code = row['id']
        if row['status'] != 'ok' or not code.startswith('Q'):
            continue
        data = row['input']
        kind = 'split' if data['split'] else 'solid'
        key = '/'.join((data['aud'], kind, data['terrain'], data['level'], data['pref']))
        if key in result:
            raise ValueError(f'{code} 场景重复 {key}')
        top = row['top'][:3]
        names = [item['key'] for item in top]
        if [item['rank'] for item in top] != list(range(1, len(top) + 1)):
            raise ValueError(f'{code} 名次不连续')
        for state in (records, backup) if backup is not None else (records,):
            record = state[code]
            if record['status'] != 'ok' or record['order'][:min(3, record['quota'])] != names:
                raise ValueError(f'{code} 校对记录与前三名不一致')
        result[key] = names
    return result


def load(path, *, html=False):
    try:
        text = path.read_text(encoding='utf-8-sig')
        if html:
            seed = re.search(r'<script\b[^>]*\bid="initial"[^>]*>(.*?)</script>', text, re.S)
            if not seed:
                raise ValueError('HTML 副本不含校对进度')
            text = seed[1]
        return json.loads(text)
    except (OSError, ValueError) as error:
        raise SystemExit(f'无法读取 {path.name} {error}') from error


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('review', type=Path, help='编辑器导出的 JSON')
    parser.add_argument('--backup', type=Path, help='可选，交叉核对保存的 HTML 副本')
    parser.add_argument('--check', action='store_true', help='只核对现有优先序，不写文件')
    args = parser.parse_args()
    review = load(args.review)
    backup = None
    if args.backup:
        state = load(args.backup, html=True)['state']
        if state['sourceHash'] != review['sourceHash'] or state['schema'] != review['schema']:
            raise ValueError('HTML 与 JSON 的校对版本不一致')
        backup = state['records']
    result = extract(review, backup)
    validate(result, load(ROOT / 'data' / 'jones-specs.json'))
    if args.check:
        if result != load(OUTPUT):
            raise ValueError('现有优先序与校对文件不一致')
    else:
        lines = [f'  "{key}": {json.dumps(result[key], ensure_ascii=False)}' for key in scene_keys()]
        OUTPUT.write_text('{\n' + ',\n'.join(lines) + '\n}\n', encoding='utf-8', newline='\n')
    print(f'{len(result)} 个问卷场景，{sum(map(len, result.values()))} 个已确认名次')


if __name__ == '__main__':
    try:
        main()
    except (KeyError, TypeError, ValueError, OSError) as error:
        raise SystemExit(f'无法导入问卷校对结果 {error}') from error
