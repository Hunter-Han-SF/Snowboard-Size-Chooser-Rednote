"""复核透视图的轮廓。传入解压后的包目录可直接验收上传包。"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
import pymupdf
from extract_board_images import PDF, board_image, products
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def check_frames(path, meta):
    with Image.open(path) as image:
        assert image.size == (meta['width'] * 2, 1200)
        surface, blue = np.hsplit(np.array(image.getchannel('A')), 2)
    assert np.array_equal(surface, blue), f'{path} 的板面和蓝图边缘不重合'
    assert not surface[:, :2].any() and not surface[:, -2:].any(), path
    assert np.count_nonzero((surface > 0) & (surface < 255)) > 1000, f'{path} 缺少抗锯齿过渡'
    mask = (surface > 127).astype('uint8')
    contour, _ = cv2.findContours(mask, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    assert len(contour) == 1, f'{path} 轮廓断开或存在孔洞'
    x, y, w, h = cv2.boundingRect(mask)
    assert w > 200 and h > 1180 and mask.sum() > .74 * w * h, path
    return mask[y:y + h, x:x + w]


def overlap(mask, image):
    alpha = np.asarray(image.getchannel('A'))
    x, y, w, h = cv2.boundingRect((alpha > 127).astype('uint8'))
    original = cv2.resize(alpha[y:y + h, x:x + w], mask.shape[::-1]) > 127
    return float((mask & original).sum() / (mask | original).sum())


def main():
    assets = (Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'minitool') / 'assets'
    payload = (assets / 'xray-data.js').read_text(encoding='utf8').split('window.JONES_XRAY = ')[1]
    catalog = json.loads(payload.strip().removesuffix(';'))
    assert len(catalog) == 46 and set(catalog) == {f.stem for f in (assets / 'xray').glob('*.webp')}
    masks = {key: check_frames(assets / 'xray' / f'{key}.webp', spec) for key, spec in catalog.items()}
    print('PASS 46 matched alpha masks, no holes or detached pixels')
    if not PDF.is_file():
        print('SKIP local catalog unavailable')
        return
    with pymupdf.open(PDF) as doc:
        places = products(doc)
        scores = []
        for key, mask in masks.items():
            assert catalog[key]['page'] == places[key][0]
            score = overlap(mask, board_image(doc, places[key], False))
            assert score >= .99, (key, score)
            scores.append(score)
        print(f'PASS PDF silhouette IoU: mean {np.mean(scores):.3%}, min {min(scores):.3%}')


if __name__ == '__main__':
    main()
