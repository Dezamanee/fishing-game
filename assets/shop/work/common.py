# -*- coding: utf-8 -*-
import os
import numpy as np
from PIL import Image, ImageDraw


def C(r, g, b, a=255):
    return (r, g, b, a)


OUTLINE = C(40, 24, 14)
WOOD_0 = C(52, 31, 18)
WOOD_1 = C(78, 47, 26)
WOOD_2 = C(112, 69, 38)
WOOD_3 = C(146, 96, 52)
WOOD_4 = C(180, 124, 70)
WOOD_5 = C(214, 164, 102)
WOOD_6 = C(242, 208, 148)

WALL_BASE = C(172, 122, 74)
WALL_HL = C(194, 144, 92)
WALL_SH = C(148, 100, 58)
WALL_GAP = C(104, 66, 38)

FLOOR_BASE = C(104, 62, 38)
FLOOR_HL = C(134, 84, 52)
FLOOR_SH = C(78, 46, 28)
FLOOR_GAP = C(38, 21, 12)

ICE = C(206, 232, 242)
ICE_MID = C(166, 210, 228)
ICE_DK = C(118, 172, 198)
ICE_W = C(248, 252, 255)

MT = C(62, 56, 54)
MT_HL = C(112, 104, 98)
MT_DK = C(36, 32, 32)

BR = C(198, 152, 58)
BR_HL = C(242, 210, 120)
BR_DK = C(122, 86, 28)

PAPER = C(236, 224, 190)
PAPER_DK = C(176, 156, 116)
INK = C(70, 46, 32)
RED_INK = C(158, 62, 48)

JAR = C(140, 196, 204)
JAR_DK = C(94, 150, 166)
JAR_HL = C(228, 246, 248)
BURLAP = C(190, 162, 112)
BURLAP_HL = C(216, 192, 144)
BURLAP_SH = C(152, 124, 78)
GREEN_GL = C(74, 116, 86)
GREEN_HL = C(130, 176, 126)

FISH_SILVER = {"B": C(62, 92, 108), "S": C(126, 162, 178), "L": C(216, 230, 236), "E": C(20, 28, 36), "W": C(250, 250, 250), "T": C(86, 122, 138)}
FISH_SALMON = {"B": C(150, 74, 52), "S": C(206, 112, 74), "L": C(244, 182, 130), "E": C(30, 20, 16), "W": C(255, 244, 230), "T": C(176, 88, 60)}
FISH_DRIED = {"B": C(122, 82, 46), "S": C(170, 124, 70), "L": C(214, 176, 110), "E": C(40, 26, 16), "W": C(240, 214, 156), "T": C(142, 96, 54)}
FISH_PAINT = {"B": C(84, 112, 128), "S": C(190, 214, 226), "L": C(244, 246, 238), "E": C(40, 24, 14), "W": C(255, 255, 255), "T": C(110, 142, 156)}

FISH_MAP = [
    "....BBBBBB......",
    "..BBSSSSSSBB....",
    ".BSSSSLLLLSBT...",
    "BSEWSSLLLLLBTTTT",
    ".BSSSSLLLLSBT...",
    "..BBSSSSSSBB....",
    "....BBBBBB......",
]
HERRING_MAP = [
    "..BBBB....",
    ".BSSSSBB..",
    "BSEWSSLLBT",
    ".BSSSSBB..",
    "..BBBB....",
]


def new(w, h):
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))


def R(d, x0, y0, x1, y1, c):
    if x0 > x1:
        x0, x1 = x1, x0
    if y0 > y1:
        y0, y1 = y1, y0
    d.rectangle([x0, y0, x1, y1], fill=c)


def L(d, x0, y0, x1, y1, c):
    d.line([(x0, y0), (x1, y1)], fill=c)


def P(d, x, y, c):
    d.point((x, y), fill=c)


