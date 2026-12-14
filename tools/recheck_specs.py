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
        # 直接以各页滑手体重列的 lbs. 计数，独立于尺码识别和型号划分。
        counts = Counter(m['page'] for m in models for _ in m['sizes'])
        for page in range(134, 139):
            rows = str(doc[page - 1].get_text()).count('lbs.')
            if counts[page] != rows:
                raise SystemExit(f'p{page} 少行或多行，PDF {rows} 行，JSON {counts[page]} 行')
        if (build_data.ASSETS / 'data.js').read_text(encoding='utf-8') != build_data.build():
            raise SystemExit('前端数据与手册提取结果不一致，请执行 python tools/build_data.py')
        print(f'PDF 一致，{len(models)} 款，{sum(counts.values())} 行，已核对文案和前端数据')


if __name__ == '__main__':
    main()
