# -*- coding: utf-8 -*-
import math, random
from PIL import Image, ImageDraw
from common import *
from room_shell import (W, H, VPX, VPY, BACK_L, BACK_R, BACK_T, BACK_B,
                        draw_back_wall, draw_floor, draw_side_walls, make_ceiling, draw_baseboards)

WIN_X, WIN_Y = 62, 26
DOOR_X, DOOR_Y = 240, 28


def draw_window(img, d):
    x0, y0 = WIN_X, WIN_Y
    gx0, gy0, gx1, gy1 = x0 + 5, y0 +5, x0 + 66, y0 + 48
    ox, oy = gx0, gy0
    # небо
    R(d, gx0, oy, gx1, oy + 5, C(158, 208, 226))
    R(d, gx0, oy + 6, gx1, oy + 10, C(178, 220, 232))
    R(d, gx0, oy + 11, gx1, oy + 14, C(204, 234, 236))
    R(d, gx0, oy + 15, gx1, oy + 15, C(228, 242, 234))
    for bx, by in [(ox + 9, oy + 6), (ox + 47, oy + 8)]:
        P(d, bx, by, C(84, 110, 124))
        P(d, bx + 1, by - 1, C(84, 110, 124))
        P(d, bx + 2, by, C(84, 110, 124))
    # холмы
    far = C(126, 162, 140)
    near = C(92, 134, 108)
    for x in range(gx0, gx1 + 1):
        top = oy + 17 - int(2.2 + 1.8 * math.sin(x * 0.16) + 1.2 * math.sin(x * 0.37))
        for yy in range(top, oy + 21):
            P(d, x, yy, far)
    for x in range(gx0, gx1 + 1):
        top = oy + 19 - int(1.3 + 1.2 * math.sin(x * 0.21 + 1.3))
        for yy in range(top, oy + 22):
            P(d, x, yy, near)
    # озеро
    R(d, gx0, oy + 20, gx1, oy + 29, C(76, 142, 170))
    R(d, gx0, oy + 30, gx1, gy1, C(60, 118, 148))
    R(d, gx0, oy + 20, gx1, oy + 20, C(150, 206, 224))
    for x in range(gx0, gx1 + 1):
        if (x * 7) % 5 in (0, 1):
            P(d, x, oy + 20, C(208, 236, 242))
    rnd = random.Random(99)
    for _ in range(42):
        rx = rnd.randrange(gx0 + 1, gx1 - 8)
        ry = rnd.randrange(oy + 22, gy1 - 1)
        rl = rnd.randrange(2, 8)
        c = rnd.choice([C(124, 184, 206), C(110, 172, 198), C(170, 216, 230)])
        for k in range(rl):
            P(d, rx + k, ry, c)
    for _ in range(10):
        rx = rnd.randrange(gx0 + 2, gx1 - 8)
        for k in range(rnd.randrange(2, 6)):
            P(d, rx + k, oy + 21 + rnd.randrange(0, 3), C(58, 108, 120))
    # камыши
    for sx, top in [(ox + 2, oy + 31), (ox + 5, oy + 26), (ox + 8, oy + 33), (ox + 11, oy + 35)]:
        for yy in range(top, gy1 + 1):
            P(d, sx, yy, C(62, 98, 66))
        P(d, sx - 1, top + 3, C(88, 130, 78))
        P(d, sx - 2, top + 2, C(88, 130, 78))
        P(d, sx + 1, top + 6, C(88, 130, 78))
    R(d, ox + 4, oy + 23, ox + 5, oy + 27, C(112, 78, 46))
    R(d, ox + 7, oy + 30, ox + 8, oy + 34, C(112, 78, 46))
    # лодка с рыбаком
    R(d, ox + 41, oy + 29, ox + 54, oy + 30, C(58, 40, 26))
    for x in range(ox + 43, ox + 52):
        P(d, x, oy + 29, C(96, 68, 42))
    R(d, ox + 46, oy + 25, ox + 47, oy + 28, C(46, 32, 22))
    R(d, ox + 45, oy + 24, ox + 46, oy + 24, C(46, 32, 22))
    for dx in range(0, 11, 2):
        P(d, ox + 43 + dx, oy + 31, C(44, 88, 112))
        P(d, ox + 44 + dx, oy + 32, C(44, 88, 112))
    # рама
    R(d, x0, y0, x0 + 71, y0 + 4, WOOD_2)
    R(d, x0, y0 + 49, x0 + 71, y0 + 53, WOOD_2)
    R(d, x0, y0 + 5, x0 + 4, y0 + 48, WOOD_2)
    R(d, x0 + 67, y0 + 5, x0 + 71, y0 + 48, WOOD_2)
    R(d, x0, y0, x0 + 71, y0, WOOD_3)
    R(d, x0, y0, x0, y0 + 53, WOOD_3)
    R(d, x0, y0 + 53, x0 + 71, y0 + 53, WOOD_0)
    R(d, x0 + 71, y0, x0 + 71, y0 + 53, WOOD_1)
    R(d, x0 + 1, y0 + 1, x0 + 70, y0 + 1, WOOD_4)
    R(d, x0 + 1, y0 + 1, x0 + 1, y0 + 52, WOOD_4)
    R(d, x0 + 4, y0 + 4, x0 + 67, y0 + 4, WOOD_1)
    R(d, x0 + 4, y0 + 4, x0 + 4, y0 + 49, WOOD_1)
    R(d, x0 + 67, y0 + 4, x0 + 67, y0 + 49, WOOD_3)
    R(d, x0 + 4, y0 + 49, x0 + 67, y0 + 49, WOOD_3)
    # переплёт
    bx = x0 + 33
    R(d, bx, y0 + 5, bx + 4, y0 + 48, WOOD_2)
    R(d, bx, y0 + 5, bx, y0 + 48, WOOD_3)
    R(d, bx + 4, y0 + 5, bx + 4, y0 + 48, WOOD_1)
    by = y0 + 24
    R(d, x0 + 5, by, x0 + 66, by + 4, WOOD_2)
    R(d, x0 + 5, by, x0 + 66, by, WOOD_3)
    R(d, x0 + 5, by + 4, x0 + 66, by + 4, WOOD_1)
    P(d, bx + 2, by + 2, WOOD_0)
    # подоконник
    sx0, sx1 = x0 - 5, x0 + 76
    R(d, sx0, y0 + 54, sx1, y0 + 59, WOOD_3)
    R(d, sx0, y0 + 54, sx1, y0 + 54, WOOD_5)
    R(d, sx0, y0 + 55, sx1, y0 + 55, WOOD_4)
    R(d, sx0, y0 + 59, sx1, y0 + 59, WOOD_1)
    R(d, sx0, y0 + 54, sx0, y0 + 59, WOOD_4)
    R(d, sx1, y0 + 54, sx1, y0 + 59, WOOD_2)
    for gx in range(sx0 + 8, sx1 - 10, 23):
        P(d, gx, y0 + 57, WOOD_2)
        P(d, gx + 1, y0 + 57, WOOD_2)
        P(d, gx + 2, y0 + 57, WOOD_4)


