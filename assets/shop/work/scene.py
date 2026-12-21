# -*- coding: utf-8 -*-
import random
from PIL import Image, ImageDraw
from common import *
from common import _dk, _lt

K_NEAR = 0.80


def _k(base_y, dpx, vpy=62.0):
    return max(0.45, (base_y - vpy - dpx) / (base_y - vpy))


def _panel(d, x0, y0, x1, y1, base=(144, 96, 52), hi=(188, 136, 82), lo=(92, 56, 30), plank=9):
    R(d, x0, y0, x1, y1, C(*base))
    gx = x0 + plank - 1
    while gx < x1:
        for yy in range(y0, y1 + 1):
            P(d, gx, yy, C(*_dk(base, 22)))
            if gx + 1 <= x1:
                P(d, gx + 1, yy, C(*_lt(base, 16)))
        gx += plank
    R(d, x0, y0, x1, y0, C(*_dk(base, 26)))
    R(d, x0, y0, x0, y1, C(*_dk(base, 26)))
    R(d, x0, y1, x1, y1, C(*hi))
    R(d, x1, y0, x1, y1, C(*hi))
    R(d, x0 + 1, y0 + 1, x1 - 1, y0 + 2, C(*_dk(base, 26)))


def draw_cabinet(img):
    k = _k(132, 14)
    img = box3d(img, 3, 52, 121, 131, k, base=(128, 82, 46))
    img = box3d(img, 2, 51, 58, 121, k)
    img = box3d(img, 0, 53, 52, 59, k, top=True, base=(170, 116, 64))
    d = ImageDraw.Draw(img)
    for (dx0, dx1) in ((6, 25), (28, 47)):
        R(d, dx0, 64, dx1, 114, C(140, 92, 50))
        R(d, dx0, 64, dx1, 64, C(96, 58, 32))
        R(d, dx0, 64, dx0, 114, C(96, 58, 32))
        R(d, dx0, 114, dx1, 114, C(184, 132, 78))
        R(d, dx1, 64, dx1, 114, C(184, 132, 78))
        _panel(d, dx0 + 4, 68, dx1 - 4, 110, base=(158, 106, 58), hi=(190, 138, 84), lo=(104, 64, 36), plank=6)
    for hx in (21, 29):
        R(d, hx, 87, hx + 2, 92, C(122, 86, 28))
        R(d, hx + 1, 88, hx + 1, 91, C(198, 152, 58))
        P(d, hx + 1, 88, C(242, 210, 120))
        P(d, hx + 1, 89, C(242, 210, 120))
    return img


def draw_seller_counter(img, sprites):
    k = _k(176, 16)
    img = box3d(img, 35, 108, 169, 174, k, base=(128, 82, 46))
    img = box3d(img, 35, 108, 139, 169, k)
    d = ImageDraw.Draw(img)
    _panel(d, 39, 144, 69, 164, (112, 70, 40))
    _panel(d, 74, 144, 104, 164, (112, 70, 40))
    d.rectangle([33, 138, 110, 170], outline=C(56, 32, 18))
    put(img, HERRING_MAP, FISH_PAINT, 84, 150)
    for x0, ln in ((80, 6), (88, 6)):
        for q in range(ln):
            P(d, x0 + q, 157, C(150, 196, 206))
    for x0, ln in ((82, 5), (90, 5)):
        for q in range(ln):
            P(d, x0 + q, 159, C(108, 158, 190))
    img = box3d(img, 31, 112, 131, 139, k, top=True, base=(170, 116, 64))
    d = ImageDraw.Draw(img)
    for gx in (44, 62, 84, 102):
        P(d, gx, 131, C(226, 190, 132))
        P(d, gx + 1, 131, C(226, 190, 132))
    # журнал и чернильница с пером на столешнице
    R(d, 42, 124, 56, 127, C(236, 224, 190))
    R(d, 42, 127, 56, 132, C(120, 62, 46))
    R(d, 42, 124, 42, 132, C(88, 44, 34))
    R(d, 42, 132, 56, 132, C(86, 42, 32))
    R(d, 44, 128, 54, 128, C(210, 166, 82))
    for px_ in (46, 50, 54):
        P(d, px_, 125, C(204, 188, 150))
    R(d, 61, 128, 66, 132, C(52, 58, 72))
    R(d, 61, 128, 66, 128, C(112, 116, 128))
    R(d, 62, 126, 65, 127, C(40, 44, 54))
    R(d, 63, 126, 64, 126, C(40, 72, 120))
    P(d, 62, 129, C(112, 116, 128))
    P(d, 62, 130, C(112, 116, 128))
    for kk in range(8):
        P(d, 65 + kk, 125 - kk, C(242, 234, 208))
    img.alpha_composite(sprites["scales"], (78, 100))
    return img


