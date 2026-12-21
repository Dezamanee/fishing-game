# -*- coding: utf-8 -*-
import math, random
from PIL import Image, ImageDraw
from common import *

W, H = 320, 180
VPX, VPY = 160.0, 62.0
BACK_L, BACK_R, BACK_T, BACK_B = 36, 284, 22, 104
LEFT_WALL = [(0, 10), (BACK_L, BACK_T), (BACK_L, BACK_B), (0, 116)]
RIGHT_WALL = [(W - 1, 10), (W - 1, 116), (BACK_R, BACK_B), (BACK_R, BACK_T)]
FLOOR_POLY = [(BACK_L, BACK_B), (BACK_R, BACK_B), (W - 1, 116), (W - 1, H - 1), (0, H - 1), (0, 116)]
CEIL_POLY = [(0, 0), (W - 1, 0), (W - 1, 10), (BACK_R, BACK_T), (BACK_L, BACK_T), (0, 10)]


def _lin(c, k):
    return (min(255, c[0] + k), min(255, c[1] + k), min(255, c[2] + k))


def _dar(c, k):
    return (max(0, c[0] - k), max(0, c[1] - k), max(0, c[2] - k))


def _ray_y(cx, yb, x):
    return VPY + (yb - VPY) * (x - VPX) / (cx - VPX)


def draw_back_wall(img, d):
    rnd = random.Random(777)
    y = BACK_T
    row = 0
    while y < 99:
        h = min(11, 99 - y)
        R(d, BACK_L, y, BACK_R, y + h - 1, WALL_BASE)
        R(d, BACK_L, y, BACK_R, y, WALL_HL)
        R(d, BACK_L, y + h - 1, BACK_R, y + h - 1, WALL_GAP)
        if h >= 4:
            R(d, BACK_L, y + h - 2, BACK_R, y + h - 2, WALL_SH)
        for jx in ((row * 61 + 43) % 100 + 58, (row * 37 + 173) % 100 + 160):
            for yy in range(y, y + h):
                P(d, jx, yy, WALL_GAP)
                P(d, jx + 1, yy, WALL_HL)
                P(d, jx - 1, yy, WALL_SH)
        for _ in range(7):
            gx = rnd.randrange(BACK_L + 4, BACK_R - 14)
            gl = rnd.randrange(3, 10)
            gy = y + rnd.randrange(1, max(2, h - 2))
            c = rnd.choice([WALL_SH, WALL_SH, WALL_HL])
            for k in range(gl):
                if gx + k < BACK_R:
                    P(d, gx + k, gy, c)
        y += h
        row += 1
    for kx, ky in [(52, 93), (168, 30), (214, 92), (66, 88), (46, 60)]:
        R(d, kx, ky, kx + 3, ky + 1, WALL_SH)
        P(d, kx + 1, ky, WALL_GAP)
        P(d, kx + 2, ky, WALL_GAP)
        P(d, kx + 1, ky + 1, WALL_GAP)
        P(d, kx + 2, ky + 1, WALL_GAP)
        P(d, kx - 1, ky, WALL_HL)
        P(d, kx, ky - 1, WALL_HL)