def render_map(pattern, palette, flip=False, rot=0):
    h = len(pattern)
    w = max(len(r) for r in pattern)
    im = new(w, h)
    px = im.load()
    for j, row in enumerate(pattern):
        for i, ch in enumerate(row):
            if ch in palette:
                px[i, j] = palette[ch]
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if rot == 90:
        im = im.transpose(Image.ROTATE_90)
    elif rot == 180:
        im = im.transpose(Image.ROTATE_180)
    elif rot == 270:
        im = im.transpose(Image.ROTATE_270)
    return im


def put(img, pattern, palette, x, y, flip=False, rot=0):
    img.alpha_composite(render_map(pattern, palette, flip, rot), (x, y))


def add_outline(img, color=OUTLINE):
    arr = np.array(img).copy()
    a = arr[:, :, 3] > 0
    nb = np.zeros_like(a)
    nb[1:, :] |= a[:-1, :]
    nb[:-1, :] |= a[1:, :]
    nb[:, 1:] |= a[:, :-1]
    nb[:, :-1] |= a[:, 1:]
    arr[nb & (~a)] = color
    return Image.fromarray(arr, "RGBA")


def vplanks(d, x0, y0, x1, y1, base=WOOD_3, hi=WOOD_4, gap=WOOD_1, step=9):
    R(d, x0, y0, x1, y1, base)
    x = x0 + step - 1
    while x <= x1:
        for y in range(y0, y1 + 1):
            P(d, x, y, gap)
            if x + 1 <= x1:
                P(d, x + 1, y, hi)
        x += step


def tint(img, mask_img, target, alpha):
    arr = np.array(img).astype(np.float32)
    m = np.array(mask_img) > 0
    if m.any():
        t = np.array(target[:3], dtype=np.float32)
        for k in range(3):
            arr[..., k][m] = arr[..., k][m] * (1 - alpha) + t[k] * alpha
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")


def shade_rect(img, x0, y0, x1, y1, target=(40, 24, 14), alpha=0.25):
    mk = Image.new("L", img.size, 0)
    ImageDraw.Draw(mk).rectangle([x0, y0, x1, y1], fill=255)
    return tint(img, mk, target, alpha)


def shade_poly(img, pts, target, alpha):
    mk = Image.new("L", img.size, 0)
    ImageDraw.Draw(mk).polygon(pts, fill=255)
    return tint(img, mk, target, alpha)


BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def light_poly(img, pts, target=(255, 238, 180), alpha=0.18, feather=3):
    mk = Image.new("L", img.size, 0)
    ImageDraw.Draw(mk).polygon(pts, fill=255)
    m = np.array(mk) > 0
    layers = [m]
    cur = m
    for _ in range(feather):
        e = cur.copy()
        e[1:, :] &= cur[:-1, :]
        e[:-1, :] &= cur[1:, :]
        e[:, 1:] &= cur[:, :-1]
        e[:, :-1] &= cur[:, 1:]
        layers.append(e)
        cur = e
    hh, ww = m.shape
    yy, xx = np.mgrid[0:hh, 0:ww]
    sel = layers[feather].copy()
    b = np.array(BAYER4)[yy % 4, xx % 4]
    for i in range(feather):
        ring = layers[i] & ~layers[i + 1]
        sel |= ring & (b * feather < (i + 1) * 16)
    arr = np.array(img).astype(np.float32)
    t = np.array(target[:3], dtype=np.float32)
    for k in range(3):
        arr[..., k][sel] = arr[..., k][sel] * (1 - alpha) + t[k] * alpha
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")


def paste_masked(dst, src, pts):
    mk = Image.new("L", dst.size, 0)
    ImageDraw.Draw(mk).polygon(pts, fill=255)
    m = np.array(mk) > 0
    a = np.array(dst)
    b = np.array(src)
    a[m] = b[m]
    return Image.fromarray(a, "RGBA")


