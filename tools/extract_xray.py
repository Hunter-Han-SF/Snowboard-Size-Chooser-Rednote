"""从 26–27 手册生成同轮廓板面、构造图和侧视线。仅在更新手册时运行。"""
import json
from pathlib import Path

import cv2
import numpy as np
import pymupdf
from extract_board_images import PDF, board_image, products
from PIL import Image

ASSETS = Path(__file__).resolve().parents[1] / 'minitool/assets'
OUT = ASSETS / 'xray'
HEIGHT = 1200
SCALE = 8
# 这四款的板型标注是整张位图，不能按文字提取。手工核对图中从左至右的标注。
LABELS = {
    'mens-flagship-pro': 'High 3D Contour Base Medium Tapered High Traction Tech',
    'mens-mountain-twin-pro': 'Medium 3D Contour Base High Traction Tech',
    'mens-tweaker-pro': '3D Flip Tips Medium Traction Tech',
    'kids-happy-mountain': 'Junior 3D Contour Base',
}


def features(name, page, x):
    def text(top, bottom):
        raw = page.get_text('text', clip=pymupdf.Rect(x - 5, top, x + 255, bottom))
        return ''.join(raw.split())

    plan = LABELS.get(name, text(580, 689)).replace(' ', '')
    tech = text(748, 843)
    # 以产品页为准。没有标注的字段留空，不从相似板型推断材料。
    def level(label):
        for en, cn in [('Low', '低'), ('Medium', '中'), ('High', '高'), ('Junior', '儿童')]:
            if en + label in plan:
                return cn
        return ''

    def material(*choices):
        return next((s for s in choices if s in tech), '')

    core = material('控制型分离板板芯', '超级分离板板芯', '增强冲浪板芯', '融合板芯', '新升级技术板芯',
                    '增强板芯', '大师级板芯', '控制型板芯', '动力板芯')
    # p61 的「大」和「师级板芯」被相邻栏的文字隔开。
    if name == 'mens-mountain-twin' and '师级板芯' in tech:
        core = '大师级板芯'
    fiber = material('玄武岩纤维', '融合碳纤结构', '三轴玻璃纤维', '双轴玻璃纤维')
    base = material('烧结9900', '烧结8000', '挤压5000', '超强板底')
    if not (fiber and base and (core or name == 'kids-happy-mountain')):
        raise ValueError(f'{name} 的材料需核对')
    contour = level('3DContourBase')
    if not contour and '3DFlipTip' not in plan:
        raise ValueError(f'{name} 的板型需核对')
    result = {
        'contour': contour, 'traction': level('Traction'), 'taper': level('Tapered'),
        'core': core, 'fiber': fiber, 'base': base, 'stringer': '混合弦梁' in tech,
        'koroyd': 'Koroyd' in tech, 'floatPack': 'Float配置' in tech,
        'bridge': 'BoltlessBridge' in plan, 'hull': 'Speed' in plan and 'Hull' in plan,
    }
    return {key: value for key, value in result.items() if value}


def side_profile(red):
    """只取贯穿板长的实线中心。过滤文字、垂直虚线和下方的双向箭头。"""
    band = red[59 * SCALE:78 * SCALE]
    _, labels, stats, _ = cv2.connectedComponentsWithStats((band < 215).astype('uint8'))
    k = 1 + stats[1:, cv2.CC_STAT_WIDTH].argmax()
    x, _, w, _, _ = stats[k]
    if w < 210 * SCALE:
        raise ValueError(f'侧视线不连续 {w}')
    ink = labels[:, x:x + w] == k
    y = (ink.argmax(0) + len(ink) - 1 - ink[::-1].argmax(0)) / 2
    y = cv2.medianBlur(y.astype('float32'), 5).ravel()
    y = cv2.GaussianBlur(y.reshape(1, -1), (0, 1), SCALE * 1.25).ravel()
    # 48 段等距采样，保存到 360 × 22 的视图坐标，保留不同型号的拱高差。
    return (np.round(19 - (y.max() - y[np.linspace(0, w - 1, 49).astype(int)]) * 360 / w, 1)
            .astype(float).round(1).tolist())


