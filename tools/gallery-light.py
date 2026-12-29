#!/usr/bin/env python3
"""画室：把一幅画变成夜空里的光（<id>-light.webp），缺小图时顺便生成 <id>-thumb.webp。

    python3 tools/gallery-light.py            # 所有画
    python3 tools/gallery-light.py bird       # 只做一幅

读 source/images/gallery/<id>.webp，需要 Pillow 和 numpy。原画只读，不改。

不管原画是黑墨还是彩色，光都是同一种：只取笔触的轻重当透明度，纸和大片淡彩变成
透明，然后统一从左上到右下染成 香槟金 -> 星光白 -> 月光银（颜色和
source/_data/signal-base.styl 的 --gold、--fg、--silver 一致）。
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

DIR = Path(__file__).resolve().parent.parent / 'source' / 'images' / 'gallery'
SIZE = 1200   # 光的长边
THUMB = 800   # 小图的长边
GOLD, WHITE, SILVER = (214, 199, 169), (236, 239, 244), (148, 163, 184)


def fit(image, side):
    scale = min(1, side / max(image.size))
    return image.resize([max(1, round(n * scale)) for n in image.size], Image.LANCZOS)


def filtered(values, *filters):
    """在缩小的图上做大范围滤镜，再放大回来。"""
    h, w = values.shape
    small = Image.fromarray((np.clip(values, 0, 1) * 255).astype('uint8')).resize((max(1, w // 8), max(1, h // 8)), Image.BOX)
    for f in filters:
        small = small.filter(f)
    return np.asarray(small.resize((w, h), Image.BICUBIC)) / 255


def strokes(image):
    """笔触的轻重，0（纸）到 1（最重的一笔）。"""
    rgb = np.asarray(image).astype(float) / 255
    ink = 1 - rgb @ [.2126, .7152, .0722]
    # 有底色的纸：最常见的浅色就是纸，纸纹的深浅起伏一起去掉
    low, paper = np.percentile(ink, [2, 20])
    paper = paper + 4 * (paper - low) if paper < .3 else 0
    ink = np.clip((ink - paper) / (1 - paper), 0, 1)
    # 比笔触宽得多的淡彩（水面、天空）当成纸：中值滤镜看不见笔触，只看见它们
    ink = np.clip(ink - filtered(ink, ImageFilter.MedianFilter(19)), 0, 1)
    # 每幅画最重的笔触一样亮；同一幅里的浅色（柳条、太阳）也提到相近的亮度
    top = np.percentile(ink[ink > .08], 92)
    near_top = np.maximum(filtered(ink, ImageFilter.MaxFilter(15), ImageFilter.GaussianBlur(5)), .3 * top)
    ink = ink / (.35 * top + .65 * np.minimum(near_top, top))
    ink = np.clip((ink - .1) / .9, 0, 1) ** .6
    # 画到纸边的笔触慢慢隐去，不留一刀切的边
    h, w = ink.shape
    edge = min(h, w) * .05
    near = lambda n: np.clip(np.minimum(np.arange(n) + .5, n - np.arange(n) - .5) / edge, 0, 1)
    fade = np.minimum.outer(near(h), near(w))
    return ink * fade * fade * (3 - 2 * fade)


def light(image):
    alpha = strokes(image)
    h, w = alpha.shape
    y, x = np.mgrid[0:h, 0:w]
    # 笔触多半在画面中间，两头收紧一点，三种颜色在每幅画里都看得到
    t = np.clip(((x / w + y / h) / 2 - .2) / .6, 0, 1)
    stops = np.array([GOLD, WHITE, SILVER], float)
    colour = np.stack([np.interp(t, [0, .5, 1], stops[:, i]) for i in range(3)], -1)
    return Image.fromarray(np.dstack([colour, alpha * 255]).round().astype('uint8'), 'RGBA')


def main():
    names = sys.argv[1:] or sorted(p.stem for p in DIR.glob('*.webp') if not p.stem.endswith(('-thumb', '-light')))
    for name in names:
        original = Image.open(DIR / f'{name}.webp').convert('RGB')
        thumb = DIR / f'{name}-thumb.webp'
        if not thumb.exists():
            fit(original, THUMB).save(thumb, quality=84, method=6)
        out = DIR / f'{name}-light.webp'
        light(fit(original, SIZE)).save(out, quality=80, alpha_quality=80, method=6)
        print(f'{name}: {out.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