def warp_sprite(img, sprite, quad):
    sw, sh = sprite.size
    dst = list(quad)
    src = [(0, 0), (sw, 0), (sw, sh), (0, sh)]
    A, B = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y])
        B.append(v)
    coef = np.linalg.solve(np.array(A, dtype=float), np.array(B, dtype=float)).tolist()
    layer = sprite.transform(img.size, Image.PERSPECTIVE, coef, Image.NEAREST)
    mk = Image.new("L", img.size, 0)
    ImageDraw.Draw(mk).polygon(quad, fill=255)
    arr = np.array(layer)
    arr[np.array(mk) == 0] = 0
    out = img.copy()
    out.alpha_composite(Image.fromarray(arr, "RGBA"))
    return out


def ground_shadow(img, x0, x1, yb, dpx, vpx=160.0, vpy=62.0, alpha=0.34):
    if dpx < 2:
        return img
    k = max(0.5, (yb - vpy - dpx * 1.5) / (yb - vpy))
    xs0, xs1 = x0 - 3, x1 + 4
    farL = vpx + (xs0 - vpx) * k
    farR = vpx + (xs1 - vpx) * k
    fary = vpy + (yb + 2 - vpy) * k
    poly = [(xs0, yb + 2), (xs1, yb + 2), (farR, fary), (farL, fary)]
    return shade_poly(img, poly, (24, 13, 8), alpha)


def cylinder_back(img, x, y, dpx, vpx=160.0, vpy=62.0, rim_top=8, rx0=5, rx1=28, sprite_h=42):
    cx = x + (rx0 + rx1) / 2.0 + 0.5
    cy = y + rim_top + 2.0
    rx = (rx1 - rx0 + 1) / 2.0
    ry = 3.0
    yb = y + sprite_h
    k = max(0.5, (yb - vpy - dpx) / (yb - vpy))
    fx = vpx + (cx - vpx) * k
    fy = vpy + (cy - vpy) * k
    frx = rx * k
    fry = max(1.2, ry * k)
    lay = new(img.width, img.height)
    dl = ImageDraw.Draw(lay)
    # округлый силуэт, уходящий вглубь к точке схода
    dl.polygon([(cx - rx, cy), (fx - frx, fy), (fx + frx, fy), (cx + rx, cy)], fill=C(92, 56, 32))
    dl.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=C(92, 56, 32))
    if fx > cx:
        dl.polygon([(cx + rx - 4, cy), (fx + frx - 4 * k, fy), (fx + frx, fy), (cx + rx, cy)], fill=C(62, 37, 21))
    else:
        dl.polygon([(cx - rx, cy), (fx - frx, fy), (fx - frx + 4 * k, fy), (cx - rx + 4, cy)], fill=C(62, 37, 21))
    # клёпки на округлой боковине
    dl.line([(cx - rx + 3, cy - 1), (fx - frx + 3 * k, fy - 1)], fill=C(112, 70, 40))
    dl.line([(cx - rx + 8, cy - 1), (fx - frx + 8 * k, fy - 1)], fill=C(72, 43, 25))
    dl.line([(cx + rx - 9, cy - 1), (fx + frx - 9 * k, fy - 1)], fill=C(72, 43, 25))
    # дальний овал верха — обод с тёмной внутренностью
    dl.ellipse([fx - frx, fy - fry, fx + frx, fy + fry], fill=C(142, 94, 54))
    dl.ellipse([fx - frx + 2, fy - fry + 1, fx + frx - 2, fy + fry - 1], fill=C(62, 37, 21))
    dl.point((int(round(fx - frx + 1)), int(round(fy))), fill=C(200, 144, 84))
    out = img.copy()
    out.alpha_composite(lay)
    return out