def plan_image(page, x):
    rect = pymupdf.Rect(x, 593, x + 248, 674)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE), clip=rect, alpha=False)
    rgb = np.frombuffer(pix.samples, 'uint8').reshape(pix.height, pix.width, 3)
    # 浅灰底上的蓝线有时极细。闭合断点后取最大连通域，并排除指向侧视图的虚线。
    marks = (rgb[:59 * SCALE, :, 0] < 233).astype('uint8')
    closed = cv2.morphologyEx(marks, cv2.MORPH_CLOSE, np.ones((5, 5), 'uint8'))
    _, labels, stats, _ = cv2.connectedComponentsWithStats(closed)
    mask = labels == 1 + stats[1:, cv2.CC_STAT_AREA].argmax()
    rows = np.flatnonzero(mask.sum(1) > 12 * SCALE)
    cols = np.flatnonzero(mask.sum(0) > 8)
    deck = rgb[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]
    if deck.shape[1] < SCALE * 210:
        raise ValueError('构造图不完整')
    return cv2.rotate(deck, cv2.ROTATE_90_CLOCKWISE), side_profile(rgb[:, :, 0])


def texture(name, rgba, size):
    """如本地有高清底稿，只在与本款板面匹配时复用。底稿可能只有板底或来自旧款。"""
    source = ASSETS.parents[1] / 'data/boards_raw_hd' / f'{name}.webp'
    rgb = rgba[:, :, :3]
    if source.is_file():
        hd = np.asarray(Image.open(source).convert('RGB'))
        if hd.shape[1] > 1600:
            hd = hd[:, :hd.shape[1] // 2]
        sample = cv2.resize(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY), None, fx=4, fy=4)
        h, w = sample.shape
        if h <= hd.shape[0] and w <= hd.shape[1]:
            score = cv2.matchTemplate(cv2.cvtColor(hd, cv2.COLOR_RGB2GRAY), sample, cv2.TM_CCOEFF_NORMED)
            _, best, _, (x, y) = cv2.minMaxLoc(score)
            if best > .8:
                return cv2.resize(hd[y:y + h, x:x + w], size, interpolation=cv2.INTER_AREA)
    surface = cv2.resize(rgb, size, interpolation=cv2.INTER_CUBIC)
    return cv2.addWeighted(surface, 1.5, cv2.GaussianBlur(surface, (0, 0), 1.85), -.5, 0)


