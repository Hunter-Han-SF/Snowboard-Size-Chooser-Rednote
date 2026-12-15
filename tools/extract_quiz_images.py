"""从 26–27 手册裁出问卷按钮右侧的小幅滑行照片。"""
import io
from pathlib import Path

import pymupdf
from extract_board_copy import PDF
from PIL import Image, ImageOps

OUT = Path(__file__).resolve().parents[1] / 'minitool/assets/quiz'
# 手册页码、裁剪中心的纵向位置、是否水平翻转以避开左侧文字。
SCENES = {
    'beginner': (52, .28, True),
    'turns': (47, .20, False),
    'expert': (1, .22, False),
    'resort': (16, .57, True),
    'touring': (92, .54, False),
    'piste': (46, .42, False),
    'carve': (48, .45, False),
    'freeride': (108, .535, False),
    'park': (63, .14, False),
    'surf': (8, .56, False),
    'all': (103, .65, True),
    'steep': (96, .51, False),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with pymupdf.open(PDF) as doc:
        for name, (page, center, mirror) in SCENES.items():
            ref, = [r[0] for r in doc[page - 1].get_images() if not r[1] and min(r[2:4]) > 600]
            photo = Image.open(io.BytesIO(doc.extract_image(ref)['image'])).convert('RGB')
            # 登滑者靠近照片右缘，收紧取景给按钮末尾的箭头留空。
            if name == 'touring':
                photo = photo.crop((round(photo.width * .32), 0, photo.width, photo.height))
            height = round(photo.width * 2 / 3)
            top = max(0, min(photo.height - height, round(photo.height * center - height / 2)))
            crop = photo.crop((0, top, photo.width, top + height)).resize((384, 256), Image.Resampling.LANCZOS)
            if mirror:
                crop = ImageOps.mirror(crop)
            ice = ImageOps.colorize(crop.convert('L'), '#05152a', '#d3e7f9', '#6389ab')
            Image.blend(crop, ice, .64).save(OUT / f'{name}.webp', quality=76, method=6)


if __name__ == '__main__':
    main()