def box_faces(img, x0, y0, x1, y1, dpx, vpx=160.0, vpy=62.0, side_top=None, top=None):
    if dpx < 2:
        return img
    yb = y1 + 1
    k = max(0.45, (yb - vpy - dpx) / (yb - vpy))
    cx = (x0 + x1) / 2.0
    st = y0 if side_top is None else side_top
    lay = new(img.width, img.height)
    dl = ImageDraw.Draw(lay)
    # верхняя грань (видна, если плоскость ниже линии горизонта)
    if top is not None and top > vpy + 1:
        fx0 = vpx + (x0 - vpx) * k
        fx1 = vpx + (x1 + 1 - vpx) * k
        fy = vpy + (top - vpy) * k
        dl.polygon([(x0, top), (x1 + 1, top), (fx1 + 1, fy), (fx0, fy)], fill=C(198, 142, 84))
        for xx in range(int(x0) + 12, int(x1) + 1, 13):
            dl.line([(xx, top), (int(round(vpx + (xx - vpx) * k)), int(round(fy)))], fill=C(166, 112, 62))
        dl.line([(x0, top), (x1 + 1, top)], fill=C(230, 184, 124))
        dl.line([(fx0, fy), (fx1 + 1, fy)], fill=C(146, 94, 52))
    # боковая грань, уходящая к точке схода
    if cx < vpx - 2 and x1 < vpx - 1:
        xe = x1 + 1
        far = vpx + (xe - vpx) * k
        fst = vpy + (st - vpy) * k
        fyb = vpy + (yb - vpy) * k
        dl.polygon([(xe, st), (far, fst), (far, fyb), (xe, yb)], fill=C(86, 52, 29))
        yy = st + 5
        while yy < yb - 2:
            dl.line([(xe, yy), (int(round(far)), int(round(vpy + (yy - vpy) * k)))], fill=C(60, 35, 20))
            yy += 7
        dl.line([(xe, st), (far, fst)], fill=C(128, 80, 46))
        dl.line([(far, fst), (far, fyb)], fill=C(48, 27, 15))
        dl.line([(xe, yb), (far, fyb)], fill=C(44, 25, 14))
    elif cx > vpx + 2 and x0 > vpx + 1:
        xe = x0
        far = vpx + (xe - vpx) * k
        fst = vpy + (st - vpy) * k
        fyb = vpy + (yb - vpy) * k
        dl.polygon([(xe, st), (far, fst), (far, fyb), (xe, yb)], fill=C(86, 52, 29))
        yy = st + 5
        while yy < yb - 2:
            dl.line([(xe, yy), (int(round(far)), int(round(vpy + (yy - vpy) * k)))], fill=C(60, 35, 20))
            yy += 7
        dl.line([(xe, st), (far, fst)], fill=C(128, 80, 46))
        dl.line([(far, fst), (far, fyb)], fill=C(48, 27, 15))
        dl.line([(xe, yb), (far, fyb)], fill=C(44, 25, 14))
    out = img.copy()
    out.alpha_composite(lay)
    return out