def draw_floor(img):
    rnd = random.Random(4242)
    vpx, vpy = VPX, VPY
    dw = BACK_B - vpy
    step = 20
    ys = [104, 107, 111, 117, 127, 143, 162, 180]
    bases = [(104, 62, 38), (98, 58, 35), (110, 66, 41), (101, 60, 37)]
    fl = new(W, H)

    def seam_x(m, y):
        return vpx + (step * m / dw) * (y - vpy)

    def base_of(m):
        return bases[m % len(bases)]

    for bi in range(len(ys) - 1):
        y0, y1 = ys[bi], ys[bi + 1]
        for y in range(y0, y1):
            for idx in range(-9, 9):
                m = idx + 1
                xa = int(round(seam_x(idx, y)))
                xb = int(round(seam_x(idx + 1, y)))
                base = base_of(m)
                hi, sh = _lin(base, 18), _dar(base, 22)
                for x in range(max(0, xa), min(W, xb)):
                    if x == xa:
                        c = FLOOR_GAP
                    elif x == xa + 1:
                        c = hi
                    elif x == xb - 1:
                        c = sh
                    else:
                        c = base
                    fl.putpixel((x, y), C(*c))
    for bi in range(1, len(ys) - 1):
        y0, y1 = ys[bi], ys[bi + 1]
        for m in range(-8, 10):
            base = base_of(m)
            if ((m * 7 + bi * 11) % 5) < 2 and (y1 - y0) >= 4:
                xa0 = int(round(seam_x(m, y0)))
                xb0 = int(round(seam_x(m + 1, y0)))
                for x in range(max(0, xa0), min(W, xb0)):
                    fl.putpixel((x, y0), FLOOR_GAP)
                    if y0 + 1 < y1:
                        fl.putpixel((x, y0 + 1), C(*_dar(base, 18)))
                if y0 - 1 >= BACK_B:
                    xa1 = int(round(seam_x(m, y0 - 1))) + 2
                    xb1 = int(round(seam_x(m + 1, y0 - 1))) - 1
                    for x in range(max(0, xa1), min(W, xb1)):
                        fl.putpixel((x, y0 - 1), C(*_lin(base, 14)))
            t = rnd.choice([0.28, 0.5, 0.68])
            gs = y0 + 2 + rnd.randrange(0, max(1, (y1 - y0 - 3)))
            gl = min(y1 - 1, gs + rnd.randrange(2, 6))
            cg = _dar(base, 20) if rnd.random() < 0.65 else _lin(base, 16)
            for y in range(gs, gl + 1):
                xa = seam_x(m, y)
                xb = seam_x(m + 1, y)
                x = int(round(xa + t * (xb - xa)))
                if xa + 2 <= x <= xb - 2 and 0 <= x < W:
                    fl.putpixel((x, y), C(*cg))
            if (m + bi) % 2 == 0 and (y1 - y0) >= 7:
                gs2 = y0 + 1
                gl2 = min(y1 - 2, gs2 + 4)
                for y in range(gs2, gl2 + 1):
                    xa = seam_x(m, y)
                    xb = seam_x(m + 1, y)
                    x = int(round(xa + 0.16 * (xb - xa)))
                    if xa + 1 < x < xb - 1 and 0 <= x < W:
                        fl.putpixel((x, y), C(*_lin(base, 12)))
    return paste_masked(img, fl, FLOOR_POLY)


def draw_side_walls(img):
    for side in ("L", "R"):
        lay = new(W, H)
        dl = ImageDraw.Draw(lay)
        pts = LEFT_WALL if side == "L" else RIGHT_WALL
        dl.polygon(pts, fill=C(150, 104, 62))
        cx = BACK_L if side == "L" else BACK_R
        ex = 0 if side == "L" else W - 1
        rng = range(cx, ex - 1, -1) if side == "L" else range(cx, ex + 1)
        for yb in (22, 33, 44, 55, 66, 77, 88, 99, 104):
            for x in rng:
                yi = int(round(_ray_y(cx, yb, x)))
                dl.point((x, yi), fill=C(94, 58, 32))
                if yb != 104:
                    dl.point((x, yi + 1), fill=C(178, 128, 80))
                    dl.point((x, yi - 1), fill=C(126, 84, 48))
        for sx in (12, 24):
            if side == "R":
                sx = W - 1 - sx
            top = _ray_y(cx, 22, sx)
            bot = _ray_y(cx, 104, sx)
            for y in range(int(round(top)), int(round(bot)) + 1):
                dl.point((sx, y), fill=C(94, 58, 32))
                dl.point((sx + (1 if side == "L" else -1), y), fill=C(172, 122, 74))
        rnd = random.Random(31 if side == "L" else 47)
        for _ in range(60):
            x = rnd.randrange(1, cx - 1)
            k = rnd.randrange(0, 7)
            yt = _ray_y(cx, 22 + 11 * k, x)
            yb2 = _ray_y(cx, 22 + 11 * (k + 1), x)
            yy = int(round(yt + rnd.uniform(0.3, 0.75) * (yb2 - yt)))
            c = C(176, 126, 78) if rnd.random() < 0.5 else C(124, 82, 48)
            dl.point((x, yy), fill=c)
            if x + 1 < cx and rnd.random() < 0.6:
                dl.point((x + 1, yy), fill=c)
        img.alpha_composite(lay)
    # мягкие тени у внешнего края и в углах
    img = shade_rect(img, 0, 0, 5, H - 1, (30, 16, 8), 0.14)
    img = shade_rect(img, 30, 0, BACK_L - 1, H - 1, (30, 16, 8), 0.16)
    img = shade_rect(img, W - 6, 0, W - 1, H - 1, (30, 16, 8), 0.14)
    img = shade_rect(img, BACK_R + 1, 0, BACK_R + 6, H - 1, (30, 16, 8), 0.16)
    return img


