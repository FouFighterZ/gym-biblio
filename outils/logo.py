# Dessine le logo de l app (icones 180, 192 et 512 px).
# Utilisation : python outils/logo.py icons   (demande Python + Pillow)
import sys, math
from PIL import Image, ImageDraw, ImageFilter

out = sys.argv[1]
S = 2048  # dessin en très grand, puis réduit (bords bien lisses)
k = S / 1024

# --- Fond : dégradé diagonal violet -> rose -> orange
stops = [(0.0, (112, 72, 232)), (0.55, (214, 51, 127)), (1.0, (247, 103, 7))]
def grad(t):
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0)
            return tuple(round(a + (b - a) * u) for a, b in zip(c0, c1))
    return stops[-1][1]
small = Image.new("RGB", (256, 256))
px = small.load()
for y in range(256):
    for x in range(256):
        px[x, y] = grad((x + y) / 510)
img = small.resize((S, S), Image.BICUBIC).convert("RGBA")

# --- Halo lumineux derrière la gymnaste
halo = Image.new("RGBA", (S, S), (0, 0, 0, 0))
ImageDraw.Draw(halo).ellipse([300 * k, 260 * k, 760 * k, 720 * k], fill=(255, 255, 255, 70))
img.alpha_composite(halo.filter(ImageFilter.GaussianBlur(90 * k)))

P = lambda x, y: (x * k, y * k)

# --- Ruban de gymnastique (courbe ondulée qui part de la main arrière)
rib = Image.new("RGBA", (S, S), (0, 0, 0, 0))
rd = ImageDraw.Draw(rib)
# ruban lisse : on "tamponne" des disques le long de la courbe
for i in range(1400):
    t = i / 1399
    x = 392 - 285 * t
    y = 228 + 560 * t + 75 * math.sin(t * 3 * math.pi)
    cx, cy = P(x, y)
    r = (13 - 5 * t) * k
    rd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 224, 102, 240))
img.alpha_composite(rib)

# --- Gymnaste (blanc) en grand écart sauté, bras levés
fig = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(fig)
W = 64 * k
def seg(a, b, w=W):
    a, b = P(*a), P(*b)
    d.line([a, b], fill="white", width=int(w))
    for p in (a, b):
        d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill="white")
hip, sh = (505, 590), (545, 420)
seg(hip, sh, 82 * k)                    # buste
seg(hip, (855, 478))                    # jambe avant, tendue
seg(hip, (165, 585))                    # jambe arrière, tendue
seg(sh, (745, 255), 46 * k)             # bras avant
seg(sh, (392, 228), 46 * k)             # bras arrière (tient le ruban)
hx, hy, hr = 560, 318, 54               # tête, entre les bras
d.ellipse([P(hx - hr, hy - hr)[0], P(hx - hr, hy - hr)[1], P(hx + hr, hy + hr)[0], P(hx + hr, hy + hr)[1]], fill="white")
img.alpha_composite(fig)

# --- Étoiles scintillantes
def sparkle(cx, cy, r, color=(255, 236, 153, 255)):
    st = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(st)
    pts = []
    for i in range(8):
        ang = i * math.pi / 4 - math.pi / 2
        rr = r if i % 2 == 0 else r * 0.28
        pts.append(P(cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    sd.polygon(pts, fill=color)
    img.alpha_composite(st)
sparkle(860, 205, 55)
sparkle(880, 335, 28)
sparkle(225, 400, 36)
sparkle(735, 760, 34, (255, 255, 255, 230))

final = img.convert("RGB")
for size in (180, 192, 512):
    final.resize((size, size), Image.LANCZOS).save(f"{out}/icon-{size}.png")

print("ok")