def extrude_sprite(img, sprite, px, py, dpx, vpx=160.0, vpy=62.0):
    """Объёмная форма спрайта: силуэт «выдавливается» к точке схода шагами,
    повторяя контур предмета (козырёк, цоколь, ножки, овалы бочек и т.д.)."""
    if dpx < 1:
        return img
    W_, H_ = img.size
    canvas = new(W_, H_)
    canvas.alpha_composite(sprite, (px, py))
    arrc = np.array(canvas)
    m0 = arrc[:, :, 3] > 0
    col0 = arrc[:, :, :3].astype(np.float32)
    ys, xs = np.nonzero(m0)
    if len(ys) == 0:
        return img
    base = ys.max() + 1
    if base - vpy < 8:
        return img
    # цвета без тёмной обводки: эрозия на 1 px и заливка контура внутренними цветами
    er = m0.copy()
    e = er.copy()
    e[1:, :] &= er[:-1, :]
    e[:-1, :] &= er[1:, :]
    e[:, 1:] &= er[:, :-1]
    e[:, :-1] &= er[:, 1:]
    er = e
    filled = er.copy()
    inner = np.zeros_like(col0)
    inner[er] = col0[er]
    for _ in range(3):
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            src = np.zeros((H_, W_), bool)
            srcc = np.zeros_like(inner)
            ys0, ys1 = max(0, -dy), H_ - max(0, dy)
            xs0, xs1 = max(0, -dx), W_ - max(0, dx)
            yd0, yd1 = max(0, dy), H_ - max(0, -dy)
            xd0, xd1 = max(0, dx), W_ - max(0, -dx)
            src[yd0:yd1, xd0:xd1] = filled[ys0:ys1, xs0:xs1]
            srcc[yd0:yd1, xd0:xd1] = inner[ys0:ys1, xs0:xs1]
            take = src & (~filled) & m0
            inner[take] = srcc[take]
            filled |= take
    delta = dpx / (base - vpy)
    N = max(4, int(dpx))
    out_mask = np.zeros((H_, W_), bool)
    out_rgb = np.zeros((H_, W_, 3), np.float32)
    yy, xx = np.mgrid[0:H_, 0:W_].astype(np.float32)
    for t in range(1, N + 1):
        fr = 1.0 - delta * t / N
        if fr <= 0.3:
            break
        sx = np.rint(vpx + (xx - vpx) / fr).astype(int)
        sy = np.rint(vpy + (yy - vpy) / fr).astype(int)
        valid = (sx >= 0) & (sx < W_) & (sy >= 0) & (sy < H_)
        src_m = np.zeros_like(m0)
        src_m[valid] = m0[sy[valid], sx[valid]]
        layer = src_m & (~m0) & (~out_mask)
        if not layer.any():
            continue
        cols = np.zeros_like(col0)
        cols[valid] = inner[sy[valid], sx[valid]]
        tfrac = t / N
        dx = xx[layer] - sx[layer]
        dy = yy[layer] - sy[layer]
        top_k = 1.04 - 0.28 * tfrac
        side_k = 0.76 - 0.26 * tfrac
        bot_k = 0.50 - 0.12 * tfrac
        k = np.where(np.abs(dy) >= np.abs(dx), np.where(dy < 0, top_k, bot_k), side_k)
        out_rgb[layer] = cols[layer] * k[:, None]
        out_mask |= layer
    if not out_mask.any():
        return img
    res = np.array(img).astype(np.float32)
    res[out_mask, :3] = np.clip(out_rgb[out_mask], 0, 255)
    res[out_mask, 3] = 255
    return Image.fromarray(res.astype(np.uint8), "RGBA")


