"""从本地 Jones 品牌包提取首页和记录页素材，不将品牌手册或原始设计文件打进 ZIP。"""
import io
from pathlib import Path

import pymupdf
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'materials' / 'Brand Ressources 2'
OUT = ROOT / 'minitool' / 'assets' / 'home'


def build():
    OUT.mkdir(exist_ok=True)
    # 保留完整横版组合标的原始比例和白色，透明净空由首页排版提供。
    with Image.open(SOURCE / 'logos/PNGs/jones-horizontal-logo-white.png') as logo:
        alpha = logo.getchannel('A')
        alpha = alpha.crop(alpha.getbbox())
        alpha.thumbnail((580, 120), Image.Resampling.LANCZOS)
        mark = Image.new('RGBA', alpha.size, 'white')
        mark.putalpha(alpha)
        mark.save(OUT / 'jones.png', optimize=True)

    # 取封面的原始摄影层，避开手册标题与页码。
    with pymupdf.open(SOURCE / 'JONES_BrandGuidelines_August2019.pdf') as doc:
        ref = max(doc[0].get_images(), key=lambda im: im[2] * im[3])[0]
        with Image.open(io.BytesIO(doc.extract_image(ref)['image'])) as photo:
            peak = ImageOps.fit(photo.convert('RGB'), (960, 1170), centering=(.5, 0))
            peak.save(OUT / 'summit.webp', quality=84, method=6)

    # Jonestopia 山脊局部反相双色印刷效果，原画题头和图框在裁切范围之外。
    with Image.open(SOURCE / 'Jonestopia.png') as poster:
        # 收藏和历史共用完整海报，保留图名、雪道和右下角的指北针。
        poster.convert('RGB').save(OUT / 'jonestopia-map.webp', quality=81, method=6)
        ridge = poster.crop((24, 146, 841, 451)).convert('L')
        art = ImageOps.colorize(ridge, black='#a6d7ea', white='#0c283e')
        art.save(OUT / 'jonestopia.webp', quality=81, method=6)


if __name__ == '__main__':
    build()