def _draw_open_leaf(d, x0, y0):
    """Створка двери, распахнутая внутрь комнаты (на левой петле)."""
    hx0, hx1 = x0 + 4, x0 + 21
    top_l, top_r = y0 + 4, y0 + 3
    bot_l, bot_r = 102, 103
    d.polygon([(hx0, top_l), (hx1, top_r), (hx1, bot_r), (hx0, bot_l)], fill=WOOD_2)
    # доски створки (сходятся к свободному краю)
    for t in (0.33, 0.66):
        xa = int(round(hx0 + (hx1 - hx0) * t))
        ya0 = int(round(top_l + (top_r - top_l) * t))
        ya1 = int(round(bot_l + (bot_r - bot_l) * t))
        for yy in range(ya0, ya1 + 1):
            P(d, xa, yy, WOOD_0)
            P(d, xa + 1, yy, WOOD_3)
    R(d, hx0 + 1, top_l + 1, hx0 + 2, bot_l - 1, WOOD_3)
    P(d, hx0 + 1, top_l + 1, WOOD_4)
    # поперечины
    for ly in (46, 84):
        R(d, hx0, ly, hx1, ly, WOOD_3)
        R(d, hx0, ly + 1, hx1, ly + 2, WOOD_1)
        R(d, hx0, ly + 5, hx1, ly + 5, WOOD_0)
        P(d, hx0 + 5, ly + 3, WOOD_0)
        P(d, hx0 + 11, ly + 3, WOOD_0)
    # петли
    for hy in (46, 84):
        R(d, hx0, hy, hx0 + 4, hy + 3, MT)
        R(d, hx0, hy, hx0 + 4, hy, MT_HL)
        P(d, hx0 + 2, hy + 2, MT_DK)
    # ручка у свободного края
    R(d, hx1 - 3, 62, hx1 - 1, 69, BR_DK)
    R(d, hx1 - 2, 63, hx1 - 2, 68, BR)
    P(d, hx1 - 2, 63, BR_HL)
    P(d, hx1 - 2, 65, WOOD_0)
    # контур створки
    d.line([(hx0, top_l), (hx1, top_r), (hx1, bot_r), (hx0, bot_l), (hx0, top_l)], fill=OUTLINE[:3])