def side_extrude(img, sprite, px, py, dpx, vpx=160.0, vpy=62.0, top_start=0):
    """Боковина по форме спрайта: каждая строка силуэта продолжается в сторону
    точки схода на свою длину, поэтому выступы (козырёк, столешница, цоколь,
    ножки, овалы) повторяются в объёме, а не идут сплошной плитой."""
    if dpx < 1:
        return img
    W_, H_ = img.size
    canvas = new(W_, H_)
    canvas.alpha_composite(sprite, (px, py))
    arrc = np.array(canvas)
    m0 = arrc[:, :, 3] > 0
    col0 = arrc[:, :, :3].astype(np.float32)
    er = m0.copy()
    e = er.copy()
    e[1:, :] &= er[:-1, :]
    e[:-1, :] &= er[1:, :]
    e[:, 1:] &= er[:, :-1]
    e[:, :-1] &= er[:, 1:]
    er = e
    filled = er.copy()
    inner = np.zeros_like(col0)
    inner[er] = col0[er]
    for _ in range(3):
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            src = np.zeros((H_, W_), bool)
            srcc = np.zeros_like(inner)
            ys0, ys1 = max(0, -dy), H_ - max(0, dy)
            xs0, xs1 = max(0, -dx), W_ - max(0, dx)
            yd0, yd1 = max(0, dy), H_ - max(0, -dy)
            xd0, xd1 = max(0, dx), W_ - max(0, -dx)
            src[yd0:yd1, xd0:xd1] = filled[ys0:ys1, xs0:xs1]
            srcc[yd0:yd1, xd0:xd1] = inner[ys0:ys1, xs0:xs1]
            take = src & (~filled) & m0
            inner[take] = srcc[take]
            filled |= take
    ys, xs = np.nonzero(m0)
    if len(ys) == 0:
        return img
    base = ys.max() + 1
    if base - vpy < 8:
        return img
    cx = xs.mean()
    dirx = 1 if cx < vpx else -1
    frac = dpx / (base - vpy)
    res = np.array(img).astype(np.float32)
    for y in np.unique(ys):
        if y < py + top_start:
            continue
        row = m0[y].nonzero()[0]
        if len(row) == 0:
            continue
        xe = row.max() if dirx > 0 else row.min()
        far = xe + (vpx - xe) * frac
        c = inner[y, xe]
        if dirx > 0:
            cols_ = list(range(xe + 1, int(round(far)) + 1))
        else:
            cols_ = list(range(int(round(far)), xe))
        cols_ = [x for x in cols_ if 0 <= x < W_ and not m0[y, x]]
        L = len(cols_)
        for i, x in enumerate(cols_):
            k = 0.94 - 0.40 * (i / max(1, L - 1))
            if i == L - 1:
                k = 0.48
            res[y, x, :3] = np.clip(c * k, 0, 255)
            res[y, x, 3] = 255
    return Image.fromarray(res.astype(np.uint8), "RGBA")


def _lt(c, k):
    return (min(255, c[0] + k), min(255, c[1] + k), min(255, c[2] + k))


def _dk(c, k):
    return (max(0, c[0] - k), max(0, c[1] - k), max(0, c[2] - k))


def side_panel(img, xf, y0, y1, k, vpx=160.0, vpy=62.0, base=(112, 70, 40)):
    """Боковая грань детали мебели: четырёхугольник от передней кромки (xf, y0..y1)
    к задней, сжатой к точке схода (коэффициент k). Кромки и доски сходятся к VP."""
    if y1 - y0 < 1:
        return img
    xb = vpx + (xf - vpx) * k
    yb0 = vpy + (y0 - vpy) * k
    yb1 = vpy + (y1 - vpy) * k
    lay = new(img.width, img.height)
    dl = ImageDraw.Draw(lay)
    dl.polygon([(xf, y0), (xb, yb0), (xb, yb1), (xf, y1)], fill=C(*base))
    yy = y0 + 7
    while yy < y1 - 2:
        dl.line([(xf, yy), (xb, vpy + (yy - vpy) * k)], fill=C(*_dk(base, 26)))
        yy += 8
    if abs(xb - xf) >= 5:
        for t in (0.5, 0.78):
            xx = xf + (xb - xf) * t
            ya = y0 + (yb0 - y0) * t
            yc = y1 + (yb1 - y1) * t
            for y in range(int(round(min(ya, yc))) + 1, int(round(max(ya, yc)))):
                dl.point((int(round(xx)), y), fill=C(*_dk(base, 40)))
    dl.line([(xf, y0), (xb, yb0)], fill=C(*_lt(base, 28)))
    dl.line([(xb, yb0), (xb, yb1)], fill=C(52, 30, 16))
    dl.line([(xf, y1), (xb, yb1)], fill=C(50, 28, 15))
    out = img.copy()
    out.alpha_composite(lay)
    return out


