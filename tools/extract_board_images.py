"""按 26–27 手册的产品标题和透明蒙版提取板图，保留已有高清成品。

不带参数时只补缺图。传入指定文件名（不带 .webp）时只重建对应产品图。
"""
import argparse
import io
import json
import re
from pathlib import Path

import pymupdf
from extract_board_copy import NAME_MAP, PDF
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'minitool' / 'assets' / 'boards'


def slug(name):
    return re.sub(r'[^0-9A-Za-z]+', '-', name.replace('’', '').replace("'", '')).strip('-').lower()


def products(doc):
    """同一产品多次登场时使用首个产品页，与文案提取一致。"""
    locations = {}
    for page_no in range(49, 89):
        for x, y, _, _, text, *_ in doc[page_no - 1].get_text('blocks'):
            name = NAME_MAP.get(text.strip())
            if name and y < 25:
                locations.setdefault(slug(name), (page_no, x >= 290, False))
    # 第 78 页左下单列了 Happy Mountain 套装，左上是 Prodigy 套装。
    locations['kids-happy-mountain-package'] = (78, False, True)
    return locations


def board_image(doc, location, package):
    page_no, right, bottom = location
    page = doc[page_no - 1]
    refs = [im['xref'] for im in page.get_image_info(xrefs=True)
            if min(im['width'], im['height']) >= 400
            and (im['bbox'][0] >= 290) == right
            and (im['bbox'][1] >= 450) == bottom]
    masks = {r[0]: r[1] for r in page.get_images()}
    if len(refs) != 1 or not masks.get(refs[0]):
        raise ValueError(f'请检查手册产品图 {location} {refs}')
    ref = refs[0]
    image = Image.open(io.BytesIO(doc.extract_image(ref)['image'])).convert('RGBA')
    alpha = Image.open(io.BytesIO(doc.extract_image(masks[ref])['image'])).convert('L')
    image.putalpha(alpha)
    if not package:
        # 常规产品图左侧为板面，右侧为板底。套装只有一个完整包装盒。
        image = image.crop((0, 0, image.width // 2, image.height))
    return image.crop(image.getbbox())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('names', nargs='*', help='需要重建的产品图文件名，不含扩展名')
    names = set(parser.parse_args().names)
    try:
        models = json.loads((ROOT / 'data/jones-specs.json').read_text(encoding='utf-8'))
    except (ValueError, OSError) as error:
        raise SystemExit(f'请检查规格文件 {error}') from error
    expected = {slug(m['name']) for m in models}
    if names - expected:
        raise SystemExit(f'未知的产品图 {names - expected}')
    OUT.mkdir(parents=True, exist_ok=True)
    with pymupdf.open(PDF) as doc:
        locations = products(doc)
        if set(locations) != expected:
            raise ValueError(f'产品图标题与规格表不一致 {set(locations) ^ expected}')
        for name, location in locations.items():
            target = OUT / f'{name}.webp'
            if name not in names and (names or target.exists()):
                continue
            image = board_image(doc, location, name.endswith('-package'))
            image.save(target, 'WEBP', quality=94, method=6)
            print(f'p{location[0]} {target.name} {image.size}')


if __name__ == '__main__':
    main()
