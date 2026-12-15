"""对照仓库根目录的 26-27 手册检查规格与文案，不修改成品。"""
import json
from collections import Counter
from pathlib import Path

import build_data
import extract_board_copy as copy
import extract_jones_specs as specs
import pymupdf


def verify(path: Path, expected):
    try:
        actual = json.loads(path.read_text(encoding='utf-8'))
    except (ValueError, OSError) as error:
        raise SystemExit(f'无法加载 {path} {error}') from error
    if actual != expected:
        raise SystemExit(f'{path.name} 与 {specs.PDF.name} 不一致，请重新提取')


def main():
    with pymupdf.open(specs.PDF) as doc:
        models = specs.extract(doc)
        verify(specs.OUT, models)
        verify(copy.OUT, copy.extract(doc))
        # 独立按 PDF 文本行复核列边界，防止单独排版的体重加号串到 US 鞋码。
        counts = Counter(m['page'] for m in models for _ in m['sizes'])
        for page in range(134, 139):
            lines = [specs.norm(t) for t in str(doc[page - 1].get_text()).splitlines()]
            weights = [i for i, t in enumerate(lines) if 'lbs.' in t]
            if counts[page] != len(weights):
                raise SystemExit(f'p{page} 少行或多行，PDF {len(weights)} 行，JSON {counts[page]} 行')
            sizes = (s for m in models if m['page'] == page for s in m['sizes'])
            for i, size in zip(weights, sizes, strict=True):
                expected = (lines[i - 1], '+' in lines[i].split('/')[-1], lines[i + 1], lines[i + 2])
                actual = (size['size'], size['weight_kg_open'], size['boot_us'], size['boot_eu'])
                if actual != expected:
                    raise SystemExit(f'p{page} 尺码、体重上限或鞋码错列，PDF {expected}，JSON {actual}')
        if (build_data.ASSETS / 'data.js').read_text(encoding='utf-8') != build_data.build():
            raise SystemExit('前端数据与手册提取结果不一致，请执行 python tools/build_data.py')
        print(f'PDF 一致，{len(models)} 款，{sum(counts.values())} 行，已核对文案和前端数据')


if __name__ == '__main__':
    main()