def top_face(img, x0, x1, yt, k, vpx=160.0, vpy=62.0):
    """Верхняя грань (столешница, сиденье, обод ящика), уходящая к точке схода."""
    if yt <= vpy + 1:
        return img
    fx0 = vpx + (x0 - vpx) * k
    fx1 = vpx + (x1 + 1 - vpx) * k
    fy = vpy + (yt - vpy) * k
    if yt - fy < 1:
        return img
    lay = new(img.width, img.height)
    dl = ImageDraw.Draw(lay)
    dl.polygon([(x0, yt), (x1 + 1, yt), (fx1 + 1, fy), (fx0, fy)], fill=C(202, 148, 88))
    for xx in range(int(x0) + 12, int(x1) + 1, 13):
        dl.line([(xx, yt), (int(round(vpx + (xx - vpx) * k)), int(round(fy)))], fill=C(170, 116, 64))
    dl.line([(x0, yt - 1), (x1 + 1, yt - 1), (fx1 + 1, fy), (fx0, fy)], fill=C(148, 96, 52))
    dl.line([(x0, yt), (x1 + 1, yt)], fill=C(230, 184, 124))
    dl.line([(x0, yt - 1), (fx0, fy)], fill=C(148, 96, 52))
    dl.line([(x1 + 1, yt - 1), (fx1 + 1, fy)], fill=C(148, 96, 52))
    out = img.copy()
    out.alpha_composite(lay)
    return out


def rounded_side(img, xf, y0, y1, k, vpx=160.0, vpy=62.0, base=(110, 68, 39)):
    """Цельная боковина со скруглёнными дальними углами: передняя кромка прямая (xf, y0..y1),
    задняя кромка сжата к точке схода, верхний и нижний дальние углы скруглены."""
    xb = vpx + (xf - vpx) * k
    yb0 = vpy + (y0 - vpy) * k
    yb1 = vpy + (y1 - vpy) * k
    if abs(xb - xf) < 2.5 or yb1 - yb0 < 5:
        return img
    r = min(abs(xb - xf) * 0.55, (yb1 - yb0) * 0.14)

    def curve(A, B, Cc, n=6):
        res = []
        for i in range(1, n + 1):
            t = i / n
            res.append(((1 - t) ** 2 * A[0] + 2 * (1 - t) * t * B[0] + t * t * Cc[0],
                        (1 - t) ** 2 * A[1] + 2 * (1 - t) * t * B[1] + t * t * Cc[1]))
        return res

    ux, uy = xf - xb, y0 - yb0
    L = max(1e-3, (ux * ux + uy * uy) ** 0.5)
    ux, uy = ux / L, uy / L
    vx, vy = xf - xb, y1 - yb1
    L2 = max(1e-3, (vx * vx + vy * vy) ** 0.5)
    vx, vy = vx / L2, vy / L2
    pts = [(xf, y0), (xb, yb0)]
    pts += curve((xb + ux * r, yb0 + uy * r), (xb, yb0), (xb, yb0 + r))
    pts.append((xb, yb1 - r))
    pts += curve((xb, yb1 - r), (xb, yb1), (xb + vx * r, yb1 + vy * r))
    pts.append((xf, y1))
    lay = new(img.width, img.height)
    dl = ImageDraw.Draw(lay)
    P_ = [(int(round(x)), int(round(y))) for x, y in pts]
    dl.polygon(P_, fill=C(*base))
    for v in (0.32, 0.64):
        ya = y0 + (y1 - y0) * v
        yb = vpy + (ya - vpy) * k
        dl.line([(int(xf), int(round(ya))), (int(round(xb)), int(round(yb)))], fill=C(*_dk(base, 24)))
    dl.line(P_ + [P_[0]], fill=C(50, 28, 15))
    dl.line([(int(xf), int(y0)), (int(round(xb)), int(round(yb0)))], fill=C(*_lt(base, 34)))
    dl.line([(int(xf), int(y0 + 1)), (int(round(xb - 1 if xb > xf else xb + 1)), int(round(yb0 + 2)))], fill=C(*_lt(base, 16)))
    out = img.copy()
    out.alpha_composite(lay)
    return out