def topsheet(name, photo):
    """用产品图原始 SMask 拟合闭合轮廓。两侧平缓区加大平滑半径，板头、燕尾保留尖角。"""
    alpha = np.asarray(photo.getchannel('A'))
    x, y, w, h = cv2.boundingRect((alpha > 127).astype('uint8'))
    rgba = np.array(photo)[y:y + h, x:x + w]
    width = 2 * round(HEIGHT * w / (2 * h))
    size = (width, HEIGHT)
    surface = texture(name, rgba, size)
    high = cv2.resize(rgba[:, :, 3], (width * 3, HEIGHT * 3), interpolation=cv2.INTER_LINEAR)
    contours, _ = cv2.findContours((high > 127).astype('uint8'), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    points = max(contours, key=cv2.contourArea)[:, 0].astype('float32')

    def smooth(radius):
        wrapped = np.pad(points, ((radius * 4, radius * 4), (0, 0)), mode='wrap')
        return cv2.GaussianBlur(wrapped, (1, 0), radius)[radius * 4:-radius * 4]

    t = points[:, 1:] / high.shape[0]
    blend = np.clip((np.minimum(t, 1 - t) - .09) / .08, 0, 1)
    line = smooth(11) * (1 - blend) + smooth(46) * blend
    coverage = np.zeros_like(high)
    cv2.fillPoly(coverage, [np.rint(line * 16).astype('int32')], 255, lineType=cv2.LINE_AA, shift=4)
    mask = cv2.resize(coverage, size, interpolation=cv2.INTER_AREA)
    # 原始底稿外缘混有白边与压缩色块。从轮廓内侧向外延展颜色，仅平滑最外圈。
    inner = cv2.erode((mask == 255).astype('uint8'), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)),
                      borderType=cv2.BORDER_CONSTANT, borderValue=0)
    _, nearest = cv2.distanceTransformWithLabels(1 - inner, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    extended = surface[inner > 0][nearest - 1]
    softened = cv2.GaussianBlur(extended, (0, 0), 1.75)
    mix = cv2.GaussianBlur(inner.astype('float32'), (0, 0), 2.0)[:, :, None]
    return (extended * mix + softened * (1 - mix)).astype('uint8'), mask


def blueprint(diagram, mask):
    """提亮手册中的孔位、弦梁、层压细线，沿共用的板形轮廓加一圈冰蓝高光。"""
    h, w = mask.shape
    if abs(diagram.shape[1] / diagram.shape[0] * h / w - 1) > .08:
        raise ValueError(f'板形与构造图宽高比差异过大 {diagram.shape} {mask.shape}')
    rgb = cv2.resize(diagram, (w, h), interpolation=cv2.INTER_AREA).astype('float32') / 255
    lum = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    fine = np.clip((cv2.GaussianBlur(lum, (0, 0), 2) - lum) * 9, 0, 1)
    detail = np.clip((cv2.GaussianBlur(lum, (0, 0), 9) - lum) * 5, 0, 1)
    body = np.clip((rgb[:, :, 2] - rgb[:, :, 0]) * 1.35 + (.95 - lum) * .8, 0, 1)
    distance = cv2.distanceTransform(np.pad((mask > 128).astype('uint8'), 1), cv2.DIST_L2, 5)[1:-1, 1:-1]
    edge = np.exp(-distance / 7)
    # 保留勺型渐变和弦梁的明暗层次，避免过曝遮掉原图的纹理。
    out = np.array([12, 43, 75]) + body[:, :, None] * [19, 95, 133]
    out = out + edge[:, :, None] * [38, 98, 104]
    out = out + (.7 * fine + .45 * detail)[:, :, None] * [218, 241, 248]
    out = out + np.clip(2.4 - distance, 0, 1)[:, :, None] * [126, 167, 171]
    return np.clip(out, 0, 255).astype('uint8')


def build():
    OUT.mkdir(exist_ok=True)
    info = {}
    with pymupdf.open(PDF) as doc:
        for name, location in products(doc).items():
            if name.endswith('-package'):
                continue
            number, right, _ = location
            page = doc[number - 1]
            x = 308 if right else 38
            print(name, flush=True)
            spec = features(name, page, x)
            picture, profile = plan_image(page, x)
            surface, alpha = topsheet(name, board_image(doc, location, False))
            scan = blueprint(picture, alpha)
            # 同一张图左右两帧，保证两个图层同时解码且 Alpha 逐像素相同。
            frames = [np.dstack([frame, alpha]) for frame in (surface, scan)]
            # 给纹理采样留出透明边距，缩小时不串色。
            pair = np.hstack([np.pad(frame, ((0, 0), (4, 4), (0, 0))) for frame in frames])
            Image.fromarray(pair).save(OUT / f'{name}.webp', quality=84, method=4)
            info[name] = dict(page=number, width=pair.shape[1] // 2, profile=profile, **spec)
    if len(info) != 46:
        raise ValueError('未找到全部 46 款单板')
    payload = json.dumps(info, ensure_ascii=False, separators=(',', ':'))
    (ASSETS / 'xray-data.js').write_text('// Jones 26–27 产品页，由 tools/extract_xray.py 生成\n'
                                         + 'window.JONES_XRAY = ' + payload + ';\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    build()
