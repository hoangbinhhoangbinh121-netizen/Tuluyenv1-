#!/usr/bin/env python3
"""v22.7 — sinh 10 ảnh banner đột phá đại cảnh giới (mỗi nhóm cảnh giới một ảnh) → assets/breakthrough/bt_<key>.png. Chạy: python3 scripts/make_breakthrough_banners_v22_7.py"""
import math, os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'breakthrough'); os.makedirs(OUT, exist_ok=True)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
W, H = 960, 320
GROUPS = [  # key, tên, màu chính, số tia, số vòng
    ('phamdao', 'PHÀM ĐẠO', (111, 207, 151), 12, 4), ('tiendao', 'TIÊN ĐẠO', (86, 204, 242), 16, 5), ('vuongdao', 'VƯƠNG ĐẠO', (242, 201, 76), 18, 5),
    ('tondao', 'TÔN ĐẠO', (187, 107, 217), 20, 6), ('dedao', 'ĐẾ ĐẠO', (235, 87, 87), 24, 6), ('todao', 'TỔ ĐẠO', (155, 81, 224), 28, 7),
    ('daoto', 'ĐẠO TỔ', (45, 156, 219), 32, 7), ('thiendao', 'THIÊN ĐẠO', (242, 153, 74), 36, 8), ('chiton', 'CHÍ TÔN', (0, 194, 168), 40, 8),
    ('sieuthoat', 'SIÊU THOÁT', (255, 255, 255), 48, 9),
]
def mix(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)
for idx, (key, name, col, rays, rings) in enumerate(GROUPS):
    rnd = random.Random(2270 + idx)
    img = Image.new('RGB', (W, H), mix(col, 0.10)); px = img.load()
    for y in range(H):                       # nền chuyển sắc theo bán kính
        for x in range(0, W):
            d = math.hypot(x - W / 2, (y - H / 2) * 1.6) / (W / 2); k = max(0.0, 1.0 - d)
            c = mix(col, 0.08 + 0.55 * k * k); px[x, y] = c
    glow = Image.new('RGB', (W, H), (0, 0, 0)); g = ImageDraw.Draw(glow)
    cx, cy = W / 2, H / 2
    for r in range(rays):                    # tia sáng
        a = 2 * math.pi * r / rays
        g.line([(cx, cy), (cx + math.cos(a) * W, cy + math.sin(a) * W)], fill=mix(col, 0.35), width=3 if r % 2 else 1)
    for r in range(1, rings + 1):            # vòng pháp trận
        R = 26 + r * 22; g.ellipse([cx - R, cy - R * 0.62, cx + R, cy + R * 0.62], outline=mix(col, 0.9 - r * 0.07), width=2)
    for _ in range(90 + idx * 14):           # tinh tú
        x, y = rnd.randint(0, W), rnd.randint(0, H); s = rnd.choice((1, 1, 2, 3)); g.ellipse([x, y, x + s, y + s], fill=mix(col, 1.0))
    glow = glow.filter(ImageFilter.GaussianBlur(1.2))
    img = Image.blend(img, Image.eval(Image.composite(glow, img, glow.convert('L').point(lambda v: 255 if v > 8 else 0)), lambda v: v), 0.85)
    d = ImageDraw.Draw(img)
    f1 = ImageFont.truetype(FONT, 54); f2 = ImageFont.truetype(FONT, 22)
    t1, t2 = name, 'ĐỘT PHÁ ĐẠI CẢNH GIỚI'
    for dx, dy in ((2, 2), (-2, 2), (2, -2), (-2, -2)): d.text((cx + dx, cy - 10 + dy), t1, font=f1, anchor='mm', fill=(0, 0, 0))
    d.text((cx, cy - 10), t1, font=f1, anchor='mm', fill=(255, 255, 255))
    d.text((cx, cy + 46), t2, font=f2, anchor='mm', fill=mix(col, 1.0) if sum(col) < 700 else (230, 230, 230))
    d.rectangle([2, 2, W - 3, H - 3], outline=mix(col, 0.9), width=3)
    img.quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(os.path.join(OUT, f'bt_{key}.png'), optimize=True)
print('ok', len(GROUPS))