def crescent_back(img, sprite, px, py, dpx, rim_top=8, vpx=160.0, vpy=62.0):
    """Округлая боковина бочек и корзин: смещённый к точке схода эллипс,
    из-за спрайта остаётся серп (C-образная дуга)."""
    if dpx < 1:
        return img
    W_, H_ = img.size
    canvas = new(W_, H_)
    canvas.alpha_composite(sprite, (px, py))
    m = np.array(canvas)[:, :, 3] > 0
    ys, xs = np.nonzero(m)
    body = ys >= py + rim_top
    if not body.any():
        return img
    bx0, bx1 = px + xs[body].min(), px + xs[body].max()
    by0, by1 = int(ys[body].min()), int(ys[body].max())
    base = py + sprite.height
    if base - vpy < 8:
        return img
    frac = dpx / (base - vpy)
    cx, cy = (bx0 + bx1) / 2.0, (by0 + by1) / 2.0
    dx = (vpx - cx) * frac
    dy = (vpy - cy) * frac
    lay = new(W_, H_)
    dl = ImageDraw.Draw(lay)
    box = [bx0 + dx, by0 + dy, bx1 + dx, by1 + dy]
    # серп: контур эллипса, обрезанный по силуэту спрайта (торчит только сбоку/снизу)
    bx = int(round(box[0]))
    by = int(round(box[1]))
    bw = int(round(box[2] - box[0]))
    bh = int(round(box[3] - box[1]))
    if bw < 2 or bh < 2:
        return img
    dl.ellipse([bx, by, bx + bw, by + bh], outline=C(54, 31, 17), width=1)
    for sx in (0.18, 0.34):
        lx = bx + bw * sx
        dl.arc([bx, by, bx + bw, by + bh], 95 + sx * 90, 265 - sx * 90, fill=C(70, 42, 25), width=1)
    dl.arc([bx + 1, by + 1, bx + bw - 1, by + bh - 1], 185, 300, fill=C(126, 80, 46), width=1)
    la = np.array(lay)
    la[m] = 0
    out = img.copy()
    out.alpha_composite(Image.fromarray(la, "RGBA"))
    return out


def box3d(img, x0, x1, yt, yb, k, vpx=160.0, vpy=62.0, top=True,
          base=(158, 106, 58), hi=(206, 156, 98), lo=(84, 50, 28), plank=10):
    """Коробка в перспективе: боковина + верхняя грань (если видна) + передняя грань из досок."""
    cx = (x0 + x1) / 2.0
    if x1 < vpx - 1:
        img = side_panel(img, x1 + 1, yt, yb + 1, k, vpx, vpy, base=(112, 70, 40))
    elif x0 > vpx + 1:
        img = side_panel(img, x0, yt, yb + 1, k, vpx, vpy, base=(112, 70, 40))
    if top:
        img = top_face(img, x0, x1, yt, k, vpx, vpy)
    lay = new(img.width, img.height)
    dl = ImageDraw.Draw(lay)
    R(dl, x0, yt, x1, yb, C(*base))
    gx = x0 + plank - 1
    while gx < x1:
        for yy in range(yt, yb + 1):
            P(dl, gx, yy, C(*_dk(base, 26)))
            if gx + 1 <= x1:
                P(dl, gx + 1, yy, C(*_lt(base, 20)))
        gx += plank
    R(dl, x0, yt, x1, yt, C(*hi))
    R(dl, x0, yt, x0, yb, C(*_lt(base, 28)))
    R(dl, x1, yt, x1, yb, C(*_dk(base, 34)))
    R(dl, x0, yb, x1, yb, C(*lo))
    dl.rectangle([x0 - 1, yt - 1, x1 + 1, yb + 1], outline=C(46, 26, 14))
    out = img.copy()
    out.alpha_composite(lay)
    return out


def upscale(img, k):
    return img.resize((img.width * k, img.height * k), Image.NEAREST)