def draw_door(img, d, open_door=False):
    x0, y0 = DOOR_X, DOOR_Y
    R(d, x0, y0, x0 + 43, y0 + 3, WOOD_1)
    R(d, x0, y0, x0 + 43, y0, WOOD_3)
    R(d, x0, y0 + 1, x0 + 43, y0 + 1, WOOD_2)
    R(d, x0, y0 + 4, x0 + 3, 103, WOOD_1)
    R(d, x0 + 40, y0 + 4, x0 + 43, 103, WOOD_1)
    R(d, x0, y0 + 4, x0, 103, WOOD_2)
    R(d, x0 + 3, y0 + 4, x0 + 3, 103, WOOD_0)
    R(d, x0 + 43, y0 + 4, x0 + 43, 103, WOOD_0)
    dx0, dy0, dx1 = x0 + 4, y0 + 4, x0 + 39
    if not open_door:
        vplanks(d, dx0, dy0, dx1, 101, WOOD_2, WOOD_3, WOOD_0, step=9)
        R(d, dx1 - 2, dy0, dx1, 101, C(96, 58, 32))
        for _ in range(18):
            gy = 38 + (_ * 13) % 58
            gx = dx0 + 2 + (_ * 7) % 30
            for k in range(3):
                if gx + k < dx1 - 2:
                    P(d, gx + k, gy, WOOD_1 if _ % 2 else C(128, 82, 46))
        for ly in (46, 84):
            R(d, dx0, ly, dx1, ly + 5, WOOD_1)
            R(d, dx0, ly, dx1, ly, WOOD_3)
            R(d, dx0, ly + 5, dx1, ly + 5, WOOD_0)
            for nx in (dx0 + 4, dx0 + 13, dx0 + 22, dx0 + 31):
                P(d, nx, ly + 2, WOOD_0)
                P(d, nx, ly + 3, WOOD_0)
                P(d, nx, ly + 3, WOOD_4)
        for hy in (47, 85):
            R(d, dx0, hy, dx0 + 9, hy + 3, MT)
            R(d, dx0, hy, dx0 + 9, hy, MT_HL)
            R(d, dx0 + 9, hy + 1, dx0 + 10, hy + 2, MT)
            P(d, dx0 + 3, hy + 2, MT_DK)
            P(d, dx0 + 7, hy + 2, MT_DK)
        hx, hy = x0 + 33, 62
        R(d, hx, hy, hx + 2, hy + 7, BR_DK)
        R(d, hx + 1, hy + 1, hx + 1, hy + 6, BR)
        P(d, hx + 1, hy + 1, BR_HL)
        P(d, hx + 1, hy + 3, WOOD_0)
        P(d, hx + 1, hy + 4, WOOD_0)
    else:
        # проём: двор, тропинка, трава и забор
        ax0, ax1, ay0, ay1 = dx0, dx1 - 1, dy0, 101
        R(d, ax0, ay0, ax1, ay1, C(176, 220, 232))
        R(d, ax0, ay0, ax1, ay0 + 8, C(158, 208, 226))
        R(d, ax0, ay0 + 12, ax1, ay0 + 15, C(212, 236, 236))
        R(d, ax0, ay0 + 16, ax1, ay0 + 18, C(132, 194, 216))
        R(d, ax0, ay0 + 19, ax1, ay0 + 22, C(122, 168, 108))
        R(d, ax0, ay0 + 23, ax1, ay1, C(112, 152, 96))
        rnd = random.Random(5)
        for _ in range(70):
            gx = rnd.randrange(ax0 + 1, ax1)
            gy = rnd.randrange(ay0 + 23, ay1)
            P(d, gx, gy, rnd.choice([C(96, 138, 84), C(138, 178, 112), C(104, 146, 90)]))
        # тропинка к крыльцу
        mid = (ax0 + ax1) // 2
        for yy in range(ay0 + 21, ay1 + 1):
            t = (yy - (ay0 + 21)) / max(1, ay1 - (ay0 + 21))
            half = 2 + int(t * 12)
            R(d, mid - half, yy, mid + half, yy, C(214, 188, 138))
            P(d, mid - half, yy, C(188, 160, 114))
            P(d, mid + half, yy, C(188, 160, 114))
            if yy % 4 == 0:
                P(d, mid - half + 3, yy, C(198, 170, 122))
                P(d, mid + half - 4, yy, C(198, 170, 122))
        # заборчик у калитки
        for fx in (ax0 + 1, ax1 - 3):
            R(d, fx, ay0 + 22, fx + 2, ay0 + 37, C(150, 108, 64))
            R(d, fx, ay0 + 22, fx, ay0 + 37, C(186, 142, 92))
            R(d, fx + 2, ay0 + 22, fx + 2, ay0 + 37, C(110, 74, 42))
        R(d, ax0, ay0 + 27, ax1, ay0 + 28, C(160, 118, 72))
        R(d, ax0, ay0 + 27, ax1, ay0 + 27, C(190, 146, 96))
        # тень от створки на проёме
        img = shade_rect(img, ax0, ay0, ax0 + 8, ay1, (30, 20, 14), 0.22)
        d = ImageDraw.Draw(img)
        _draw_open_leaf(d, x0, y0)
        d.line([(ax0, ay0), (ax1, ay0), (ax1, ay1), (ax0, ay1), (ax0, ay0)], fill=C(40, 26, 18))
    R(d, x0 - 2, 102, x0 + 45, 104, WOOD_1)
    R(d, x0 - 2, 102, x0 + 45, 102, WOOD_3)
    R(d, x0 - 2, 104, x0 + 45, 104, WOOD_0)
    return img


