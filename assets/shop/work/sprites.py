# -*- coding: utf-8 -*-
import math
import random
from PIL import Image, ImageDraw
from common import *


# ---------------------------------------------------------------- прилавок с рыбой
def s_counter():
    img = new(116, 60)
    d = ImageDraw.Draw(img)
    # лоток: задний борт
    R(d, 12, 2, 100, 4, WOOD_2)
    R(d, 12, 2, 100, 2, WOOD_3)
    # лёд
    rnd = random.Random(11)
    for x in range(15, 99):
        top = 4 + ((x * 7) // 6) % 2
        R(d, x, top, x, 11, ICE_MID)
        P(d, x, top, ICE)
    for _ in range(85):
        x = rnd.randrange(16, 98)
        y = rnd.randrange(6, 11)
        P(d, x, y, rnd.choice([ICE, ICE_W, ICE_DK, ICE_DK]))
    # передний борт лотка
    R(d, 11, 11, 101, 14, WOOD_3)
    R(d, 11, 11, 101, 11, WOOD_4)
    R(d, 11, 14, 101, 14, WOOD_1)
    R(d, 11, 12, 11, 13, WOOD_5)
    R(d, 101, 12, 101, 13, WOOD_2)
    # рыба на льду
    put(img, FISH_MAP, FISH_SILVER, 15, 4)
    put(img, FISH_MAP, FISH_SALMON, 36, 5)
    put(img, HERRING_MAP, FISH_SILVER, 60, 6)
    put(img, FISH_MAP, FISH_SILVER, 72, 5, flip=True)
    # столешница
    R(d, 2, 15, 113, 22, WOOD_3)
    R(d, 2, 15, 113, 16, WOOD_5)
    R(d, 2, 17, 113, 17, WOOD_4)
    R(d, 2, 22, 113, 22, WOOD_1)
    R(d, 2, 15, 2, 21, WOOD_6)
    R(d, 112, 15, 113, 22, WOOD_2)
    for gx in (12, 30, 58, 84, 104):
        P(d, gx, 15, WOOD_6)
        P(d, gx + 1, 15, WOOD_6)
    for gx in (16, 44, 70, 96):
        P(d, gx, 19, WOOD_2)
        P(d, gx + 1, 19, WOOD_2)
        P(d, gx + 2, 20, WOOD_4)
        P(d, gx + 3, 20, WOOD_4)
    # корпус
    R(d, 6, 23, 109, 56, WOOD_3)
    R(d, 6, 23, 109, 25, WOOD_1)

    def panel(x0, x1):
        y0, y1 = 26, 50
        R(d, x0, y0, x1, y1, WOOD_3)
        for gx in range(x0 + 9, x1 - 1, 10):
            for yy in range(y0, y1 + 1):
                P(d, gx, yy, WOOD_2)
                P(d, gx + 1, yy, WOOD_4)
        R(d, x0, y0, x1, y0, WOOD_2)
        R(d, x0, y0, x0, y1, WOOD_2)
        R(d, x0, y1, x1, y1, WOOD_4)
        R(d, x1, y0, x1, y1, WOOD_4)
        R(d, x0 + 1, y0 + 1, x1 - 1, y0 + 2, WOOD_2)
        for _ in range(5):
            gx = x0 + 4 + (_ * 17) % (x1 - x0 - 10)
            gy = y0 + 6 + (_ * 7) % 16
            P(d, gx, gy, WOOD_2)
            P(d, gx + 1, gy, WOOD_2)
            P(d, gx + 2, gy, WOOD_4)

    panel(12, 53)
    panel(60, 102)
    # стойки
    for (px, pw) in [(6, 6), (54, 6), (103, 7)]:
        R(d, px, 26, px + pw - 1, 50, WOOD_2)
        R(d, px, 26, px, 50, WOOD_3)
        R(d, px + pw - 1, 26, px + pw - 1, 50, WOOD_1)
        P(d, px + 2, 28, WOOD_0)
        P(d, px + 2, 47, WOOD_0)
        P(d, px + 3, 28, WOOD_4)
        P(d, px + 3, 47, WOOD_4)
    # цоколь
    R(d, 6, 51, 109, 56, WOOD_1)
    R(d, 6, 51, 109, 51, WOOD_0)
    R(d, 7, 52, 108, 52, WOOD_2)
    R(d, 6, 56, 109, 56, WOOD_0)
    R(d, 6, 51, 6, 56, WOOD_2)
    R(d, 109, 51, 109, 56, WOOD_0)
    # ценник
    R(d, 61, 31, 73, 42, PAPER)
    R(d, 61, 31, 73, 31, C(250, 240, 214))
    R(d, 73, 31, 73, 42, PAPER_DK)
    R(d, 61, 42, 73, 42, PAPER_DK)
    P(d, 67, 32, WOOD_1)
    P(d, 67, 33, WOOD_1)
    for x in range(64, 71):
        P(d, x, 35, INK)
    for x in range(64, 69):
        P(d, x, 37, INK)
    for x in range(64, 71):
        P(d, x, 40, RED_INK)
    return add_outline(img)


# ---------------------------------------------------------------- настенная полка
def s_wall_shelf():
    img = new(100, 52)
    d = ImageDraw.Draw(img)
    # кронштейны
    for bx in (8, 84):
        R(d, bx, 30, bx + 2, 40, WOOD_2)
        R(d, bx, 30, bx, 40, WOOD_3)
        for k in range(9):
            P(d, bx + 2 + k, 40 - k, WOOD_2)
            P(d, bx + 3 + k, 40 - k, WOOD_3)
    # полка
    R(d, 2, 24, 97, 29, WOOD_3)
    R(d, 2, 24, 97, 24, WOOD_5)
    R(d, 2, 25, 97, 26, WOOD_4)
    R(d, 2, 29, 97, 29, WOOD_1)
    R(d, 2, 24, 2, 29, WOOD_5)
    R(d, 97, 24, 97, 29, WOOD_2)
    for gx in (18, 44, 70, 90):
        P(d, gx, 27, WOOD_2)
        P(d, gx + 1, 27, WOOD_2)
        P(d, gx + 3, 28, WOOD_4)
    # бочонок
    bx0, bx1 = 6, 27
    for yy in range(9, 25):
        ins = 0 if 12 <= yy <= 21 else (1 if yy in (10, 11, 22, 23) else 2)
        R(d, bx0 + ins, yy, bx1 - ins, yy, WOOD_3)
        P(d, bx0 + ins, yy, WOOD_4)
        P(d, bx0 + ins + 1, yy, WOOD_4)
        P(d, bx1 - ins, yy, WOOD_1)
        P(d, bx1 - ins - 1, yy, WOOD_2)
        for sx in (11, 16, 21):
            if bx0 + ins < sx < bx1 - ins:
                P(d, sx, yy, WOOD_2)
    for hy in (12, 20):
        R(d, bx0, hy, bx1, hy, MT_HL)
        R(d, bx0, hy + 1, bx1, hy + 1, MT)
        R(d, bx0, hy + 2, bx1, hy + 2, MT_DK)
    R(d, 8, 8, 25, 10, WOOD_2)
    R(d, 8, 8, 25, 8, WOOD_4)
    P(d, 8, 8, WOOD_5)
    R(d, 10, 9, 23, 10, C(44, 27, 16))
    R(d, 9, 11, 24, 11, WOOD_1)
    # банка 1
    R(d, 33, 13, 42, 15, C(180, 74, 60))
    R(d, 33, 13, 42, 13, C(212, 106, 86))
    P(d, 33, 15, C(140, 54, 44))
    P(d, 42, 15, C(140, 54, 44))
    R(d, 33, 16, 42, 24, JAR)
    R(d, 41, 16, 42, 24, JAR_DK)
    for yy in range(17, 23):
        P(d, 35, yy, JAR_HL)
    R(d, 35, 21, 40, 23, C(226, 208, 150))
    P(d, 36, 22, C(196, 170, 104))
    P(d, 39, 21, C(196, 170, 104))
    R(d, 36, 18, 40, 20, PAPER)
    P(d, 37, 19, INK)
    P(d, 38, 19, INK)
    P(d, 39, 19, INK)
    # банка 2
    R(d, 46, 17, 53, 18, WOOD_2)
    R(d, 46, 17, 53, 17, WOOD_3)
    R(d, 46, 19, 53, 24, JAR)
    R(d, 53, 19, 53, 24, JAR_DK)
    for yy in range(20, 23):
        P(d, 47, yy, JAR_HL)
    R(d, 48, 22, 52, 23, C(236, 96, 78))
    # мешок
    R(d, 64, 8, 72, 9, BURLAP)
    R(d, 62, 10, 74, 12, BURLAP)
    R(d, 60, 13, 76, 24, BURLAP)
    R(d, 64, 8, 72, 8, BURLAP_HL)
    P(d, 65, 9, C(96, 70, 44))
    P(d, 66, 9, C(96, 70, 44))
    P(d, 67, 9, C(96, 70, 44))
    P(d, 68, 9, C(96, 70, 44))
    P(d, 69, 9, C(96, 70, 44))
    P(d, 70, 9, C(96, 70, 44))
    P(d, 71, 9, C(96, 70, 44))
    R(d, 60, 13, 76, 13, BURLAP_HL)
    R(d, 61, 10, 63, 12, BURLAP_HL)
    R(d, 74, 13, 76, 24, BURLAP_SH)
    R(d, 60, 24, 76, 24, BURLAP_SH)
    for sx in (62, 66, 70):
        P(d, sx, 13, C(122, 92, 54))
        P(d, sx, 14, C(122, 92, 54))
    for yy in (16, 20):
        for xx in range(64, 73):
            P(d, xx, yy, BURLAP_SH)
    # бутылка
    R(d, 84, 10, 86, 11, WOOD_2)
    R(d, 84, 10, 86, 10, WOOD_3)
    R(d, 84, 12, 86, 15, GREEN_GL)
    R(d, 82, 16, 88, 24, GREEN_GL)
    R(d, 82, 16, 88, 16, GREEN_HL)
    R(d, 88, 17, 88, 24, C(48, 82, 60))
    for yy in range(17, 23):
        P(d, 83, yy, GREEN_HL)
    # подвешенная вяленая рыба
    for fx in (24, 40, 56, 72):
        cx = fx + 3
        for yy in range(30, 34):
            P(d, cx, yy, C(150, 126, 86))
        put(img, FISH_MAP, FISH_DRIED, fx, 32, rot=90)
    return add_outline(img)


# ---------------------------------------------------------------- шкаф
def s_cabinet():
    img = new(54, 80)
    d = ImageDraw.Draw(img)
    # карниз
    R(d, 1, 2, 51, 7, WOOD_2)
    R(d, 1, 2, 51, 2, WOOD_5)
    R(d, 1, 3, 51, 4, WOOD_4)
    R(d, 1, 5, 51, 5, WOOD_3)
    R(d, 1, 6, 51, 7, WOOD_1)
    R(d, 51, 2, 51, 7, WOOD_1)
    P(d, 1, 2, WOOD_6)
    # корпус
    R(d, 4, 8, 48, 74, WOOD_2)
    R(d, 4, 8, 4, 73, WOOD_3)
    R(d, 45, 8, 45, 73, WOOD_3)
    R(d, 46, 8, 46, 73, WOOD_2)
    R(d, 47, 8, 48, 74, WOOD_1)
    R(d, 4, 8, 48, 9, WOOD_1)
    R(d, 4, 10, 48, 10, WOOD_1)
    # дверцы
    for (x0, x1) in ((8, 24), (28, 44)):
        R(d, x0, 12, x1, 66, WOOD_3)
        R(d, x0, 12, x1, 13, WOOD_4)
        R(d, x0, 12, x0 + 1, 65, WOOD_4)
        R(d, x1 - 1, 12, x1, 65, WOOD_2)
        R(d, x0, 65, x1, 65, WOOD_2)
        R(d, x0, 66, x1, 66, WOOD_1)
        px0, px1, py0, py1 = x0 + 3, x1 - 3, 15, 63
        R(d, px0, py0, px1, py1, WOOD_3)
        for gx in range(px0 + 4, px1, 5):
            for yy in range(py0, py1 + 1):
                P(d, gx, yy, WOOD_2)
                P(d, gx + 1, yy, WOOD_4)
        R(d, px0, py0, px1, py0, WOOD_2)
        R(d, px0, py0, px0, py1, WOOD_2)
        R(d, px0 + 1, py0 + 1, px1 - 1, py0 + 2, WOOD_2)
        R(d, px0, py1, px1, py1, WOOD_4)
        R(d, px1, py0, px1, py1, WOOD_4)
        for gy in (24, 36, 48):
            P(d, x0 + 5, gy, WOOD_2)
            P(d, x0 + 6, gy, WOOD_2)
            P(d, x0 + 7, gy, WOOD_2)
            P(d, x0 + 5, gy + 1, WOOD_4)
    # ручки
    for hx in (21, 29):
        R(d, hx, 35, hx + 2, 40, BR_DK)
        R(d, hx + 1, 36, hx + 1, 39, BR)
        P(d, hx + 1, 36, BR_HL)
        P(d, hx + 1, 37, BR_HL)
    # цоколь
    R(d, 3, 68, 49, 74, WOOD_1)
    R(d, 3, 68, 49, 68, WOOD_0)
    R(d, 3, 69, 49, 70, WOOD_2)
    R(d, 3, 74, 7, 76, WOOD_1)
    R(d, 45, 74, 49, 76, WOOD_1)
    P(d, 4, 74, WOOD_3)
    P(d, 46, 74, WOOD_3)
    return add_outline(img)


# ---------------------------------------------------------------- сушилка с вяленой рыбой
def s_fish_rack():
    img = new(64, 70)
    d = ImageDraw.Draw(img)
    # ножки-опоры
    for px in (8, 52):
        R(d, px, 6, px + 4, 63, WOOD_3)
        R(d, px, 6, px, 63, WOOD_4)
        R(d, px + 4, 6, px + 4, 63, WOOD_2)
    R(d, 3, 62, 18, 66, WOOD_2)
    R(d, 3, 62, 18, 62, WOOD_3)
    R(d, 3, 66, 18, 66, WOOD_1)
    R(d, 46, 62, 61, 66, WOOD_2)
    R(d, 46, 62, 61, 62, WOOD_3)
    R(d, 46, 66, 61, 66, WOOD_1)
    # верхняя перекладина
    R(d, 2, 3, 61, 8, WOOD_3)
    R(d, 2, 3, 61, 3, WOOD_4)
    R(d, 2, 4, 61, 4, WOOD_5)
    R(d, 2, 8, 61, 8, WOOD_1)
    R(d, 2, 3, 2, 8, WOOD_4)
    R(d, 61, 3, 61, 8, WOOD_2)
    R(d, 3, 1, 6, 2, WOOD_4)
    R(d, 3, 1, 6, 1, WOOD_5)
    R(d, 57, 1, 60, 2, WOOD_4)
    R(d, 57, 1, 60, 1, WOOD_5)
    # нижняя полка
    R(d, 8, 56, 56, 61, WOOD_3)
    R(d, 8, 56, 56, 56, WOOD_4)
    R(d, 8, 57, 56, 57, WOOD_5)
    R(d, 8, 58, 56, 59, WOOD_3)
    R(d, 8, 60, 56, 60, WOOD_2)
    R(d, 8, 61, 56, 61, WOOD_1)
    R(d, 8, 56, 8, 61, WOOD_4)
    # верхний ряд: вяленая рыба на верёвочках
    for fx in (14, 23, 32, 41):
        cx = fx + 3
        for yy in range(9, 12):
            P(d, cx, yy, C(150, 126, 86))
        put(img, FISH_MAP, FISH_DRIED, fx, 11, rot=90)
    # нижний ряд: рыба лежит на полке
    put(img, FISH_MAP, FISH_DRIED, 13, 49)
    put(img, FISH_MAP, FISH_DRIED, 34, 49, flip=True)
    return add_outline(img)


# ---------------------------------------------------------------- бочка (общая часть)
def _barrel_body(d, y_top=10, y_bot=37, cx=16.5, cy=24.0, half=14.0):
    def ins_of(yy):
        v = int(round(3 * ((yy - cy) / half) ** 2))
        return max(0, min(3, v))

    for yy in range(y_top, y_bot + 1):
        ins = ins_of(yy)
        x0, x1 = 2 + ins, 31 - ins
        R(d, x0, yy, x1, yy, WOOD_3)
        P(d, x0, yy, WOOD_4)
        P(d, x0 + 1, yy, WOOD_4)
        P(d, x1, yy, WOOD_1)
        P(d, x1 - 1, yy, WOOD_2)
        P(d, x1 - 2, yy, WOOD_2)
        for sx in (8, 13, 19, 25):
            if x0 + 2 < sx < x1 - 2:
                P(d, sx, yy, WOOD_2)
    for hy in (14, 31):
        ins = ins_of(hy)
        x0, x1 = 1 + ins, 32 - ins
        R(d, x0, hy, x1, hy, MT_HL)
        R(d, x0, hy + 1, x1, hy + 1, MT)
        R(d, x0, hy + 2, x1, hy + 2, MT_DK)
        P(d, x0, hy + 1, MT_HL)
        P(d, x1, hy + 1, MT_DK)


def _barrel_top(d):
    R(d, 5, 8, 28, 10, WOOD_3)
    R(d, 5, 8, 28, 8, WOOD_4)
    P(d, 6, 8, WOOD_5)
    P(d, 7, 8, WOOD_5)
    R(d, 28, 8, 28, 10, WOOD_2)
    R(d, 8, 9, 25, 10, C(44, 27, 16))
    R(d, 5, 11, 28, 11, WOOD_1)
    R(d, 6, 11, 27, 11, WOOD_2)


def tail_up(d, cx, top, pal):
    B, S, L, T = pal["B"], pal["S"], pal["L"], pal["T"]
    for dx in (-2, 2):
        P(d, cx + dx, top, T)
    for dx in (-2, -1, 0, 1, 2):
        P(d, cx + dx, top + 1, T if abs(dx) == 2 else S)
    P(d, cx - 1, top + 2, B)
    P(d, cx, top + 2, S)
    P(d, cx + 1, top + 2, B)
    for k in range(3, 8):
        P(d, cx - 1, top + k, S)
        P(d, cx, top + k, L if k in (4, 6) else S)
        P(d, cx + 1, top + k, B if k in (3, 7) else S)


def s_barrel_fish():
    img = new(34, 42)
    d = ImageDraw.Draw(img)
    _barrel_body(d)
    _barrel_top(d)
    tail_up(d, 11, 2, FISH_SILVER)
    tail_up(d, 17, 1, FISH_SALMON)
    tail_up(d, 23, 3, FISH_SILVER)
    return add_outline(img)


def s_barrel_empty():
    img = new(34, 42)
    d = ImageDraw.Draw(img)
    _barrel_body(d)
    _barrel_top(d)
    # тёмная вода в бочке
    R(d, 10, 10, 23, 10, C(52, 74, 84))
    P(d, 13, 10, C(96, 130, 142))
    P(d, 14, 10, C(96, 130, 142))
    return add_outline(img)


# ---------------------------------------------------------------- ящик с рыбой
def s_crate_fish():
    img = new(46, 38)
    d = ImageDraw.Draw(img)
    put(img, HERRING_MAP, FISH_SILVER, 6, 1)
    put(img, FISH_MAP, FISH_SALMON, 14, 3)
    put(img, FISH_MAP, FISH_SILVER, 24, 1, flip=True)
    put(img, HERRING_MAP, FISH_SILVER, 33, 5, flip=True)
    # просветы между досками
    R(d, 7, 10, 38, 33, WOOD_0)
    # боковые стойки
    for px in (2, 39):
        R(d, px, 10, px + 4, 33, WOOD_2)
        R(d, px, 10, px, 33, WOOD_3)
        R(d, px + 4, 10, px + 4, 33, WOOD_1)
        R(d, px, 10, px + 4, 10, WOOD_3)
        for ny in (12, 19, 26, 31):
            P(d, px + 2, ny, WOOD_0)
            P(d, px + 3, ny, WOOD_4)
    # перекладины
    for sy in (10, 17, 24):
        R(d, 7, sy, 38, sy + 5, WOOD_3)
        R(d, 7, sy, 38, sy, WOOD_4)
        R(d, 7, sy + 5, 38, sy + 5, WOOD_2)
        P(d, 7, sy, WOOD_5)
        P(d, 7, sy + 1, WOOD_5)
        for gx in (11, 22, 31):
            P(d, gx, sy + 2, WOOD_2)
            P(d, gx + 1, sy + 2, WOOD_2)
            P(d, gx + 2, sy + 2, WOOD_2)
            P(d, gx + 4, sy + 3, WOOD_4)
            P(d, gx + 5, sy + 3, WOOD_4)
    # дно
    R(d, 7, 30, 38, 33, WOOD_2)
    R(d, 7, 30, 38, 30, WOOD_1)
    R(d, 7, 33, 38, 33, WOOD_0)
    return add_outline(img)


# ---------------------------------------------------------------- стол
def s_table():
    img = new(66, 46)
    d = ImageDraw.Draw(img)
    # столешница
    R(d, 1, 12, 64, 19, WOOD_3)
    R(d, 1, 12, 64, 13, WOOD_5)
    R(d, 1, 14, 64, 14, WOOD_4)
    R(d, 1, 19, 64, 19, WOOD_1)
    R(d, 1, 12, 1, 18, WOOD_6)
    R(d, 64, 12, 64, 19, WOOD_2)
    R(d, 62, 12, 63, 12, WOOD_4)
    for gx in (10, 26, 46):
        P(d, gx, 16, WOOD_2)
        P(d, gx + 1, 16, WOOD_2)
        P(d, gx + 3, 17, WOOD_4)
        P(d, gx + 4, 17, WOOD_4)
    # фартук
    R(d, 7, 20, 58, 25, WOOD_3)
    R(d, 7, 20, 58, 20, WOOD_1)
    R(d, 7, 21, 58, 21, WOOD_4)
    R(d, 7, 25, 58, 25, WOOD_1)
    R(d, 7, 20, 7, 25, WOOD_4)
    R(d, 58, 20, 58, 25, WOOD_2)
    # ящичек
    R(d, 24, 21, 41, 24, WOOD_4)
    R(d, 24, 21, 41, 21, WOOD_2)
    R(d, 24, 22, 41, 22, WOOD_5)
    R(d, 24, 24, 41, 24, WOOD_2)
    R(d, 24, 21, 24, 24, WOOD_2)
    R(d, 41, 21, 41, 24, WOOD_2)
    R(d, 31, 23, 34, 23, WOOD_2)
    R(d, 32, 22, 33, 22, BR)
    P(d, 32, 22, BR_HL)
    # ножки
    for lx in (6, 54):
        R(d, lx, 26, lx + 5, 42, WOOD_3)
        R(d, lx, 26, lx, 42, WOOD_4)
        R(d, lx + 5, 26, lx + 5, 42, WOOD_2)
        R(d, lx, 42, lx + 5, 43, WOOD_1)
        P(d, lx + 1, 42, WOOD_3)
    # миска с рыбой
    small = {"S": C(126, 162, 178), "L": C(216, 230, 236), "B": C(62, 92, 108), "T": C(86, 122, 138)}
    for cx, tp in ((12, 2), (17, 1), (21, 3)):
        P(d, cx - 1, tp, small["T"])
        P(d, cx + 1, tp, small["T"])
        R(d, cx - 1, tp + 1, cx + 1, tp + 2, small["S"])
        P(d, cx, tp + 1, small["L"])
        P(d, cx, tp + 2, small["B"])
    R(d, 8, 5, 24, 7, WOOD_4)
    R(d, 8, 5, 24, 5, WOOD_5)
    R(d, 8, 7, 24, 7, WOOD_1)
    R(d, 10, 6, 22, 6, WOOD_1)
    for xx, cc in ((12, C(216, 230, 236)), (13, C(126, 162, 178)), (17, C(216, 230, 236)), (20, C(126, 162, 178))):
        P(d, xx, 6, cc)
    for k, ins in enumerate((1, 2, 3, 4, 5)):
        yy = 8 + k
        x0, x1 = 8 + ins, 24 - ins
        R(d, x0, yy, x1, yy, WOOD_3)
        P(d, x0, yy, WOOD_4)
        P(d, x0 + 1, yy, WOOD_4)
        P(d, x1, yy, WOOD_2)
        P(d, x1 - 1, yy, WOOD_2)
        if k == 4:
            R(d, x0, yy, x1, yy, WOOD_2)
    # разделочная доска
    R(d, 31, 10, 57, 13, WOOD_5)
    R(d, 31, 10, 57, 10, WOOD_6)
    R(d, 31, 13, 57, 13, WOOD_4)
    R(d, 31, 10, 31, 13, WOOD_6)
    R(d, 57, 10, 57, 13, WOOD_4)
    R(d, 58, 11, 60, 12, WOOD_5)
    P(d, 59, 11, WOOD_3)
    for gx in (34, 49, 53):
        P(d, gx, 12, WOOD_4)
    # филе на доске
    R(d, 35, 7, 45, 7, C(206, 112, 74))
    R(d, 35, 8, 45, 8, C(244, 182, 130))
    R(d, 35, 9, 45, 9, C(150, 74, 52))
    for xx in (38, 41, 44):
        P(d, xx, 8, C(206, 112, 74))
    P(d, 36, 8, C(255, 230, 210))
    P(d, 35, 7, C(230, 140, 96))
    # нож
    R(d, 47, 6, 54, 8, C(196, 204, 214))
    R(d, 47, 6, 54, 6, C(240, 244, 248))
    R(d, 47, 8, 54, 8, C(128, 136, 150))
    P(d, 46, 8, C(196, 204, 214))
    R(d, 55, 6, 60, 8, WOOD_1)
    R(d, 55, 6, 60, 6, WOOD_3)
    P(d, 56, 7, WOOD_0)
    P(d, 59, 7, WOOD_0)
    return add_outline(img)


# ---------------------------------------------------------------- табурет
def s_stool():
    img = new(24, 28)
    d = ImageDraw.Draw(img)
    R(d, 2, 5, 21, 10, WOOD_3)
    R(d, 2, 5, 21, 6, WOOD_5)
    R(d, 2, 7, 21, 8, WOOD_4)
    R(d, 2, 10, 21, 10, WOOD_1)
    R(d, 2, 5, 2, 9, WOOD_6)
    R(d, 21, 5, 21, 10, WOOD_2)
    P(d, 10, 8, WOOD_2)
    P(d, 11, 8, WOOD_2)
    for lx in (5, 15):
        R(d, lx, 11, lx + 3, 25, WOOD_3)
        R(d, lx, 11, lx, 25, WOOD_4)
        R(d, lx + 3, 11, lx + 3, 25, WOOD_2)
        R(d, lx, 24, lx + 3, 25, WOOD_1)
    R(d, 9, 17, 14, 19, WOOD_2)
    R(d, 9, 17, 14, 17, WOOD_4)
    R(d, 9, 19, 14, 19, WOOD_1)
    return add_outline(img)


# ---------------------------------------------------------------- корзинка с рыбой
def s_basket_fish():
    img = new(32, 28)
    d = ImageDraw.Draw(img)
    # ручка
    for deg in range(0, 181, 3):
        rx = 16 + 9.5 * math.cos(math.radians(deg))
        ry = 12 - 9.5 * math.sin(math.radians(deg))
        P(d, int(round(rx)), int(round(ry)), WOOD_2)
        P(d, int(round(rx)), int(round(ry)) - 1, WOOD_3)
    # рыба
    put(img, HERRING_MAP, FISH_SILVER, 6, 6)
    put(img, HERRING_MAP, FISH_SILVER, 16, 5, flip=True)
    tail_up(d, 14, 1, FISH_SILVER)
    # плетёное тело
    for yy in range(14, 26):
        ins = 0 if yy <= 23 else (1 if yy == 24 else 2)
        for xx in range(3 + ins, 29 - ins):
            band = (yy - 14) // 2
            seg = ((xx + band * 3) // 3) % 2
            if (yy - 14) % 2 == 0:
                c = C(226, 196, 138) if seg else C(178, 140, 88)
            else:
                c = C(198, 160, 102) if seg else C(152, 114, 64)
            P(d, xx, yy, c)
        P(d, 3 + ins, yy, C(232, 204, 148))
        P(d, 28 - ins, yy, C(136, 98, 54))
        P(d, 27 - ins, yy, C(160, 122, 70))
    # ободок
    R(d, 2, 10, 29, 13, C(214, 176, 116))
    R(d, 2, 10, 29, 10, C(238, 208, 152))
    R(d, 2, 13, 29, 13, C(150, 112, 62))
    R(d, 2, 10, 2, 13, C(238, 208, 152))
    R(d, 29, 10, 29, 13, C(160, 122, 70))
    for xx in range(4, 29, 4):
        P(d, xx, 12, C(170, 132, 80))
        P(d, xx + 1, 12, C(170, 132, 80))
    return add_outline(img)


# ---------------------------------------------------------------- весы
def s_scales():
    img = new(28, 32)
    d = ImageDraw.Draw(img)
    # основание
    R(d, 6, 22, 21, 27, WOOD_3)
    R(d, 6, 22, 21, 22, WOOD_4)
    R(d, 6, 27, 21, 27, WOOD_1)
    R(d, 6, 22, 6, 27, WOOD_4)
    R(d, 21, 22, 21, 27, WOOD_2)
    R(d, 10, 23, 17, 25, WOOD_2)
    R(d, 11, 24, 16, 24, BR)
    P(d, 11, 24, BR_HL)
    P(d, 12, 24, BR_HL)
    # стойка
    R(d, 13, 9, 14, 22, BR)
    R(d, 13, 9, 13, 22, BR_HL)
    R(d, 14, 9, 14, 22, BR_DK)
    R(d, 11, 20, 16, 22, BR_DK)
    R(d, 11, 20, 16, 20, BR)
    P(d, 12, 20, BR_HL)
    # коромысло
    R(d, 5, 7, 22, 9, BR)
    R(d, 5, 7, 22, 7, BR_HL)
    R(d, 5, 9, 22, 9, BR_DK)
    P(d, 5, 10, BR)
    P(d, 6, 10, BR)
    P(d, 22, 10, BR)
    P(d, 21, 10, BR)
    P(d, 5, 11, BR_DK)
    P(d, 22, 11, BR_DK)
    # верхушка
    R(d, 13, 4, 14, 6, BR)
    P(d, 13, 4, BR_HL)
    P(d, 12, 5, BR_DK)
    P(d, 15, 5, BR_DK)
    # цепочки
    P(d, 7, 10, MT_HL)
    P(d, 7, 11, MT_HL)
    P(d, 20, 10, MT_HL)
    P(d, 20, 11, MT_HL)
    # чаши
    for cx in (7, 20):
        for k, (hw, c) in enumerate([(4, C(232, 236, 242)), (3, C(190, 196, 208)), (2, C(148, 154, 166)), (1, C(110, 116, 128))]):
            yy = 12 + k
            R(d, cx - hw, yy, cx + hw, yy, c)
    # грузики на левой чаше
    R(d, 5, 9, 8, 11, BR)
    R(d, 5, 9, 8, 9, BR_HL)
    P(d, 5, 11, BR_DK)
    P(d, 8, 11, BR_DK)
    P(d, 7, 10, BR_DK)
    # рыбка на правой чаше
    put(img, HERRING_MAP, FISH_SILVER, 15, 7)
    return add_outline(img)


# ---------------------------------------------------------------- подвесной фонарь
def s_lantern():
    img = new(24, 38)
    d = ImageDraw.Draw(img)
    s_lantern_body(d)
    over = ImageDraw.Draw(img)
    R(over, 10, 0, 13, 2, MT)
    P(over, 11, 0, MT_HL)
    for yy in range(3, 14):
        P(over, 11, yy, MT if yy % 3 else MT_HL)
        P(over, 12, yy, MT_HL if yy % 3 else MT_DK)
    return add_outline(img)


def s_table_lantern():
    img = new(24, 26)
    d = ImageDraw.Draw(img)
    s_lantern_body(d, dy=-12)
    over = ImageDraw.Draw(img)
    R(over, 8, 2, 15, 3, C(206, 152, 72))
    R(over, 9, 2, 14, 2, C(240, 190, 100))
    R(over, 8, 3, 15, 3, C(180, 126, 58))
    R(over, 10, 1, 13, 1, C(196, 140, 64))
    P(over, 11, 0, C(226, 174, 88))
    P(over, 12, 0, C(226, 174, 88))
    P(over, 10, 1, C(236, 186, 100))
    return add_outline(img)


def s_lantern_body(d, dy=0):
    def R2(x0, y0, x1, y1, c):
        R(d, x0, y0 + dy, x1, y1 + dy, c)

    def P2(x, y, c):
        P(d, x, y + dy, c)
    R(d, 10, 0, 13, 2, MT)
    P(d, 11, 0, MT_HL)
    for yy in range(3, 14):
        P(d, 11, yy, MT if yy % 3 else MT_HL)
        P(d, 12, yy, MT_HL if yy % 3 else MT_DK)
    # колпак
    R2(10, 13, 13, 13, WOOD_2)
    R2(8, 14, 15, 14, WOOD_2)
    R2(6, 15, 17, 15, WOOD_2)
    R2(5, 16, 18, 16, WOOD_3)
    P2(10, 13, WOOD_4)
    P2(8, 14, WOOD_4)
    P2(6, 15, WOOD_4)
    P2(5, 16, WOOD_5)
    P2(13, 13, WOOD_1)
    P2(15, 14, WOOD_1)
    P2(17, 15, WOOD_1)
    P2(18, 16, WOOD_2)
    R2(4, 17, 19, 17, WOOD_1)
    # стекло
    for yy in range(18, 30):
        if yy <= 19:
            base = C(236, 170, 72)
        elif yy <= 25:
            base = C(250, 196, 88)
        else:
            base = C(226, 148, 60)
        R2(8, yy, 15, yy, base)
        P2(8, yy, C(214, 146, 62))
        P2(15, yy, C(214, 146, 62))
    R2(9, 20, 14, 25, C(255, 220, 120))
    R2(11, 21, 12, 26, C(255, 244, 190))
    R2(11, 23, 12, 25, C(255, 255, 246))
    P2(12, 20, C(255, 230, 150))
    # стойки фонаря
    R2(6, 18, 7, 29, WOOD_1)
    R2(6, 18, 6, 29, WOOD_2)
    R2(16, 18, 17, 29, WOOD_1)
    R2(17, 18, 17, 29, WOOD_0)
    # нижняя крышка
    R2(4, 30, 19, 33, WOOD_2)
    R2(4, 30, 19, 30, WOOD_3)
    P2(5, 30, WOOD_5)
    R2(4, 32, 19, 33, WOOD_1)
    R2(19, 30, 19, 33, WOOD_1)
    R2(11, 34, 12, 35, WOOD_1)
    P2(11, 34, WOOD_3)


# ---------------------------------------------------------------- настенная рейка с вяленой рыбой
def s_drying_rail():
    img = new(66, 34)
    d = ImageDraw.Draw(img)
    # рейка
    R(d, 2, 2, 61, 7, WOOD_3)
    R(d, 2, 2, 61, 2, WOOD_5)
    R(d, 2, 3, 61, 3, WOOD_4)
    R(d, 2, 7, 61, 7, WOOD_1)
    R(d, 2, 2, 2, 7, WOOD_5)
    R(d, 61, 2, 61, 7, WOOD_2)
    for gx in (14, 32, 50):
        P(d, gx, 5, WOOD_2)
        P(d, gx + 1, 5, WOOD_2)
        P(d, gx + 3, 6, WOOD_4)
    # торцевые выступы-крючки
    R(d, 3, 0, 6, 2, WOOD_4)
    R(d, 3, 0, 6, 0, WOOD_5)
    R(d, 57, 0, 60, 2, WOOD_4)
    R(d, 57, 0, 60, 0, WOOD_5)
    # гвоздики
    for nx in (8, 56):
        P(d, nx, 4, MT_HL)
        P(d, nx, 5, MT_DK)
    # подвешенная вяленая рыба
    for fx, top in ((8, 8), (19, 10), (30, 8), (41, 10), (50, 8)):
        cx = fx + 3
        for yy in range(8, top + 1):
            P(d, cx, yy, C(150, 126, 86))
        put(img, FISH_MAP, FISH_DRIED, fx, top, rot=90)
    return add_outline(img)


# ---------------------------------------------------------------- вывеска с рыбой
def s_sign_fish():
    img = new(44, 30)
    d = ImageDraw.Draw(img)
    # доска из трёх плашек
    for (y0, y1) in ((6, 12), (13, 19), (20, 25)):
        R(d, 4, y0, 39, y1, WOOD_3)
        R(d, 4, y0, 39, y0, WOOD_4)
        R(d, 4, y1, 39, y1, WOOD_1)
        for gx in (16, 29):
            P(d, gx, y0, WOOD_1)
            P(d, gx, y0 + 1, WOOD_1)
            P(d, gx + 1, y0, WOOD_4)
            P(d, gx + 1, y0 + 1, WOOD_4)
        for _ in range(4):
            gx = 7 + (_ * 11) % 30
            gy = y0 + 2 + (_ * 3) % max(1, (y1 - y0 - 3))
            P(d, gx, gy, WOOD_2)
            P(d, gx + 1, gy, WOOD_2)
            P(d, gx + 3, gy, WOOD_4)
    R(d, 4, 6, 4, 25, WOOD_5)
    R(d, 39, 6, 39, 25, WOOD_2)
    # гвозди
    for nx in (9, 33):
        R(d, nx, 3, nx + 1, 4, MT)
        P(d, nx, 3, MT_HL)
        P(d, nx + 1, 4, MT_DK)
    # нарисованная рыба
    put(img, FISH_MAP, FISH_PAINT, 11, 9)
    P(d, 15, 11, WOOD_3)
    P(d, 21, 14, WOOD_3)
    # волны
    for x0, ln in ((8, 5), (17, 5), (27, 6)):
        for k in range(ln):
            P(d, x0 + k, 20, C(150, 196, 206))
    for x0, ln in ((10, 4), (20, 6), (30, 5)):
        for k in range(ln):
            P(d, x0 + k, 22, C(108, 158, 176))
    return add_outline(img)


# ---------------------------------------------------------------- половик
def s_rug():
    img = new(58, 28)
    d = ImageDraw.Draw(img)
    for yy in range(2, 26):
        if yy % 2 == 0:
            P(d, 0, yy, C(224, 208, 168))
            P(d, 1, yy, C(196, 178, 136))
            P(d, 56, yy, C(224, 208, 168))
            P(d, 57, yy, C(196, 178, 136))
        else:
            P(d, 1, yy, C(176, 158, 118))
            P(d, 56, yy, C(176, 158, 118))
    R(d, 3, 2, 54, 25, C(140, 66, 54))
    R(d, 3, 2, 54, 2, C(170, 88, 68))
    R(d, 3, 25, 54, 25, C(112, 50, 42))
    R(d, 3, 2, 3, 25, C(156, 76, 60))
    R(d, 54, 2, 54, 25, C(112, 50, 42))
    R(d, 5, 4, 52, 4, C(216, 198, 156))
    R(d, 5, 23, 52, 23, C(216, 198, 156))
    R(d, 5, 4, 5, 23, C(216, 198, 156))
    R(d, 52, 4, 52, 23, C(216, 198, 156))
    R(d, 6, 5, 51, 22, C(156, 72, 60))
    R(d, 6, 22, 51, 22, C(138, 62, 52))
    for yy in range(5, 23):
        for xx in range(6, 52):
            dd = abs(xx - 28.5) + abs(yy - 13.5) * 1.45
            if dd <= 2:
                c = C(62, 76, 104)
            elif dd <= 4.5:
                c = C(206, 150, 76)
            elif dd <= 7:
                c = C(62, 76, 104)
            elif dd <= 9.5:
                c = C(214, 196, 152)
            elif dd <= 12:
                c = C(62, 76, 104)
            else:
                c = None
            if c is not None:
                P(d, xx, yy, c)
    for (ox, oy) in ((9, 8), (46, 8), (9, 18), (46, 18)):
        R(d, ox, oy, ox + 2, oy + 2, C(206, 150, 76))
        P(d, ox + 1, oy + 1, C(62, 76, 104))
    # тень по нижнему краю
    for xx in range(4, 54):
        if (xx % 2) == 0:
            P(d, xx, 24, C(120, 54, 44))
    return img


def s_seller_counter():
    img = new(82, 58)
    d = ImageDraw.Draw(img)
    # столешница
    R(d, 1, 14, 80, 21, WOOD_3)
    R(d, 1, 14, 80, 15, WOOD_5)
    R(d, 1, 16, 80, 16, WOOD_4)
    R(d, 1, 21, 80, 21, WOOD_1)
    R(d, 1, 14, 1, 20, WOOD_6)
    R(d, 80, 14, 80, 21, WOOD_2)
    for gx in (12, 30, 52, 70):
        P(d, gx, 14, WOOD_6)
        P(d, gx + 1, 14, WOOD_6)
    for gx in (18, 44, 62):
        P(d, gx, 18, WOOD_2)
        P(d, gx + 1, 18, WOOD_2)
        P(d, gx + 3, 19, WOOD_4)
        P(d, gx + 4, 19, WOOD_4)
    # корпус
    R(d, 4, 22, 77, 55, WOOD_3)
    R(d, 4, 22, 77, 24, WOOD_1)

    def panel(x0, x1):
        y0, y1 = 26, 50
        R(d, x0, y0, x1, y1, WOOD_3)
        for gx in range(x0 + 8, x1 - 1, 9):
            for yy in range(y0, y1 + 1):
                P(d, gx, yy, WOOD_2)
                P(d, gx + 1, yy, WOOD_4)
        R(d, x0, y0, x1, y0, WOOD_2)
        R(d, x0, y0, x0, y1, WOOD_2)
        R(d, x0, y1, x1, y1, WOOD_4)
        R(d, x1, y0, x1, y1, WOOD_4)
        R(d, x0 + 1, y0 + 1, x1 - 1, y0 + 2, WOOD_2)

    panel(9, 38)
    panel(44, 71)
    for (px, pw) in [(4, 5), (39, 5), (73, 5)]:
        R(d, px, 25, px + pw - 1, 50, WOOD_2)
        R(d, px, 25, px, 50, WOOD_3)
        R(d, px + pw - 1, 25, px + pw - 1, 50, WOOD_1)
        P(d, px + 2, 27, WOOD_0)
        P(d, px + 2, 48, WOOD_0)
        P(d, px + 3, 27, WOOD_4)
        P(d, px + 3, 48, WOOD_4)
    # эмблема с рыбкой на правой панели
    put(img, HERRING_MAP, FISH_PAINT, 53, 34)
    for x0, ln in ((49, 6), (57, 6)):
        for k in range(ln):
            P(d, x0 + k, 41, C(150, 196, 206))
    for x0, ln in ((51, 5), (59, 5)):
        for k in range(ln):
            P(d, x0 + k, 43, C(108, 158, 176))
    # цоколь
    R(d, 4, 51, 77, 55, WOOD_1)
    R(d, 4, 51, 77, 51, WOOD_0)
    R(d, 5, 52, 76, 52, WOOD_2)
    R(d, 4, 55, 77, 55, WOOD_0)
    R(d, 4, 51, 4, 55, WOOD_2)
    R(d, 77, 51, 77, 55, WOOD_0)
    # книга-журнал учёта
    R(d, 8, 7, 22, 8, C(236, 224, 190))
    R(d, 8, 9, 22, 13, C(120, 62, 46))
    R(d, 8, 7, 8, 13, C(88, 44, 34))
    R(d, 8, 13, 22, 13, C(86, 42, 32))
    R(d, 9, 10, 21, 10, C(210, 166, 82))
    for px in (12, 16, 19):
        P(d, px, 7, C(204, 188, 150))
    P(d, 22, 8, C(200, 184, 146))
    # чернильница и перо
    R(d, 26, 11, 31, 14, C(52, 58, 72))
    R(d, 26, 11, 31, 11, MT_HL)
    R(d, 27, 9, 30, 10, C(40, 44, 54))
    R(d, 28, 9, 29, 9, C(40, 72, 120))
    P(d, 27, 12, MT_HL)
    P(d, 27, 13, MT_HL)
    for k in range(9):
        P(d, 29 + k, 9 - k, C(242, 234, 208))
        if k % 2 == 0 and k >= 2:
            P(d, 29 + k, 10 - k, C(206, 190, 150))
    return add_outline(img)


def s_merchant():
    img = new(26, 46)
    d = ImageDraw.Draw(img)
    # платок
    d.ellipse([3, 1, 22, 15], fill=C(176, 72, 58))
    R(d, 3, 5, 6, 16, C(176, 72, 58))
    R(d, 19, 5, 22, 16, C(160, 62, 50))
    R(d, 3, 5, 4, 16, C(204, 100, 80))
    P(d, 6, 1, C(212, 110, 88))
    P(d, 7, 2, C(212, 110, 88))
    P(d, 8, 2, C(212, 110, 88))
    P(d, 9, 3, C(212, 110, 88))
    # лицо
    d.ellipse([7, 6, 18, 16], fill=C(236, 188, 146))
    d.ellipse([15, 7, 18, 16], fill=C(214, 160, 120))
    # глаза, румянец, улыбка
    R(d, 9, 10, 10, 11, C(48, 32, 28))
    R(d, 15, 10, 16, 11, C(48, 32, 28))
    P(d, 9, 10, C(250, 244, 230))
    P(d, 15, 10, C(250, 244, 230))
    P(d, 8, 13, C(228, 138, 118))
    P(d, 17, 13, C(228, 138, 118))
    R(d, 12, 14, 13, 14, C(156, 84, 72))
    P(d, 13, 12, C(214, 160, 120))
    # шея и узел платка
    R(d, 11, 16, 14, 18, C(214, 160, 120))
    R(d, 11, 17, 14, 19, C(160, 62, 50))
    P(d, 12, 17, C(204, 100, 80))
    P(d, 10, 19, C(176, 72, 58))
    P(d, 15, 19, C(176, 72, 58))
    P(d, 10, 20, C(160, 62, 50))
    P(d, 15, 20, C(160, 62, 50))
    # юбка
    R(d, 5, 29, 20, 43, C(126, 78, 54))
    R(d, 18, 29, 20, 43, C(98, 58, 40))
    R(d, 5, 29, 5, 43, C(146, 94, 66))
    # блуза
    R(d, 6, 19, 19, 30, C(236, 224, 196))
    R(d, 17, 19, 19, 30, C(204, 188, 158))
    R(d, 6, 19, 6, 30, C(248, 238, 214))
    # рукава-фонарики и кисти
    d.ellipse([2, 19, 7, 27], fill=C(232, 220, 192))
    d.ellipse([18, 19, 23, 27], fill=C(214, 198, 168))
    R(d, 3, 27, 6, 31, C(232, 182, 140))
    R(d, 19, 27, 22, 31, C(214, 160, 120))
    P(d, 3, 29, C(214, 160, 120))
    P(d, 22, 29, C(190, 138, 102))
    # передник
    R(d, 8, 19, 9, 21, C(92, 134, 122))
    R(d, 16, 19, 17, 21, C(74, 112, 102))
    R(d, 8, 21, 17, 29, C(92, 134, 122))
    R(d, 15, 21, 17, 29, C(74, 112, 102))
    R(d, 8, 21, 9, 29, C(116, 158, 146))
    R(d, 7, 29, 18, 30, C(64, 100, 92))
    R(d, 7, 31, 18, 42, C(92, 134, 122))
    R(d, 16, 31, 18, 42, C(74, 112, 102))
    R(d, 7, 31, 8, 42, C(116, 158, 146))
    R(d, 6, 42, 19, 43, C(64, 100, 92))
    R(d, 11, 34, 14, 37, C(74, 112, 102))
    R(d, 11, 34, 14, 34, C(116, 158, 146))
    return add_outline(img)


def s_merchant_back():
    img = new(26, 46)
    d = ImageDraw.Draw(img)
    # юбка (вид со спины)
    R(d, 5, 29, 20, 43, C(126, 78, 54))
    R(d, 18, 29, 20, 43, C(98, 58, 40))
    R(d, 5, 29, 5, 43, C(146, 94, 66))
    P(d, 10, 36, C(104, 62, 42))
    P(d, 10, 37, C(104, 62, 42))
    P(d, 16, 33, C(104, 62, 42))
    # спина блузы
    R(d, 6, 18, 19, 30, C(236, 224, 196))
    R(d, 17, 18, 19, 30, C(204, 188, 158))
    R(d, 6, 18, 6, 30, C(248, 238, 214))
    R(d, 12, 19, 13, 28, C(206, 190, 160))
    # рукава-фонарики и кисти
    d.ellipse([2, 19, 7, 27], fill=C(232, 220, 192))
    d.ellipse([18, 19, 23, 27], fill=C(214, 198, 168))
    R(d, 3, 27, 6, 31, C(232, 182, 140))
    R(d, 19, 27, 22, 31, C(214, 160, 120))
    P(d, 3, 29, C(214, 160, 120))
    P(d, 22, 29, C(190, 138, 102))
    # перекрещенные лямки передника на спине
    for t in range(11):
        P(d, 8 + t, 18 + t, C(92, 134, 122))
        P(d, 9 + t, 18 + t, C(74, 112, 102))
        P(d, 17 - t, 18 + t, C(92, 134, 122))
        P(d, 16 - t, 18 + t, C(74, 112, 102))
    # пояс и бант сзади
    R(d, 6, 29, 19, 30, C(64, 100, 92))
    R(d, 9, 27, 11, 30, C(92, 134, 122))
    R(d, 14, 27, 16, 30, C(92, 134, 122))
    P(d, 9, 27, C(116, 158, 146))
    P(d, 14, 27, C(116, 158, 146))
    R(d, 12, 28, 13, 31, C(64, 100, 92))
    R(d, 10, 31, 11, 37, C(92, 134, 122))
    R(d, 14, 31, 15, 37, C(74, 112, 102))
    P(d, 10, 37, C(64, 100, 92))
    P(d, 15, 37, C(64, 100, 92))
    # коса
    for i, yy in enumerate(range(19, 27, 2)):
        off = 0 if i % 2 == 0 else 1
        R(d, 10 + off, yy, 13 + off, yy + 1, C(128, 84, 48))
        P(d, 11 + off, yy, C(166, 118, 74))
    R(d, 11, 27, 14, 28, C(160, 62, 50))
    # платок (затылок)
    d.ellipse([3, 1, 22, 15], fill=C(176, 72, 58))
    d.ellipse([15, 2, 22, 14], fill=C(160, 62, 50))
    R(d, 3, 6, 5, 14, C(204, 100, 80))
    P(d, 6, 1, C(212, 110, 88))
    P(d, 7, 2, C(212, 110, 88))
    P(d, 8, 2, C(212, 110, 88))
    P(d, 9, 3, C(212, 110, 88))
    # узел платка на затылке
    R(d, 7, 12, 10, 16, C(176, 72, 58))
    R(d, 15, 12, 18, 16, C(160, 62, 50))
    P(d, 8, 12, C(204, 100, 80))
    R(d, 11, 13, 14, 16, C(160, 62, 50))
    P(d, 12, 14, C(204, 100, 80))
    R(d, 8, 16, 9, 19, C(160, 62, 50))
    R(d, 16, 16, 17, 19, C(148, 56, 46))
    return add_outline(img)


SPRITES = {
    "seller-counter": s_seller_counter,
    "merchant": s_merchant,
    "merchant-back": s_merchant_back,
    "fish-counter": s_counter,
    "wall-shelf": s_wall_shelf,
    "cabinet": s_cabinet,
    "fish-rack": s_fish_rack,
    "drying-rail": s_drying_rail,
    "barrel-fish": s_barrel_fish,
    "barrel-empty": s_barrel_empty,
    "crate-fish": s_crate_fish,
    "table": s_table,
    "stool": s_stool,
    "basket-fish": s_basket_fish,
    "scales": s_scales,
    "lantern": s_lantern,
    "table-lantern": s_table_lantern,
    "sign-fish": s_sign_fish,
    "rug": s_rug,
}
