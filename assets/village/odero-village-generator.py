from PIL import Image, ImageDraw
import random, math

W, H = 480, 270
HZ = 114
rng = random.Random(42)

img = Image.new("RGB", (W, H))
dr = ImageDraw.Draw(img)

def mix(c1, c2, t):
    t = max(0.0, min(1.0, t))
    return tuple(int(round(c1[i] + (c2[i] - c1[i]) * t)) for i in range(3))
def lp(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def ip(p): return (int(round(p[0])), int(round(p[1])))
def vgrad_rect(xl, yt, xr, yb, c_top, c_bot):
    hgt = max(1, yb - yt)
    for y in range(yt, yb + 1):
        dr.line([(xl, y), (xr, y)], fill=mix(c_top, c_bot, (y - yt) / hgt))

# ================= SKY =================
sky_top, sky_bot = (70, 142, 210), (200, 228, 240)
bands = 20
for y in range(HZ + 1):
    tq = math.floor((y / HZ) * bands) / bands
    c = mix(sky_top, sky_bot, tq)
    dr.line([(0, y), (W - 1, y)], fill=c)

# sun with halo
sx0, sy0 = 408, 38
for r, col in ((38, mix((196, 222, 240), (70, 142, 210), 0.30)),
               (29, (206, 226, 238)),
               (22, (236, 238, 222)),
               (16, (255, 246, 200)),
               (11, (255, 250, 222))):
    dr.ellipse([sx0 - r, sy0 - r, sx0 + r, sy0 + r], fill=col)

# clouds
def cloud(cx, cy, w, h, seed):
    r = random.Random(seed)
    bright, mid, shade = (252, 253, 255), (242, 247, 251), (204, 220, 236)
    puffs = []
    n = max(3, int(w / 22))
    for i in range(n):
        t = (i + 0.5) / n
        px = cx - w * 0.5 + w * t
        rr = h * (0.55 + 0.45 * math.sin(math.pi * t)) * r.uniform(0.75, 1.1)
        py = cy - rr * 0.35 + r.uniform(-h * 0.15, h * 0.15)
        puffs.append((px, py, rr))
    for px, py, rr in puffs:  # underside shade
        dr.ellipse([px - rr, py - rr * 0.85 + 3, px + rr, py + rr * 0.7 + 3], fill=shade)
    dr.ellipse([cx - w * 0.5, cy - h * 0.1, cx + w * 0.5, cy + h * 0.45], fill=shade)
    for px, py, rr in puffs:
        dr.ellipse([px - rr, py - rr * 0.9, px + rr, py + rr * 0.62], fill=mid)
    for px, py, rr in puffs:
        dr.ellipse([px - rr * 0.72, py - rr * 0.95, px + rr * 0.6, py + rr * 0.35], fill=bright)
    for px, py, rr in puffs[:max(1, n // 2)]:
        dr.ellipse([px - rr * 0.4, py - rr * 1.0, px + rr * 0.25, py - rr * 0.3], fill=(255, 255, 255))
cloud(74, 60, 128, 34, 1)
cloud(206, 42, 90, 24, 2)
cloud(330, 78, 78, 22, 3)
cloud(462, 86, 62, 20, 4)

for bx, by in [(160, 42), (172, 34), (184, 44)]:
    for ddx, ddy in [(-2, 0), (-1, 1), (0, 1), (1, 1), (2, 0)]:
        dr.point((bx + ddx, by + ddy), fill=(50, 72, 96))

# ================= HILLS =================
def hill(fn, color, bottom=HZ + 1):
    for x in range(W):
        dr.line([(x, int(round(fn(x)))), (x, bottom)], fill=color)
hill(lambda x: 100 - 8 * math.sin(x / 92.0 + 0.4) - 3 * math.sin(x / 27.0 + 0.8), (170, 200, 214))
hill(lambda x: 106 - 6 * math.sin(x / 70.0 + 2.2) - 2.5 * math.sin(x / 22.0 + 0.1), (150, 188, 156))

# distant conifer belt
def far_tree(cx, base, h, col):
    for k in range(3):
        t = k / 3.0
        yt = base - h + t * h * 0.55
        hw = max(1, int(round(h * (0.14 + 0.12 * k))))
        dr.polygon([(cx, int(yt)), (cx - hw, int(base - h * 0.12)), (cx + hw, int(base - h * 0.12))], fill=col)
rb = random.Random(7)
for _ in range(140):
    cx = rb.randint(-4, W + 4)
    base = rb.randint(113, 119)
    h = rb.randint(12, 22)
    col = (106, 152, 126) if base <= 115 else (88, 138, 102)
    far_tree(cx, base, h, col)
hill(lambda x: 112 - 3 * math.sin(x / 64.0 + 1.0) - 1.2 * math.sin(x / 19.0), (132, 182, 100), bottom=HZ + 2)

# ================= GROUND =================
for y in range(HZ, H):
    dr.line([(0, y), (W - 1, y)], fill=mix((144, 192, 106), (90, 146, 58), (y - HZ) / (H - HZ)))
# soft colour patches on grass
rp = random.Random(5)
for _ in range(60):
    px = rp.randint(0, W); py = rp.randint(HZ + 6, H - 4)
    rw = rp.randint(10, 30); rh = rp.randint(2, 5)
    c = mix((128, 180, 94), (98, 152, 66), (py - HZ) / (H - HZ))
    if rp.random() < 0.5: c = mix(c, (160, 200, 110), 0.35)
    dr.ellipse([px - rw, py - rh, px + rw, py + rh], fill=c)

# ================= PATH (horizontal, left -> right) =================
def far_edge(x): return 224.0 + 3.0 * math.sin(x / 62.0 + 0.7) + 1.4 * math.sin(x / 21.0 + 0.3)
def near_edge(x): return 251.0 + 3.4 * math.sin(x / 78.0 + 2.4) + 1.5 * math.sin(x / 26.0 + 1.1)
def mid_line(x): return (far_edge(x) + near_edge(x)) / 2.0 + 1.0 * math.sin(x / 33.0 + 0.5)

for x in range(W):
    yf = far_edge(x); yn = near_edge(x)
    yfi = int(round(yf)); yni = int(round(yn)); wdt = yn - yf
    dr.line([(x, yfi - 1), (x, yfi)], fill=(74, 122, 50))
    dr.line([(x, yni), (x, yni + 1)], fill=(70, 116, 48))
    dr.line([(x, yfi), (x, yni)], fill=(204, 170, 108))
    mc = mid_line(x); hw = wdt * 0.24
    dr.line([(x, int(round(mc - hw))), (x, int(round(mc + hw)))], fill=(222, 192, 132))
    # worn centre
    dr.line([(x, int(round(mc - hw * 0.35))), (x, int(round(mc + hw * 0.35)))], fill=(230, 202, 144))
    # ruts (dashed)
    for off in (-0.34, 0.34):
        yy = int(round(mc + wdt * off))
        if yfi + 2 < yy < yni - 2 and math.sin(x / 7.0 + off * 40) > -0.72:
            dr.point((x, yy), fill=(184, 152, 94))
            if (x + int(off * 50)) % 3 == 0: dr.point((x, yy + 1), fill=(192, 160, 102))
# path shadows from grass edges (darker rim)
for x in range(W):
    yf = int(round(far_edge(x))); yn = int(round(near_edge(x)))
    if (x // 3) % 2 == 0: dr.point((x, yf + 1), fill=(176, 146, 92))
    if (x // 2) % 2 == 0: dr.point((x, yn - 1), fill=(170, 140, 88))
# pebbles & stones
rr = random.Random(11)
for _ in range(360):
    x = rr.randint(0, W - 1)
    y = rr.uniform(far_edge(x) + 2, near_edge(x) - 2)
    col = rr.choice([(238, 218, 170), (232, 208, 154), (176, 142, 88), (190, 158, 100)])
    dr.point((x, int(y)), fill=col)
for _ in range(42):
    x = rr.randint(2, W - 3)
    y = rr.uniform(far_edge(x) + 4, near_edge(x) - 3)
    yy = int(y)
    col = rr.choice([(172, 164, 152), (194, 186, 172), (150, 140, 126)])
    dr.rectangle([x - 1, yy - 1, x + 1, yy], fill=col)
    dr.point((x + 1, yy - 2), fill=(232, 226, 214))
    dr.point((x - 2, yy + 1), fill=(132, 120, 98))
    dr.point((x, yy + 1), fill=(132, 120, 98))

# grass tufts on ground (avoid path)
def tuft(x, y, hgt, cols):
    dr.line([(x, y), (x, y - hgt)], fill=cols[0])
    dr.line([(x - 1, y), (x - 2, y - hgt + 1)], fill=cols[1])
    dr.line([(x + 1, y), (x + 2, y - hgt + 1)], fill=cols[2])
grass_cols = [(70, 124, 48), (86, 142, 58), (104, 160, 70), (128, 182, 90)]
rt = random.Random(13)
for _ in range(700):
    x = rt.randint(0, W - 1); y = rt.randint(HZ + 3, H - 1)
    if far_edge(x) - 2 <= y <= near_edge(x) + 2: continue
    hgt = 2 if y < 140 else (3 if y < 200 else 4)
    cc = rt.sample(grass_cols, 3)
    tuft(x, y, hgt, cc)
# tufts along path edges (overlap)
for x in range(0, W, 4):
    if rt.random() < 0.75:
        yf = int(round(far_edge(x))) - 1
        tuft(x + rt.randint(-1, 1), yf, rt.randint(2, 3), rt.sample(grass_cols, 3))
    if rt.random() < 0.65:
        yn = int(round(near_edge(x))) + 1
        tuft(x + rt.randint(-1, 1), yn, rt.randint(2, 4), rt.sample(grass_cols, 3))

# ================= FONT & SIGNS =================
FONT = {
 'П': ["111", "101", "101", "101", "101"],
 'Р': ["111", "101", "111", "100", "100"],
 'О': ["111", "101", "101", "101", "111"],
 'Д': ["011", "101", "101", "111", "101"],
 'У': ["101", "101", "011", "001", "110"],
 'К': ["101", "101", "110", "101", "101"],
 'Т': ["111", "010", "010", "010", "010"],
 'Ы': ["10100", "10100", "10110", "10101", "10110"],
 'Б': ["111", "100", "110", "101", "110"],
 'А': ["010", "101", "111", "101", "101"],
}
def text_width(text, scale, gap=1):
    return sum(len(FONT[ch][0]) * scale for ch in text) + gap * (len(text) - 1)

def draw_sign(cx, top, text, scale=3, gap=1, pad_x=6, pad_y=4):
    bg = (32, 100, 62); bg_l = (48, 124, 80); border = (124, 84, 46)
    edge = (72, 46, 24); fg = (250, 246, 228); sh = (18, 58, 36)
    w = text_width(text, scale, gap); bw = w + pad_x * 2; bh = 5 * scale + pad_y * 2
    left = cx - bw // 2
    dr.rectangle([left - 2 + 3, top - 2 + 3, left + bw + 1 + 3, top + bh + 1 + 3], fill=(96, 66, 38))
    dr.rectangle([left - 3, top - 3, left + bw + 2, top + bh + 2], fill=edge)
    dr.rectangle([left - 2, top - 2, left + bw + 1, top + bh + 1], fill=border)
    dr.line([(left - 2, top - 2), (left + bw + 1, top - 2)], fill=mix(border, (255, 240, 210), 0.35))
    dr.rectangle([left, top, left + bw - 1, top + bh - 1], fill=bg)
    dr.line([(left + 1, top + 1), (left + bw - 2, top + 1)], fill=bg_l)
    x = left + pad_x
    for ch in text:
        rows = FONT[ch]; cw = len(rows[0]) * scale
        for ry, row in enumerate(rows):
            for rx, c in enumerate(row):
                if c == '1':
                    x0 = x + rx * scale; y0 = top + pad_y + ry * scale
                    dr.rectangle([x0 + 1, y0 + 1, x0 + scale, y0 + scale], fill=sh)
                    dr.rectangle([x0, y0, x0 + scale - 1, y0 + scale - 1], fill=fg)
        x += cw + gap
    # bolts in corners
    for bx_, by_ in ((left - 1, top - 1), (left + bw, top - 1), (left - 1, top + bh), (left + bw, top + bh)):
        dr.point((bx_, by_), fill=(232, 204, 120))
    return bh

# ================= PALETTES / PRIMITIVES =================
HOUT = (96, 62, 36)
SEAM = (120, 82, 46)
FRAME = (248, 240, 220)
FRAME_D = (196, 176, 142)
ROOF_DARK = (44, 24, 12)
DOOR = (112, 72, 44); DOOR_D = (78, 46, 28)
STONE = (156, 148, 134); STONE_D = (104, 96, 86); STONE_L = (198, 190, 176)

def contact_shadow(xl, xr, yb, strength=0.45):
    col = mix((92, 146, 62), (24, 56, 20), strength)
    dr.ellipse([xl, yb - 4, xr, yb + 5], fill=col)

def log_wall(xl, yt, xr, yb, base_col, seed, step=10):
    r = random.Random(seed)
    dr.rectangle([xl, yt, xr, yb], fill=base_col)
    y = yt
    while y < yb:
        bh = min(step, yb - y)
        tone = r.uniform(-0.07, 0.07)
        col = mix(base_col, (255, 236, 206) if tone > 0 else (70, 40, 16), abs(tone))
        dr.rectangle([xl, y, xr, y + bh - 1], fill=col)
        dr.line([(xl, y), (xr, y)], fill=mix(col, (255, 240, 214), 0.25))
        dr.line([(xl, y + bh - 1), (xr, y + bh - 1)], fill=mix(col, (64, 36, 16), 0.45))
        for _ in range(max(1, (xr - xl) // 30)):
            gx = r.randint(xl + 4, max(xl + 4, xr - 10)); gy = y + max(2, bh // 2)
            gl = r.randint(3, 7)
            dr.line([(gx, gy), (min(xr - 2, gx + gl), gy)], fill=mix(col, (64, 36, 16), 0.28))
            dr.point((gx + gl + 2, gy), fill=mix(col, (64, 36, 16), 0.35))  # knot
        y += bh

def window(xl, yt, xr, yb, architrave=True, curtains=True, flowers=False, goods=False, seed=0):
    r = random.Random(seed)
    if architrave:
        ac = (232, 206, 166)
        dr.rectangle([xl - 4, yt - 4, xr + 4, yb + 4], fill=ac, outline=HOUT)
        for yy in range(yt + 1, yb - 2, 6):
            dr.point((xl - 2, yy + 2), fill=(156, 112, 70)); dr.point((xr + 2, yy + 2), fill=(156, 112, 70))
        dr.polygon([(xl - 7, yt - 4), ((xl + xr) // 2, yt - 12), (xr + 7, yt - 4)], fill=(192, 148, 104), outline=HOUT)
        dr.polygon([(xl - 3, yt - 4), ((xl + xr) // 2, yt - 9), (xr + 3, yt - 4)], fill=ac)
        dr.rectangle([xl - 4, yt - 4, xr + 4, yb + 4], outline=HOUT)
    else:
        dr.rectangle([xl - 2, yt - 2, xr + 2, yb + 2], fill=FRAME, outline=HOUT)
    dr.rectangle([xl, yt, xr, yb], fill=FRAME, outline=HOUT)
    gx0, gy0, gx1, gy1 = xl + 3, yt + 3, xr - 3, yb - 3
    vgrad_rect(gx0, gy0, gx1, gy1, (178, 220, 244), (96, 158, 210))
    gh = gy1 - gy0; gw = gx1 - gx0
    for d, c in ((0, (222, 240, 250)), (1, (214, 234, 248)), (4, (198, 224, 244))):
        for yy in range(gy0, gy1 + 1):
            xx = gx0 + 4 + d + (yy - gy0)
            if gx0 <= xx <= gx1 and (yy - gy0) < gw * 0.8:
                dr.point((xx, yy), fill=c)
    if curtains and gh >= 18:
        for xx in range(gx0, gx1 + 1):
            dr.point((xx, gy0), fill=(244, 238, 224)); dr.point((xx, gy0 + 1), fill=(244, 238, 224))
            if (xx - gx0) % 8 in (2, 3, 4, 5): dr.point((xx, gy0 + 2), fill=(236, 228, 212))
        for cx in range(gx0 + 4, gx1 - 2, 8):
            dr.ellipse([cx - 3, gy0 + 1, cx + 3, gy0 + 5], fill=(244, 238, 224))
    if goods:
        # shelves with goods
        shelf1 = gy0 + int(gh * 0.46); shelf2 = gy1 - 4
        dr.line([(gx0, shelf1), (gx1, shelf1)], fill=(190, 150, 98), width=2)
        dr.line([(gx0, shelf2), (gx1, shelf2)], fill=(190, 150, 98), width=2)
        cols = [(210, 78, 66), (238, 190, 78), (96, 158, 92), (104, 150, 208), (230, 132, 78), (200, 120, 190)]
        for shelf in (shelf1, shelf2):
            xx = gx0 + 3
            while xx < gx1 - 4:
                c = cols[r.randrange(len(cols))]
                kind = r.randrange(3)
                if kind == 0:  # bottle
                    dr.rectangle([xx, shelf - 6, xx + 2, shelf - 2], fill=c)
                    dr.rectangle([xx + 1, shelf - 9, xx + 1, shelf - 7], fill=mix(c, (40, 30, 20), 0.3))
                    dr.point((xx, shelf - 5), fill=mix(c, (255, 255, 255), 0.45))
                elif kind == 1:  # box
                    dr.rectangle([xx, shelf - 8, xx + 4, shelf - 2], fill=c)
                    dr.line([(xx, shelf - 6), (xx + 4, shelf - 6)], fill=mix(c, (255, 255, 255), 0.45))
                    dr.point((xx + 1, shelf - 8), fill=mix(c, (255, 255, 255), 0.3))
                else:  # jar
                    dr.rectangle([xx, shelf - 6, xx + 3, shelf - 2], fill=mix(c, (255, 255, 255), 0.18))
                    dr.line([(xx, shelf - 6), (xx + 3, shelf - 6)], fill=(240, 236, 222))
                    dr.point((xx + 1, shelf - 5), fill=(255, 255, 255))
                xx += r.randint(5, 7)
    else:
        mx = (gx0 + gx1) // 2; my = (gy0 + gy1) // 2
        dr.rectangle([mx - 1, gy0, mx + 1, gy1], fill=FRAME)
        dr.line([(mx - 2, gy0), (mx - 2, gy1)], fill=FRAME_D)
        dr.rectangle([gx0, my - 1, gx1, my + 1], fill=FRAME)
        dr.line([(gx0, my + 2), (gx1, my +2)], fill=FRAME_D)
    dr.rectangle([gx0, gy0, gx1, gy1], outline=FRAME_D)
    dr.rectangle([xl, yt, xr, yb], outline=HOUT)
    # sill
    dr.rectangle([xl - 5, yb + 4, xr + 5, yb + 6], fill=(236, 222, 196), outline=HOUT)
    dr.line([(xl - 3, yb + 7), (xr + 3, yb + 7)], fill=(150, 112, 72))
    if flowers:
        dr.rectangle([xl - 2, yb + 7, xr + 2, yb + 13], fill=(116, 80, 50), outline=(70, 44, 24))
        dr.rectangle([xl, yb + 5, xr, yb + 8], fill=(84, 142, 58))
        for fx in range(xl + 2, xr - 1, 4):
            pc = r.choice([(238, 96, 104), (250, 214, 96), (250, 244, 236), (236, 140, 190)])
            dr.point((fx, yb + 4), fill=pc); dr.point((fx + 1, yb + 5), fill=mix(pc, (40, 80, 30), 0.35))

def door(xl, yt, xr, yb, canopy=False, seed=0):
    r = random.Random(seed)
    dr.rectangle([xl - 3, yt - 3, xr + 3, yb], fill=(228, 208, 172), outline=HOUT)
    dr.rectangle([xl, yt, xr, yb], fill=DOOR, outline=DOOR_D)
    for xx in range(xl + 6, xr - 3, 6):
        dr.line([(xx, yt + 1), (xx, yb - 1)], fill=DOOR_D)
        dr.line([(xx + 1, yt + 1), (xx + 1, yb - 1)], fill=mix(DOOR, (255, 220, 170), 0.14))
    dr.rectangle([xl + 1, yt + 4, xr - 1, yt + 6], fill=mix(DOOR, (255, 220, 170), 0.12))
    for hy in (yt + 9, yb - 13):
        dr.rectangle([xl + 1, hy, xl + 9, hy + 2], fill=(62, 44, 30))
        dr.point((xl + 3, hy + 1), fill=(120, 110, 100)); dr.point((xl + 7, hy + 1), fill=(120, 110, 100))
    dr.rectangle([xr - 6, (yt + yb) // 2 - 1, xr - 4, (yt + yb) // 2 + 2], fill=(238, 204, 110), outline=(120, 86, 30))
    dr.rectangle([xl - 5, yb - 2, xr + 5, yb + 3], fill=(170, 162, 150), outline=STONE_D)
    dr.line([(xl - 3, yb - 1), (xr + 3, yb - 1)], fill=STONE_L)
    if canopy:
        dr.polygon([(xl - 8, yt - 4), (xr + 8, yt - 4), (xr + 3, yt - 13), (xl - 3, yt - 13)], fill=(146, 100, 68), outline=ROOF_DARK)
        dr.line([(xl - 8, yt - 4), (xr + 8, yt - 4)], fill=(92, 60, 38), width=2)
        for k in range(4):
            xx = xl + 2 + k * (xr - xl - 4) // 3
            dr.line([(xx, yt - 11), (xx - 3, yt - 5)], fill=(120, 80, 54))

def roof_slope(A, B, C, Dp, roof_col, seed, rows=6):
    r = random.Random(seed)
    for k in range(rows):
        t0 = k / rows; t1 = (k + 1) / rows
        p0 = lp(A, Dp, t0); p1 = lp(B, C, t0); p2 = lp(B, C, t1); p3 = lp(A, Dp, t1)
        col = mix(roof_col, (255, 214, 160), 0.14 * (1 - k / rows))
        dr.polygon([ip(p0), ip(p1), ip(p2), ip(p3)], fill=col)
        dr.line([ip(p0), ip(p1)], fill=mix(roof_col, ROOF_DARK, 0.40))
    for k in range(1, rows):
        t = k / rows
        a = lp(A, Dp, t); b = lp(B, C, t)
        L = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(2, int(L / 8))
        for i in range(n):
            tt = (i + 0.5 + (0.25 if k % 2 else 0)) / n
            px_, py_ = lp(a, b, tt)
            dr.point((int(px_), int(py_) + 1), fill=mix(roof_col, ROOF_DARK, 0.45))
            if r.random() < 0.4: dr.point((int(px_) + 1, int(py_) + 2), fill=mix(roof_col, ROOF_DARK, 0.35))
    dr.polygon([ip(A), ip(B), ip(C), ip(Dp)], outline=ROOF_DARK)
    dr.line([ip(Dp), ip(C)], fill=mix(roof_col, (255, 220, 170), 0.5), width=2)

def chimney(cx, yr, seed=0):
    r = random.Random(seed)
    yt = int(round(yr)) - 18; yb2 = int(round(yr)) + 7
    ddx, ddy = 7, 4
    dr.polygon([(cx - 2, yb2 - 2), (cx + 4, yb2 + 4), (cx + 6 + ddx, yb2 - ddy + 3), (cx - 2 + ddx, yb2 - ddy - 3)], fill=(96, 62, 44))
    # side
    dr.polygon([(cx + 6, yt), (cx + 6 + ddx, yt - ddy), (cx + 6 + ddx, yb2 - ddy), (cx + 6, yb2)], fill=(142, 84, 60), outline=(80, 42, 28))
    for yy in range(yt + 4, yb2, 4):
        dr.line([(cx + 7, yy), (cx + 5 + ddx, yy - ddy + 1)], fill=(104, 58, 40))
    # front
    dr.rectangle([cx - 6, yt, cx + 6, yb2], fill=(178, 108, 80), outline=(80, 42, 28))
    for yy in range(yt + 4, yb2, 4):
        dr.line([(cx - 5, yy), (cx + 5, yy)], fill=(208, 146, 116))
        for tx in (cx - 3 + (2 if (yy // 4) % 2 else 0), cx + 2 + (2 if (yy // 4) % 2 else 0)):
            dr.line([(tx, yy - 3), (tx, yy)], fill=(160, 94, 68))
    dr.line([(cx - 5, yt + 1), (cx - 5, yb2 - 1)], fill=(208, 146, 116))
    # top cap
    dr.polygon([(cx - 8, yt - 4), (cx + 8, yt - 4), (cx + 8 + ddx, yt - 4 - ddy), (cx - 8 + ddx, yt - 4 - ddy)], fill=(228, 206, 184), outline=(80, 42, 28))
    dr.rectangle([cx - 8, yt - 4, cx + 8, yt], fill=(212, 190, 166), outline=(80, 42, 28))
    dr.line([(cx - 7, yt - 3), (cx + 7, yt - 3)], fill=(240, 226, 206))

def house(x0, base, Wd, Hh, RH, dx, dy, wall, roof, gable, seed, side_win=True, chim=True, attic=True):
    r = random.Random(seed)
    side_wall = mix(wall, (255, 230, 190), 0.10)  # sunlit side
    sx = x0 + Wd
    # foundation
    dr.rectangle([x0 - 2, base - 7, sx + dx + 1, base + 2], fill=STONE, outline=STONE_D)
    rr = random.Random(seed + 3)
    for _ in range((Wd + dx) // 8):
        cxx = rr.randint(x0, sx + dx - 8); cyy = rr.randint(base - 5, base - 1)
        wst = rr.randint(5, 9)
        dr.rectangle([cxx, cyy - 2, cxx + wst, cyy + 1], fill=rr.choice([STONE_L, mix(STONE, STONE_D, 0.45), (176, 168, 154)]), outline=STONE_D)
    dr.line([(x0 - 2, base + 2), (sx + dx + 1, base + 2)], fill=STONE_D)
    # side face
    dr.polygon([(sx, base - 7), (sx, base - Hh), (sx + dx, base - Hh - dy), (sx + dx, base - 7 - dy)], fill=side_wall, outline=HOUT)
    yy = 10
    while yy < Hh - 4:
        dr.line([(sx + 1, base - yy), (sx + dx - 1, base - yy - dy)], fill=SEAM)
        dr.line([(sx + 1, base - yy + 1), (sx + dx - 1, base - yy - dy + 1)], fill=mix(side_wall, (255, 240, 210), 0.25))
        yy += 10
    dr.line([(sx + dx, base - 7 - dy), (sx + dx, base - Hh - dy)], fill=HOUT, width=2)
    if side_win:
        def sp(t, y): return (int(round(sx + dx * t)), int(round(base - 7 - y - dy * t)))
        t0, t1, ya, yb = 0.24, 0.78, 12, 32
        dr.polygon([sp(t0, ya - 3), sp(t1, ya - 3), sp(t1, yb + 3), sp(t0, yb + 3)], fill=(232, 206, 166), outline=HOUT)
        dr.polygon([sp(t0, ya), sp(t1, ya), sp(t1, yb), sp(t0, yb)], fill=FRAME, outline=HOUT)
        t0i, t1i = t0 + (t1 - t0) * 0.2, t1 - (t1 - t0) * 0.2
        dr.polygon([sp(t0i, ya + 3), sp(t1i, ya + 3), sp(t1i, yb - 3), sp(t0i, yb - 3)], fill=(128, 184, 224))
        dr.polygon([sp(t0i, (ya + yb) / 2 - 6), sp((t0i + t1i) / 2, (ya + yb) / 2 - 6), sp((t0i + t1i) / 2, yb - 4), sp(t0i, yb - 4)], fill=(170, 214, 240))
        tm = (t0 + t1) / 2; ym = (ya + yb) / 2
        dr.line([sp(tm, ya), sp(tm, yb)], fill=FRAME, width=2)
        dr.line([sp(t0, ym), sp(t1, ym)], fill=FRAME, width=2)
    # roof slope
    A = (sx, base - Hh); B = (sx + dx, base - Hh - dy)
    C = (x0 + Wd // 2 + dx, base - Hh - RH - dy); Dp = (x0 + Wd // 2, base - Hh - RH)
    roof_slope(A, B, C, Dp, roof, seed + 1)
    if chim:
        cx = x0 + int(Wd * 0.68)
        yr = (base - Hh) - RH + RH * ((cx - (x0 + Wd // 2)) / (Wd / 2.0))
        chimney(cx, yr, seed + 2)
    # gable planks
    apex_y = base - Hh - RH; gyb = base - Hh; midx = x0 + Wd // 2
    dr.polygon([(x0, gyb), (midx, apex_y), (x0 + Wd, gyb)], fill=gable)
    pw = 9
    for px in range(x0, x0 + Wd, pw):
        t = abs((px + pw / 2) - midx) / (Wd / 2.0)
        ytop = int(round(apex_y + (gyb - apex_y) * t))
        tone = r.uniform(-0.08, 0.08)
        col = mix(gable, (255, 236, 200) if tone > 0 else (60, 34, 14), abs(tone))
        dr.rectangle([px, ytop, min(px + pw - 1, x0 + Wd - 1), gyb], fill=col)
        dr.line([(px, ytop), (px, gyb)], fill=mix(col, (54, 30, 12), 0.36))
    dr.polygon([(x0, gyb), (midx, apex_y), (x0 + Wd, gyb)], outline=HOUT)
    if attic:
        acy = int(round(gyb - RH * 0.40))
        dr.rectangle([midx - 8, acy - 11, midx + 8, acy + 8], fill=(232, 206, 166), outline=HOUT)
        dr.rectangle([midx - 5, acy - 8, midx + 5, acy + 4], fill=FRAME, outline=HOUT)
        vgrad_rect(midx - 4, acy - 7, midx + 4, acy + 3, (176, 218, 242), (110, 168, 216))
        dr.line([(midx, acy - 7), (midx, acy + 3)], fill=FRAME)
        dr.line([(midx - 4, acy - 2), (midx + 4, acy - 2)], fill=FRAME)
        dr.rectangle([midx - 8, acy + 5, midx + 8, acy + 8], fill=(224, 204, 170), outline=HOUT)
        dr.polygon([(midx - 10, acy - 11), (midx, acy - 17), (midx + 10, acy - 11)], fill=(192, 148, 104), outline=HOUT)
    # left roof edge thickness
    dr.line([(x0, gyb), (midx, apex_y)], fill=(92, 58, 36), width=3)
    dr.line([(x0 + 1, gyb - 1), (midx - 1, apex_y + 2)], fill=mix(roof, (255, 220, 170), 0.25), width=1)
    # front wall
    log_wall(x0, gyb, x0 + Wd, base - 7, wall, seed + 4)
    dr.line([(x0, gyb), (x0, base - 7)], fill=HOUT, width=2)
    dr.line([(x0 + Wd, gyb), (x0 + Wd, base - 7)], fill=HOUT, width=2)
    # eave shadow on wall top
    dr.line([(x0 + 1, gyb + 1), (x0 + Wd - 1, gyb + 1)], fill=mix(wall, (40, 22, 8), 0.42), width=2)
    dr.line([(x0 - 2, gyb), (x0 + Wd + 2, gyb)], fill=(86, 54, 34), width=3)
    dr.line([(x0 - 2, gyb - 1), (x0 + Wd + 2, gyb - 1)], fill=mix(roof, (255, 220, 170), 0.3), width=1)
    # corner boards
    dr.rectangle([x0, gyb, x0 + 4, base - 7], fill=mix(wall, (255, 236, 200), 0.12), outline=HOUT)
    dr.rectangle([x0 + Wd - 4, gyb, x0 + Wd, base - 7], fill=mix(wall, (110, 70, 40), 0.25), outline=HOUT)

# ================= TREES =================
def spruce(cx, base, h, seed=0):
    r = random.Random(seed)
    dark, mid, light, hi = (30, 82, 60), (44, 106, 76), (64, 134, 92), (98, 166, 112)
    tw = max(3, int(h * 0.05))
    dr.rectangle([cx - tw // 2, base - 6, cx + tw // 2, base], fill=(96, 66, 44))
    dr.rectangle([cx, base - 6, cx + tw // 2, base], fill=(70, 46, 30))
    tiers = 5
    step = h * 0.155
    for i in range(tiers):
        yt = base - h + i * step
        yb = yt + h * 0.36
        hw = h * (0.10 + 0.082 * i)
        # jagged lower branches
        for k in range(5):
            bx = cx - hw + (2 * k + 1) * hw / 5
            dr.polygon([(bx - hw * 0.16, yb - 3), (bx + hw * 0.16, yb - 3), (bx, yb + max(3, h * 0.05))], fill=dark)
        dr.polygon([(cx, yt), (cx - hw, yb), (cx + hw, yb)], fill=dark)
        dr.polygon([(cx, yt), (cx - hw * 0.45, yb), (cx + hw * 0.62, yb)], fill=mid)
        dr.polygon([(cx, yt), (cx + hw * 0.15, yb), (cx + hw * 0.78, yb)], fill=light)
        dr.polygon([(cx, yt), (cx + hw * 0.20, yb), (cx + hw * 0.45, yb)], fill=hi)
        # needle texture
        for _ in range(6 + i * 3):
            tx = int(cx + r.uniform(-hw * 0.7, hw * 0.7)); ty = int(r.uniform(yt + 4, yb - 1))
            dr.point((tx, ty), fill=r.choice([dark, mid, light]))

def birch(cx, base, h, seed=0):
    r = random.Random(seed)
    dark, mid, light, hi = (52, 104, 60), (80, 142, 74), (116, 176, 94), (154, 204, 116)
    th = int(h * 0.60); tw = max(3, int(h * 0.05))
    for i in range(th):
        cur = tw if i > th * 0.35 else tw + 1
        col = (238, 236, 226) if i % 7 else (222, 220, 210)
        dr.line([(cx - cur // 2, base - th + i), (cx + cur // 2, base - th + i)], fill=col)
    dr.line([(cx + tw // 2, base - th), (cx + tw // 2, base)], fill=(186, 182, 170))
    for _ in range(9):
        yy = r.randint(base - th + 2, base - 3)
        dr.line([(cx - tw // 2, yy), (cx - tw // 2 + r.randint(1, tw), yy)], fill=(54, 48, 44))
    for _ in range(3):
        yy = r.randint(base - th + 6, base - th // 2)
        dr.rectangle([cx - tw // 2, yy, cx + tw // 2 - 1, yy + 1], fill=(60, 54, 48))
    # branches
    ty = base - th + 4
    for ang, ln in ((-0.9, 12), (-0.3, 10), (0.5, 12), (1.0, 9)):
        ex = int(cx + math.sin(ang) * ln); ey = int(ty - math.cos(ang) * ln)
        dr.line([(cx, ty), (ex, ey)], fill=(120, 108, 92))
    # canopy
    cy = base - int(h * 0.74); rad = h * 0.30
    blobs = []
    for _ in range(20):
        a = r.uniform(0, 2 * math.pi); d = r.uniform(0.1, 1.0) * rad
        blobs.append((cx + math.cos(a) * d * 1.05, cy + math.sin(a) * d * 0.82))
    for bx, by in blobs: dr.ellipse([bx - 12, by - 10, bx + 12, by + 10], fill=dark)
    for bx, by in blobs: dr.ellipse([bx - 10, by - 9, bx + 10, by + 8], fill=mid)
    for bx, by in blobs[::2]:
        bx2, by2 = bx + 3, by - 3
        dr.ellipse([bx2 - 8, by2 - 7, bx2 + 8, by2 + 6], fill=light)
    for bx, by in blobs[::3]:
        bx2, by2 = bx + 5, by - 5
        dr.ellipse([bx2 - 4, by2 - 4, bx2 + 4, by2 + 3], fill=hi)
    for _ in range(14):
        lx = int(cx + r.uniform(-rad, rad)); ly = int(cy + r.uniform(-rad * 0.7, rad * 0.7))
        dr.point((lx, ly), fill=r.choice([dark, light, hi]))

def bush(cx, by, rad, seed=0):
    r = random.Random(seed)
    dark, mid, light, hi = (58, 114, 58), (84, 146, 72), (118, 178, 94), (154, 206, 118)
    dr.ellipse([cx - rad, by - rad, cx + rad, by + 2], fill=dark)
    for _ in range(6):
        ox = r.randint(-rad + 2, rad - 2)
        dr.ellipse([cx + ox - 5, by - rad - 2, cx + ox + 5, by - rad // 3], fill=dark)
    dr.ellipse([cx - rad + 2, by - rad + 1, cx + rad - 4, by - 2], fill=mid)
    dr.ellipse([cx - rad + 4, by - rad + 2, cx - 1, by - rad // 2], fill=light)
    for _ in range(max(2, rad // 3)):
        ox = r.randint(-rad + 3, rad - 6)
        dr.ellipse([cx + ox, by - rad + 1, cx + ox + 4, by - rad + 6], fill=hi)
    if r.random() < 0.6:
        for _ in range(3):
            fx = r.randint(cx - rad + 2, cx + rad - 2); fy = r.randint(by - rad, by - 4)
            dr.point((fx, fy), fill=r.choice([(240, 110, 116), (250, 232, 120)]))

def flower(cx, by, kind=0, hgt=5):
    dr.line([(cx, by), (cx, by - hgt)], fill=(58, 118, 52))
    if hgt >= 6:
        dr.line([(cx, by - 2), (cx - 2, by - 4)], fill=(74, 136, 60))
        dr.line([(cx, by - 3), (cx + 2, by - 5)], fill=(74, 136, 60))
    ty = by - hgt
    if kind == 0:  # chamomile
        for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2), (-1, -1), (1, -1), (-1, 1), (1, 1)):
            dr.point((cx + dx, ty + dy), fill=(252, 250, 244))
        dr.point((cx, ty), fill=(250, 206, 70))
    elif kind == 1:  # buttercup
        dr.rectangle([cx - 1, ty - 1, cx + 1, ty + 1], fill=(252, 224, 84))
        dr.point((cx, ty), fill=(255, 248, 180))
    elif kind == 2:  # cornflower
        dr.rectangle([cx - 1, ty - 1, cx + 1, ty], fill=(112, 142, 236))
        dr.point((cx, ty - 1), fill=(176, 196, 250))
        dr.point((cx, ty), fill=(60, 80, 170))
    else:  # pink
        dr.point((cx - 1, ty), fill=(242, 142, 176)); dr.point((cx + 1, ty), fill=(242, 142, 176))
        dr.point((cx, ty - 1), fill=(246, 166, 192)); dr.point((cx, ty), fill=(230, 110, 150))

# ================= CHURCH =================
def draw_church(cx, base):
    WHITE = (242, 236, 222); WHITE_S = (212, 204, 186); WOUT = (126, 116, 98)
    GREEN = (58, 116, 82); GREEN_D = (40, 90, 62); GREEN_L = (86, 146, 106)
    GOLD = (238, 180, 56); GOLD_L = (255, 228, 136); GOLD_D = (188, 124, 30); GOUT = (116, 74, 20)
    WOOD = (108, 72, 46); WOOD_D = (68, 44, 26)
    BLUE = (108, 158, 204); BLUE_D = (70, 112, 156)
    # ground shadow
    dr.ellipse([cx - 42, base - 4, cx + 44, base + 5], fill=(86, 138, 62))
    # ---- main building
    mbx0, mbx1 = cx - 10, cx + 34
    top_m = base - 42
    dr.rectangle([mbx0, top_m, mbx1, base - 1], fill=WHITE, outline=WOUT)
    dr.rectangle([mbx1 - 9, top_m + 1, mbx1 - 1, base - 2], fill=WHITE_S)
    dr.rectangle([mbx0, top_m, mbx0 + 4, base - 1], fill=(230, 222, 204), outline=WOUT)
    dr.rectangle([mbx1 - 4, top_m, mbx1, base - 1], fill=WHITE_S, outline=WOUT)
    # cornice
    dr.rectangle([mbx0 - 3, top_m - 3, mbx1 + 3, top_m], fill=(226, 216, 196), outline=WOUT)
    dr.line([(mbx0 - 2, top_m - 2), (mbx1 + 2, top_m - 2)], fill=(250, 246, 234))
    # roof
    dr.polygon([(mbx0 - 6, top_m - 3), (mbx0 + 6, top_m - 19), (mbx1 - 6, top_m - 19), (mbx1 + 6, top_m - 3)], fill=GREEN, outline=GREEN_D)
    dr.line([(mbx0 + 6, top_m - 19), (mbx1 - 6, top_m - 19)], fill=GREEN_L, width=2)
    for t in (0.35, 0.7):
        yv = top_m - 18 + 14 * t
        dr.line([(int(mbx0 - 4 + 10 * t), int(yv)), (int(mbx1 + 4 - 10 * t), int(yv))], fill=mix(GREEN, (24, 60, 42), 0.35))
    # door arch
    dcx = cx + 13
    dr.rectangle([dcx - 10, base - 28, dcx + 10, base - 1], fill=(228, 220, 202), outline=WOUT)
    dr.pieslice([dcx - 8, base - 30, dcx + 8, base - 12], 180, 360, fill=WOOD, outline=WOOD_D)
    dr.rectangle([dcx - 8, base - 21, dcx + 8, base - 2], fill=WOOD, outline=WOOD_D)
    dr.line([(dcx, base - 27), (dcx, base - 2)], fill=WOOD_D)
    for xx in (dcx - 5, dcx + 3):
        dr.line([(xx, base - 18), (xx, base - 3)], fill=mix(WOOD, (200, 150, 100), 0.25))
    dr.pieslice([dcx - 5, base - 27, dcx + 5, base - 17], 180, 360, fill=mix(WOOD, (200, 150, 100), 0.18))
    dr.point((dcx + 3, base - 11), fill=(240, 206, 110))
    # arched side windows
    for wx in (cx - 4, cx + 27):
        dr.pieslice([wx - 4, base - 36, wx + 4, base - 28], 180, 360, fill=BLUE, outline=WOUT)
        dr.rectangle([wx - 4, base - 32, wx + 4, base - 16], fill=BLUE, outline=WOUT)
        dr.line([(wx, base - 35), (wx, base - 17)], fill=(210, 230, 244))
        dr.line([(wx - 3, base - 26), (wx + 3, base - 26)], fill=(210, 230, 244))
        dr.line([(wx - 4, base - 16), (wx + 4, base - 16)], fill=WOUT)
        dr.point((wx - 2, base - 33), fill=(180, 214, 240))
    # ---- bell tower (left)
    tbx0, tbx1 = cx - 36, cx - 16
    tbtop = base - 58
    dr.rectangle([tbx0 - 2, tbtop - 3, tbx1 + 2, tbtop], fill=(226, 216, 196), outline=WOUT)
    dr.rectangle([tbx0, tbtop, tbx1, base - 1], fill=WHITE, outline=WOUT)
    dr.rectangle([tbx1 - 6, tbtop + 1, tbx1 - 1, base - 2], fill=WHITE_S)
    dr.rectangle([tbx0, tbtop, tbx0 + 4, base - 1], fill=(230, 222, 204), outline=WOUT)
    bcx = (tbx0 + tbx1) // 2
    # belfry opening
    dr.pieslice([bcx - 6, tbtop + 8, bcx + 6, tbtop + 20], 180, 360, fill=BLUE_D, outline=WOUT)
    dr.rectangle([bcx - 6, tbtop + 14, bcx + 6, tbtop + 34], fill=BLUE_D, outline=WOUT)
    dr.pieslice([bcx - 4, tbtop + 10, bcx + 4, tbtop + 18], 180, 360, fill=(128, 172, 212))
    dr.rectangle([bcx - 4, tbtop + 14, bcx + 4, tbtop + 24], fill=(128, 172, 212))
    dr.rectangle([bcx - 2, tbtop + 22, bcx + 2, tbtop + 29], fill=(84, 62, 42))
    dr.ellipse([bcx - 2, tbtop + 26, bcx + 2, tbtop + 31], fill=(66, 48, 32))
    dr.line([(bcx - 6, tbtop + 34), (bcx + 6, tbtop + 34)], fill=(226, 216, 196), width=2)
    # tent roof
    dr.polygon([(tbx0 - 4, tbtop - 3), (bcx, tbtop - 31), (tbx1 + 4, tbtop - 3)], fill=GREEN, outline=GREEN_D)
    dr.line([(tbx0 - 4, tbtop - 3), (tbx1 + 4, tbtop - 3)], fill=GREEN_D, width=2)
    for t in (0.33, 0.62):
        half = int(10 * (1 - t)) + 2
        yv = tbtop - 3 - int(28 * t)
        dr.line([(bcx - half, yv), (bcx + half, yv)], fill=mix(GREEN, (24, 60, 42), 0.35))
    # gold cupola + cross on tower
    dr.ellipse([bcx - 5, tbtop - 38, bcx + 5, tbtop - 30], fill=GOLD, outline=GOUT)
    dr.ellipse([bcx - 3, tbtop - 37, bcx, tbtop - 33], fill=GOLD_L)
    dr.line([(bcx, tbtop - 52), (bcx, tbtop - 38)], fill=GOLD, width=2)
    dr.line([(bcx - 5, tbtop - 48), (bcx + 5, tbtop - 48)], fill=GOLD, width=2)
    dr.line([(bcx - 3, tbtop - 43), (bcx + 3, tbtop - 43)], fill=GOLD, width=1)
    dr.line([(bcx + 1, tbtop - 51), (bcx + 1, tbtop - 39)], fill=GOLD_D)
    # ---- drum under main dome
    drx0, drx1 = cx + 2, cx + 18
    drtop = base - 68
    dr.rectangle([drx0 - 2, drtop - 2, drx1 + 2, drtop + 1], fill=(226, 216, 196), outline=WOUT)
    dr.rectangle([drx0, drtop, drx1, top_m - 17], fill=WHITE, outline=WOUT)
    dr.rectangle([drx1 - 5, drtop + 1, drx1 - 1, top_m - 18], fill=WHITE_S)
    for wx in (cx + 6, cx + 10, cx + 14):
        dr.pieslice([wx - 2, drtop + 3, wx + 2, drtop + 8], 180, 360, fill=BLUE, outline=WOUT)
        dr.rectangle([wx - 2, drtop + 5, wx + 2, drtop + 12], fill=BLUE, outline=WOUT)
    # ---- main onion dome
    ocx = (drx0 + drx1) // 2
    neck_top = drtop - 2; neck_bot = drtop - 13
    dr.polygon([(ocx - 7, neck_top), (ocx + 7, neck_top), (ocx + 10, neck_bot), (ocx - 10, neck_bot)], fill=GOLD, outline=GOUT)
    dr.line([(ocx + 5, neck_top - 1), (ocx + 7, neck_bot + 1)], fill=GOLD_D)
    dbox = [ocx - 16, neck_bot - 31, ocx + 16, neck_bot + 3]
    dr.ellipse(dbox, fill=GOLD, outline=GOUT)
    # shading on dome
    dr.arc(dbox, 20, 110, fill=GOLD_D, width=4)
    dr.arc(dbox, 60, 170, fill=(214, 152, 40), width=3)
    dr.ellipse([ocx - 10, neck_bot - 25, ocx, neck_bot - 11], fill=GOLD_L)
    dr.ellipse([ocx - 7, neck_bot - 22, ocx - 3, neck_bot - 17], fill=(255, 246, 200))
    dr.line([(ocx - 12, neck_bot - 5), (ocx - 4, neck_bot - 15)], fill=mix(GOLD, (255, 240, 190), 0.55))
    # cross on dome
    ctop = neck_bot - 31 - 18
    dr.line([(ocx, ctop), (ocx, neck_bot - 32)], fill=GOLD, width=2)
    dr.line([(ocx, ctop + 1), (ocx, neck_bot - 33)], fill=GOLD_L)
    dr.line([(ocx - 6, ctop + 8), (ocx + 6, ctop + 8)], fill=GOLD, width=2)
    dr.line([(ocx - 4, ctop + 14), (ocx + 4, ctop + 14)], fill=GOLD, width=2)
    dr.point((ocx + 1, ctop + 2), fill=GOLD_D)

# ================= SCENE ASSEMBLY =================
# background trees
spruce(150, 206, 98, seed=1)
birch(364, 206, 92, seed=2)
bush(236, 208, 9, seed=3)

# church (sits slightly further back)
draw_church(264, 196)

# ---- houses (with contact shadows) ----
# R2
contact_shadow(272, 372, 207, 0.42)
house(280, 206, 70, 64, 32, 16, 10, (208, 160, 106), (150, 100, 70), (186, 140, 98), seed=20)
door(290, 160, 314, 206, seed=21)
window(322, 158, 344, 178, flowers=True, seed=22)

# L2
contact_shadow(152, 252, 207, 0.42)
house(158, 206, 70, 64, 32, 16, 10, (202, 154, 100), (132, 112, 90), (180, 134, 92), seed=30)
window(168, 158, 190, 178, flowers=True, seed=31)
door(200, 160, 224, 206, canopy=True, seed=32)

# L1 fish shop
contact_shadow(8, 150, 209, 0.45)
house(12, 208, 104, 82, 42, 24, 14, (212, 164, 110), (146, 98, 68), (190, 144, 100), seed=40)
door(26, 164, 52, 208, seed=41)
window(64, 158, 102, 190, architrave=True, goods=False, seed=42)
draw_sign(58, 132, "РЫБА", scale=3)

# R1 food shop
contact_shadow(360, 486, 209, 0.45)
house(366, 208, 104, 84, 44, 14, 8, (214, 166, 112), (142, 94, 66), (190, 144, 100), seed=50)
door(372, 164, 398, 208, seed=51)
window(404, 166, 434, 192, architrave=True, goods=True, seed=52)
draw_sign(418, 130, "ПРОДУКТЫ", scale=3, pad_x=6, pad_y=4)
# awning
ay0 = 156
for i in range(11):
    xa = 369 + i * 9
    c = (52, 132, 86) if i % 2 == 0 else (246, 244, 234)
    dr.rectangle([xa, ay0, xa + 8, ay0 + 8], fill=c)
    dr.polygon([(xa, ay0 + 8), (xa + 8, ay0 + 8), (xa + 4, ay0 + 12)], fill=c)
    if i % 2 == 0:
        dr.line([(xa + 1, ay0 + 8), (xa + 7, ay0 + 8)], fill=(36, 100, 64))
dr.line([(369, ay0), (467, ay0)], fill=(226, 222, 210), width=2)
dr.rectangle([371, ay0 + 13, 465, ay0 + 16], fill=(150, 112, 72))
dr.line([(371, ay0 + 17), (465, ay0 + 17)], fill=(120, 88, 54))

# ================= FENCE =================
def fence_base(x): return 214.0 + 2.0 * math.sin(x / 62.0 + 0.8) + 1.0 * math.sin(x / 20.0)
posts = list(range(4, W, 12))
# grazing shadow strip on grass under fence
for x in range(0, W):
    yb = int(round(fence_base(x)))
    dr.line([(x, yb + 1), (x, yb + 3)], fill=(74, 120, 52))
# rails far->near
for off, col in ((14, (200, 162, 112)), (8, (200, 162, 112))):
    pts = [(x, int(round(fence_base(x))) - off) for x in posts]
    for i in range(len(pts) - 1):
        dr.line([pts[i], pts[i + 1]], fill=col, width=3)
        dr.line([(pts[i][0], pts[i][1] + 1), (pts[i + 1][0], pts[i + 1][1] + 1)], fill=(150, 112, 70))
        dr.line([(pts[i][0], pts[i][1] - 1), (pts[i + 1][0], pts[i + 1][1] - 1)], fill=(232, 204, 158))
for x in posts:
    yb = int(round(fence_base(x)))
    top = yb - 22
    # post shadow to the left on grass
    dr.line([(x - 5, yb + 1), (x - 2, yb + 1)], fill=(70, 114, 50))
    dr.rectangle([x - 3, top, x + 3, yb], fill=(228, 196, 146))
    dr.polygon([(x - 3, top), (x, top - 4), (x + 3, top)], fill=(232, 202, 154), outline=(150, 112, 70))
    dr.line([(x - 2, top + 1), (x - 2, yb - 1)], fill=(246, 226, 184))
    dr.line([(x + 2, top + 1), (x + 2, yb - 1)], fill=(160, 120, 78))
    dr.line([(x + 3, top + 1), (x + 3, yb - 1)], fill=(120, 84, 52))
    dr.line([(x - 3, yb), (x + 3, yb)], fill=(120, 84, 52))
    dr.point((x - 1, top + 6), fill=(176, 134, 88))
    dr.point((x, top + 13), fill=(176, 134, 88))
    dr.point((x - 1, top + 17), fill=(176, 134, 88))
    # rail shadow on post
    dr.line([(x - 2, yb - 15), (x + 2, yb - 15)], fill=(150, 112, 70))
    dr.line([(x - 2, yb - 9), (x + 2, yb - 9)], fill=(150, 112, 70))

# ================= PROPS =================
def barrel(cx, by, h=18):
    wd = int(h * 0.68)
    dr.ellipse([cx - wd // 2 - 1, by - 2, cx + wd // 2 + 2, by + 2], fill=(74, 120, 52))
    dr.rectangle([cx - wd // 2, by - h, cx + wd // 2, by], fill=(152, 104, 64), outline=(84, 52, 28))
    dr.rectangle([cx + wd // 2 - 4, by - h + 1, cx + wd // 2 - 2, by - 1], fill=(182, 132, 84))
    dr.line([(cx - wd // 2 + 2, by - h + 1), (cx - wd // 2 + 2, by - 1)], fill=(118, 78, 46))
    dr.line([(cx, by - h + 1), (cx, by - 1)], fill=(118, 78, 46))
    dr.ellipse([cx - wd // 2, by - h - 3, cx + wd // 2, by - h + 3], fill=(182, 132, 84), outline=(84, 52, 28))
    dr.ellipse([cx - wd // 2 + 2, by - h - 1, cx + wd // 2 - 2, by - h + 1], fill=(206, 160, 110))
    for hy in (by - h + 3, by - h // 2, by - 4):
        dr.line([(cx - wd // 2, hy), (cx + wd // 2, hy)], fill=(104, 100, 96), width=2)
        dr.line([(cx - wd // 2, hy - 1), (cx + wd // 2, hy - 1)], fill=(152, 148, 142))

def crate(xl, yb, wd=18, h=15, produce=None, seed=0):
    r = random.Random(seed)
    dr.rectangle([xl + 2, yb - 1, xl + wd + 1, yb + 2], fill=(74, 120, 52))
    dr.rectangle([xl, yb - h, xl + wd, yb], fill=(190, 146, 92), outline=(92, 58, 30))
    dr.rectangle([xl + 2, yb - h + 3, xl + wd - 2, yb - h + 6], fill=(150, 108, 64))
    dr.rectangle([xl + 2, yb - 5, xl + wd - 2, yb - 3], fill=(150, 108, 64))
    dr.line([(xl + wd // 2, yb - h + 7), (xl + wd // 2, yb - 6)], fill=(140, 100, 60))
    dr.line([(xl + 2, yb - h + 1), (xl + wd - 2, yb - h + 1)], fill=(226, 190, 140))
    if produce:
        cols = produce
        for i in range(5):
            fx = xl + 3 + i * 3
            c = cols[i % len(cols)]
            dr.ellipse([fx - 2, yb - h - 3, fx + 2, yb - h + 1], fill=c, outline=mix(c, (30, 20, 10), 0.4))
            dr.point((fx, yb - h - 2), fill=mix(c, (255, 255, 255), 0.55))

def lamp_post(cx, by, h=56):
    dr.line([(cx - 5, by + 1), (cx - 2, by + 1)], fill=(70, 112, 50))
    dr.rectangle([cx - 2, by - h, cx + 2, by], fill=(98, 76, 56))
    dr.line([(cx - 1, by - h + 2), (cx - 1, by - 2)], fill=(138, 112, 84))
    dr.line([(cx + 2, by - h), (cx + 2, by)], fill=(62, 46, 32))
    dr.rectangle([cx - 5, by - 4, cx + 5, by], fill=(72, 54, 38))
    dr.rectangle([cx - 4, by - h - 3, cx + 4, by - h], fill=(62, 46, 32))
    dr.line([(cx, by - h - 2), (cx + 12, by - h - 2)], fill=(62, 46, 32), width=2)
    dr.line([(cx + 2, by - h - 4), (cx + 9, by - h - 2)], fill=(62, 46, 32))
    lx = cx + 12
    dr.line([(lx, by - h - 2), (lx, by - h + 2)], fill=(62, 46, 32))
    dr.polygon([(lx - 6, by - h + 2), (lx + 6, by - h + 2), (lx, by - h - 2)], fill=(62, 46, 32))
    dr.polygon([(lx - 4, by - h + 2), (lx + 4, by - h + 2), (lx + 5, by - h + 13), (lx - 5, by - h + 13)], fill=(255, 230, 146), outline=(72, 52, 34))
    dr.rectangle([lx - 2, by - h + 5, lx + 2, by - h + 10], fill=(255, 250, 220))
    dr.line([(lx - 5, by - h + 13), (lx + 5, by - h + 13)], fill=(72, 52, 34), width=2)
    dr.point((lx - 3, by - h + 4), fill=(255, 244, 190)); dr.point((lx + 3, by - h + 4), fill=(255, 244, 190))

def bench(xl, yb, wd=26):
    dr.ellipse([xl - 2, yb - 2, xl + wd + 3, yb + 2], fill=(74, 120, 52))
    for xx in (xl + 3, xl + wd - 5):
        dr.rectangle([xx, yb - 22, xx + 2, yb], fill=(122, 86, 52))
        dr.line([(xx + 2, yb - 22), (xx + 2, yb)], fill=(84, 56, 32))
    dr.rectangle([xl + 1, yb - 23, xl + wd - 1, yb - 19], fill=(176, 132, 82), outline=(92, 60, 32))
    dr.line([(xl + 2, yb - 22), (xl + wd - 2, yb - 22)], fill=(212, 170, 116))
    dr.line([(xl + 3, yb - 21), (xl + wd - 3, yb - 21)], fill=(122, 86, 52))
    dr.rectangle([xl, yb - 11, xl + wd, yb - 7], fill=(182, 138, 88), outline=(92, 60, 32))
    dr.line([(xl + 1, yb - 10), (xl + wd - 1, yb - 10)], fill=(218, 178, 124))

# props near shops / along the path
barrel(122, 219, 17)
barrel(108, 220, 15)
crate(330, 220, 18, 15, produce=[(224, 92, 70), (240, 176, 70), (110, 160, 84)], seed=1)
crate(351, 221, 16, 13, produce=[(232, 140, 70), (226, 96, 76)], seed=2)
bench(176, 220, 26)
lamp_post(252, 219, 54)

# foreground: bushes, flowers, right spruce
bush(20, 264, 12, seed=5)
bush(462, 264, 13, seed=6)
spruce(472, 246, 78, seed=9)
rf = random.Random(17)
for _ in range(26):
    fx = rf.randint(10, W - 12); fy = rf.randint(256, 268)
    if fx > 440: continue
    flower(fx, fy, rf.randrange(4), rf.choice([5, 6, 7]))
for _ in range(16):
    fx = rf.randint(6, W - 8); fy = rf.randint(236, 246)
    if near_edge(fx) - 3 < fy < near_edge(fx) + 5: continue
    tuft(fx, fy, 4, rf.sample(grass_cols, 3))

# ================= COLOUR GRADING =================
px = img.load()
for x in range(W):
    warm = x / (W - 1.0)
    for y in range(60, H):
        r0, g0, b0 = px[x, y]
        r0 = max(0, min(255, int(r0 + 7 * warm - 3 * (1 - warm))))
        b0 = max(0, min(255, int(b0 - 6 * warm + 4 * (1 - warm))))
        px[x, y] = (r0, g0, b0)

out_native = "odero-village-side-480x270.png"
out_big = "odero-village-side-1920x1080.png"
img.save(out_native)
img.resize((W * 4, H * 4), Image.NEAREST).save(out_big)
print("saved", out_native, out_big)