def make_room(open_door=False):
    img = new(W, H)
    d = ImageDraw.Draw(img)
    R(d, 0, 0, W - 1, H - 1, C(40, 24, 14))
    img = draw_side_walls(img)
    img = draw_floor(img)
    img.alpha_composite(make_ceiling())
    d = ImageDraw.Draw(img)
    draw_back_wall(img, d)

    # тени на задней стене
    for (x0, y0, x1, y1, a) in [
        (BACK_L, BACK_T, BACK_R, BACK_T + 2, 0.35), (BACK_L, BACK_T + 3, BACK_R, BACK_T + 3, 0.16),
        (BACK_L, BACK_T, BACK_L + 3, 103, 0.16), (BACK_R - 3, BACK_T, BACK_R, 103, 0.16),
    ]:
        img = shade_rect(img, x0, y0, x1, y1, (30, 16, 8), a)
    # тени на полу у стен
    for (x0, y0, x1, y1, a) in [
        (0, 104, W - 1, 106, 0.38), (0, 107, W - 1, 108, 0.18),
        (0, 104, 4, H - 1, 0.20), (W - 5, 104, W - 1, H - 1, 0.20),
    ]:
        img = shade_rect(img, x0, y0, x1, y1, (30, 16, 8), a)
    img = shade_poly(img, [(0, 116), (BACK_L, 104), (52, 104), (0, 134)], (30, 16, 8), 0.22)
    img = shade_poly(img, [(W - 1, 116), (BACK_R, 104), (W - 17, 104), (W - 1, 134)], (30, 16, 8), 0.22)

    d = ImageDraw.Draw(img)
    draw_baseboards(img, d)
    R(d, BACK_L, 104, BACK_R, 104, C(34, 18, 10))

    draw_window(img, d)
    img = draw_door(img, d, open_door=open_door)
    d = ImageDraw.Draw(img)
    img = shade_rect(img, WIN_X - 2, WIN_Y + 60, WIN_X + 73, WIN_Y + 63, (40, 24, 14), 0.24)

    # луч из окна: наклонный свет от стекла до пола + пятно на полу
    img = light_poly(img, [(67, 31), (128, 31), (148, 104), (78, 104)], (255, 230, 160), 0.12, 2)
    img = light_poly(img, [(78, 104), (148, 104), (217, 179), (91, 179)], (255, 236, 174), 0.20, 4)
    img = light_poly(img, [(86, 104), (140, 104), (196, 179), (112, 179)], (255, 244, 200), 0.12, 4)
    d = ImageDraw.Draw(img)
    for mx, my in [(90, 92), (102, 99), (114, 90), (126, 97), (136, 101), (108, 86)]:
        P(d, mx, my, C(255, 244, 204))
    for mx, my in [(126, 126), (148, 144), (116, 154), (164, 164)]:
        P(d, mx, my, C(255, 248, 220))
    R(d, WIN_X - 5, WIN_Y + 54, WIN_X + 76, WIN_Y + 54, WOOD_6)
    return img


if __name__ == "__main__":
    make_room().save("room_test.png")
