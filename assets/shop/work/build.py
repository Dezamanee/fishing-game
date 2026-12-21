# -*- coding: utf-8 -*-
import os
from PIL import Image
from common import upscale
from room import make_room
from sprites import SPRITES

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, "..", "output"))
SPR = os.path.join(OUT, "sprites")
os.makedirs(SPR, exist_ok=True)

sprites = {name: fn() for name, fn in SPRITES.items()}

# --- отдельные спрайты
for name, im in sprites.items():
    im.save(os.path.join(SPR, name + ".png"))
    print(f"{name}.png  {im.width}x{im.height}")

# --- комната: вариант 1 (дверь закрыта) и вариант 2 (дверь открыта)
room = make_room(open_door=False)
room_open = make_room(open_door=True)
room.save(os.path.join(OUT, "fish-shop-room-320x180.png"))
upscale(room, 4).save(os.path.join(OUT, "fish-shop-room-x4-1280x720.png"))
room_open.save(os.path.join(OUT, "fish-shop-room-open-320x180.png"))
upscale(room_open, 4).save(os.path.join(OUT, "fish-shop-room-open-x4-1280x720.png"))

# --- лист мебели (упаковка по ширине 320)
names = sorted(sprites, key=lambda n: (-sprites[n].height, n))
pad = 8
width = 320
x = pad
y = pad
rowh = 0
pos = {}
for n in names:
    w, h = sprites[n].size
    if x + w + pad > width and x > pad:
        x = pad
        y += rowh + pad
        rowh = 0
    pos[n] = (x, y)
    x += w + pad
    rowh = max(rowh, h)
sheet_h = y + rowh + pad
sheet = Image.new("RGBA", (width, sheet_h), (0, 0, 0, 0))
for n in names:
    sheet.alpha_composite(sprites[n], pos[n])
sheet.save(os.path.join(OUT, "fish-shop-furniture-set.png"))
upscale(sheet, 3).save(os.path.join(OUT, "fish-shop-furniture-set-x3.png"))

# --- пример сборки
def compose(base_room=None, open_variant=False):
    from common import crescent_back, ground_shadow, warp_sprite
    import scene
    img = (base_room if base_room is not None else room).copy()
    # настенные и дверные элементы (вывеска висит только на закрытой двери)
    if not open_variant:
        img.alpha_composite(sprites["sign-fish"], (240, 30))
    img.alpha_composite(sprites["wall-shelf"], (139, 34))
    img.alpha_composite(sprites["drying-rail"], (162, 82))
    # половик лежит на полу в перспективе
    img = warp_sprite(img, sprites["rug"], [(94, 105), (152, 105), (164, 118), (82, 118)])
    # мягкие тени под мебелью (x0, x1, y_bottom, dpx)
    for (sx0, sx1, syb, sd) in [
        (285, 318, 122, 5), (0, 53, 132, 14), (0, 33, 180, 8), (123, 238, 175, 22),
        (31, 112, 176, 16), (168, 213, 179, 18), (36, 67, 179, 8), (252, 317, 178, 14),
        (214, 237, 179, 10),
    ]:
        img = ground_shadow(img, sx0, sx1, syb, sd, alpha=0.22)
    # округлые предметы
    img = crescent_back(img, sprites["barrel-empty"], 285, 80, 4, rim_top=8)
    img.alpha_composite(sprites["barrel-empty"], (285, 80))
    # мебель строится объёмными коробками (перед + верх + боковина к точке схода)
    img = scene.draw_cabinet(img)
    img.alpha_composite(sprites["table-lantern"], (15, 27))
    img = crescent_back(img, sprites["barrel-fish"], 0, 138, 6, rim_top=8)
    img.alpha_composite(sprites["barrel-fish"], (0, 138))
    img = scene.draw_fish_counter(img, sprites)
    # торговка стоит за стойкой спиной к зрителю: низ перекрывает стойка
    img.alpha_composite(sprites["merchant-back"], (58, 88))
    img = scene.draw_seller_counter(img, sprites)
    img = scene.draw_crate(img, sprites)
    img = crescent_back(img, sprites["basket-fish"], 36, 151, 6, rim_top=10)
    img.alpha_composite(sprites["basket-fish"], (36, 151))
    img = scene.draw_table(img)
    img = scene.draw_stool(img)
    return img

assembled = compose(room)
assembled.save(os.path.join(OUT, "fish-shop-assembled-320x180.png"))
upscale(assembled, 4).save(os.path.join(OUT, "fish-shop-assembled-x4-1280x720.png"))
assembled_open = compose(room_open, open_variant=True)
assembled_open.save(os.path.join(OUT, "fish-shop-assembled-open-320x180.png"))
upscale(assembled_open, 4).save(os.path.join(OUT, "fish-shop-assembled-open-x4-1280x720.png"))

# --- превью для просмотра
upscale(assembled, 3).save(os.path.join(HERE, "check_assembled.png"))
upscale(assembled_open, 3).save(os.path.join(HERE, "check_assembled_open.png"))
print("sheet:", sheet.size)