def make_ceiling():
    lay = new(W, H)
    dl = ImageDraw.Draw(lay)
    dl.polygon(CEIL_POLY, fill=C(64, 38, 22))
    t = (0 - VPY) / (BACK_T - VPY)
    for xb in range(BACK_L + 12, BACK_R, 14):
        xt = int(round(VPX + (xb - VPX) * t))
        dl.line([(xb, BACK_T), (xt, 0)], fill=C(44, 25, 14))
    for (b0, b1) in ((56, 66), (104, 114), (206, 216), (254, 264)):
        t0 = int(round(VPX + (b0 - VPX) * t))
        t1 = int(round(VPX + (b1 - VPX) * t))
        dl.polygon([(b0, BACK_T - 1), (t0, 0), (t1, 0), (b1, BACK_T - 1)], fill=C(88, 52, 28))
        dl.line([(b0, BACK_T - 1), (t0, 0)], fill=C(120, 76, 44))
        dl.line([(b1, BACK_T - 1), (t1, 0)], fill=C(50, 29, 16))
        dl.line([(b0, BACK_T - 1), (b1, BACK_T - 1)], fill=C(38, 21, 12))
    return lay


def draw_baseboards(img, d):
    # задний плинтус
    R(d, BACK_L, 99, BACK_R, 103, C(82, 48, 26))
    R(d, BACK_L, 99, BACK_R, 99, C(204, 154, 100))
    R(d, BACK_L, 100, BACK_R, 100, C(124, 76, 44))
    R(d, BACK_L, 103, BACK_R, 103, C(30, 16, 8))
    for x in range(BACK_L + 8, BACK_R - 2, 24):
        P(d, x, 101, C(52, 30, 16))
        P(d, x, 102, C(52, 30, 16))
        P(d, x + 1, 101, C(112, 68, 38))
        P(d, x + 1, 102, C(112, 68, 38))
    # боковые плинтусы, продолжающие задний через угол
    for side in ("L", "R"):
        cx = BACK_L if side == "L" else BACK_R
        xs = 0 if side == "L" else W - 1
        yt = _ray_y(cx, 99, xs)
        ym = _ray_y(cx, 100, xs)
        ybf = _ray_y(cx, 104, xs)
        d.polygon([(cx, 99), (cx, 104), (xs, int(round(ybf))), (xs, int(round(yt)))], fill=C(82, 48, 26))
        d.line([(cx, 99), (xs, int(round(yt)))], fill=C(204, 154, 100))
        d.line([(cx, 100), (xs, int(round(ym)))], fill=C(124, 76, 44))
        d.line([(cx, 104), (xs, int(round(ybf)))], fill=C(30, 16, 8))