def draw_fish_counter(img, sprites):
    k = _k(175, 22)
    img = box3d(img, 127, 234, 168, 174, k, base=(128, 82, 46))
    img = box3d(img, 127, 234, 137, 168, k)
    d = ImageDraw.Draw(img)
    _panel(d, 132, 142, 177, 163, (112, 70, 40))
    _panel(d, 183, 142, 229, 163, (112, 70, 40))
    for px_ in (131, 180, 231):
        for ny in (140, 165):
            P(d, px_, ny, C(52, 31, 18))
    # ценник
    R(d, 202, 144, 214, 155, PAPER)
    R(d, 202, 144, 214, 144, C(250, 240, 214))
    R(d, 214, 144, 214, 155, PAPER_DK)
    R(d, 202, 155, 214, 155, PAPER_DK)
    P(d, 208, 145, WOOD_1)
    P(d, 208, 146, WOOD_1)
    for q in range(205, 212):
        P(d, q, 148, INK)
        P(d, q, 153, RED_INK)
    for q in range(205, 210):
        P(d, q, 150, INK)
    img = box3d(img, 123, 238, 131, 137, k, top=True, base=(170, 116, 64))
    # поддон со льдом на столешнице
    d = ImageDraw.Draw(img)
    R(d, 133, 117, 222, 121, C(112, 69, 38))
    R(d, 133, 117, 222, 118, C(180, 124, 70))
    R(d, 222, 117, 222, 121, C(78, 47, 26))
    lr = random.Random(11)
    R(d, 136, 121, 220, 128, ICE_MID)
    for q in range(136, 221):
        P(d, q, 120 + (q * 7 // 6) % 2, ICE)
    for _ in range(90):
        P(d, lr.randrange(137, 220), lr.randrange(121, 129), lr.choice([ICE, ICE_W, ICE_DK, ICE_DK]))
    R(d, 133, 128, 222, 132, WOOD_3)
    R(d, 133, 128, 222, 128, WOOD_4)
    R(d, 133, 132, 222, 132, WOOD_1)
    R(d, 133, 129, 133, 131, WOOD_5)
    R(d, 222, 129, 222, 131, WOOD_2)
    put(img, FISH_MAP, FISH_SILVER, 138, 121)
    put(img, FISH_MAP, FISH_SALMON, 158, 122)
    put(img, HERRING_MAP, FISH_SILVER, 180, 123)
    put(img, FISH_MAP, FISH_SILVER, 192, 122, flip=True)
    return img


def draw_crate(img, sprites):
    k = _k(179, 18)
    img = box3d(img, 168, 213, 151, 178, k, base=(150, 100, 54), plank=12)
    d = ImageDraw.Draw(img)
    for sy in (151, 159, 167):
        R(d, 168, sy, 213, sy, C(206, 156, 98))
        R(d, 168, sy + 6, 213, sy + 6, C(96, 58, 32))
    for nx in (171, 210):
        for ny in (154, 162, 170, 176):
            P(d, nx, ny, C(52, 31, 18))
    put(img, HERRING_MAP, FISH_SILVER, 172, 140)
    put(img, FISH_MAP, FISH_SALMON, 180, 142)
    put(img, FISH_MAP, FISH_SILVER, 190, 140, flip=True)
    put(img, HERRING_MAP, FISH_SILVER, 196, 145, flip=True)
    return img


def draw_table(img):
    k = _k(178, 14)
    img = box3d(img, 256, 262, 157, 177, k)
    img = box3d(img, 306, 312, 157, 177, k)
    img = box3d(img, 258, 312, 151, 158, k, base=(150, 100, 54))
    d = ImageDraw.Draw(img)
    R(d, 276, 152, 296, 157, C(184, 132, 76))
    R(d, 276, 152, 296, 152, C(112, 69, 38))
    R(d, 276, 157, 296, 157, C(86, 52, 30))
    R(d, 276, 152, 276, 157, C(112, 69, 38))
    R(d, 296, 152, 296, 157, C(86, 52, 30))
    R(d, 285, 155, 287, 155, C(198, 152, 58))
    img = box3d(img, 252, 317, 144, 151, k, top=True, base=(176, 122, 68))
    d = ImageDraw.Draw(img)
    # миска с рыбой
    R(d, 260, 139, 278, 141, C(180, 124, 70))
    R(d, 260, 139, 278, 139, C(214, 164, 102))
    R(d, 262, 140, 276, 140, C(96, 58, 32))
    for cx in (265, 269, 273):
        P(d, cx, 140, C(216, 230, 236))
        P(d, cx, 139, C(126, 162, 178))
    P(d, 264, 137, C(86, 122, 138))
    P(d, 272, 136, C(86, 122, 138))
    P(d, 269, 138, C(126, 162, 178))
    R(d, 261, 142, 277, 142, C(158, 106, 58))
    R(d, 263, 143, 275, 143, C(140, 92, 50))
    R(d, 265, 144, 273, 144, C(112, 69, 38))
    # доска, филе, нож
    R(d, 283, 140, 309, 144, C(214, 164, 102))
    R(d, 283, 140, 309, 140, C(242, 208, 148))
    R(d, 283, 144, 309, 144, C(180, 124, 70))
    R(d, 283, 140, 283, 144, C(242, 208, 148))
    R(d, 287, 137, 297, 137, C(206, 112, 74))
    R(d, 287, 138, 297, 138, C(244, 182, 130))
    R(d, 287, 139, 297, 139, C(150, 74, 52))
    for xx in (290, 293, 296):
        P(d, xx, 138, C(206, 112, 74))
    R(d, 299, 136, 305, 138, C(196, 204, 214))
    R(d, 299, 136, 305, 136, C(240, 244, 248))
    R(d, 299, 138, 305, 138, C(128, 136, 150))
    R(d, 306, 136, 310, 138, C(78, 47, 26))
    R(d, 306, 136, 310, 136, C(146, 96, 52))
    return img


def draw_stool(img):
    k = _k(180, 10)
    img = box3d(img, 217, 221, 162, 177, k)
    img = box3d(img, 230, 234, 162, 177, k)
    img = box3d(img, 221, 230, 169, 172, k)
    img = box3d(img, 214, 237, 156, 162, k, top=True, base=(170, 116, 64))
    return img
