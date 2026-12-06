# =====================================================================
# logo.py : dessine le logo de l'app (gymnaste en silhouette, salle de gym).
#
#   python outils/logo.py A           -> installe le modèle A dans icons/ (180, 192, 512 px)
#   python outils/logo.py --planche   -> propositions-logo/planche.png (tous les modèles côte à côte)
#
# Chaque modèle (POSES, plus bas) = une position de gymnastique décrite par
# ses articulations sur une grille de 1024 x 1024. Le dessin est fait en
# très grand puis réduit, avec un léger grain pour un aspect imprimé.
# =====================================================================
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# --- Couleurs : salle de gym
WALL = (203, 228, 242)    # mur bleu clair
LIGHT = (234, 245, 251)   # halo lumineux
FLOOR = (61, 124, 201)    # tapis bleu
SUEDE = (232, 208, 164)   # poutre (suédine)
SUEDE_DARK = (196, 166, 118)
METAL = (132, 144, 158)
METAL_DARK = (98, 108, 122)
BODY = (28, 30, 38)       # silhouette noire (corps et justaucorps)
PINK = (214, 51, 108)     # chouchou
SHINE = (255, 255, 255)   # brillants du justaucorps
MOTION = (255, 255, 255)  # traits de mouvement

K = 2  # facteur de suréchantillonnage

class Canvas:
    def __init__(self):
        self.img = Image.new("RGB", (1024 * K, 1024 * K), WALL)
        self.d = ImageDraw.Draw(self.img)

    def S(self, x, y):
        return (x * K, y * K)

    def circle(self, cx, cy, r, fill):
        self.d.ellipse([self.S(cx - r, cy - r), self.S(cx + r, cy + r)], fill=fill)

    def poly(self, pts, fill):
        self.d.polygon([self.S(*p) for p in pts], fill=fill)

    def limb(self, a, b, wa, wb, bulge=1.0, fill=BODY):
        """Membre effilé de a (largeur wa) à b (largeur wb), bouts arrondis, léger galbe."""
        ax, ay = a; bx, by = b
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        mx, my = ax + dx * 0.4, ay + dy * 0.4
        wm = (wa * 0.6 + wb * 0.4) * bulge
        off = lambda x, y, w, s: (x + nx * w / 2 * s, y + ny * w / 2 * s)
        side1 = qcurve(off(ax, ay, wa, 1), off(mx, my, wm, 1), off(bx, by, wb, 1))
        side2 = qcurve(off(bx, by, wb, -1), off(mx, my, wm, -1), off(ax, ay, wa, -1))
        self.poly(side1 + side2, fill)
        self.circle(ax, ay, wa / 2, fill)
        self.circle(bx, by, wb / 2, fill)

    def stroke(self, points, width, fill):
        self.d.line([self.S(*p) for p in points], fill=fill, width=int(width * K), joint="curve")
        for p in (points[0], points[-1]):
            self.circle(p[0], p[1], width / 2, fill)

    def ellipse_rot(self, cx, cy, rx, ry, angle, fill):
        a = math.radians(angle)
        pts = []
        for i in range(48):
            t = 2 * math.pi * i / 48
            x, y = rx * math.cos(t), ry * math.sin(t)
            pts.append((cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
        self.poly(pts, fill)


def qcurve(p0, p1, p2, n=40):
    """Points d'une courbe de Bézier quadratique."""
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])
            for t in (i / n for i in range(n + 1))]

def unit(v):
    L = math.hypot(*v) or 1
    return (v[0] / L, v[1] / L)


# --- Décor : halo, tapis, poutre (dessus à y = 748)
def scene(c, halo=(540, 440)):
    c.circle(halo[0], halo[1], 330, LIGHT)
    c.d.rectangle([c.S(0, 905), c.S(1024, 1024)], fill=FLOOR)
    for x in (250, 774):
        c.poly([(x - 15, 790), (x + 15, 790), (x + 19, 925), (x - 19, 925)], METAL)
        c.d.rounded_rectangle([c.S(x - 34, 782), c.S(x + 34, 800)], radius=5 * K, fill=METAL_DARK)
        c.d.rounded_rectangle([c.S(x - 88, 922), c.S(x + 88, 944)], radius=10 * K, fill=METAL_DARK)
    c.d.rounded_rectangle([c.S(60, 748), c.S(964, 790)], radius=14 * K, fill=SUEDE)
    c.d.rounded_rectangle([c.S(60, 778), c.S(964, 790)], radius=6 * K, fill=SUEDE_DARK)


# --- La gymnaste, à partir des articulations d'une position
def gymnast(c, p):
    w = p.get("widths", {"thigh": (74, 48), "calf": (48, 24), "foot": (24, 8), "hip": (96, 74)})
    for m in p.get("motion", []):
        c.stroke(qcurve(*m, 20), 12, MOTION)
    # Jambes : (départ, genou, cheville, pointe)
    for (start, knee, ankle, toe) in p["legs"]:
        c.limb(start, knee, *w["thigh"], 1.05)
        c.limb(knee, ankle, *w["calf"], 1.2)
        c.limb(ankle, toe, *w["foot"])
    # Buste : bassin, taille, poitrine, cou
    c.limb(p["hip"], p["waist"], *w["hip"])
    c.limb(p["waist"], p["chest"], 74, 98)
    c.limb(p["chest"], p["neck"], 64, 34)
    # Bras : (épaule, coude, poignet) + main dans le prolongement
    for (sh, el, wr) in p["arms"]:
        c.limb(sh, el, 34, 26)
        c.limb(el, wr, 26, 20)
        u = unit((wr[0] - el[0], wr[1] - el[1]))
        c.ellipse_rot(wr[0] + u[0] * 14, wr[1] + u[1] * 14, 18, 12, math.degrees(math.atan2(u[1], u[0])), BODY)
    # Tête, queue de cheval (vers "hair"), chouchou rose
    hx, hy = p["head"]
    r = p.get("head_r", 50)
    u = unit(p["hair"])
    n = (-u[1], u[0])
    L = p.get("hair_len", 100)
    # attache à l'arrière du crâne ; la queue s'épaissit puis retombe un peu (gravité)
    base = (hx + u[0] * r * 0.92, hy + u[1] * r * 0.92)
    g = p.get("hair_fall", 0.35)
    tip = (base[0] + u[0] * L, base[1] + u[1] * L + L * g)
    top = (base[0] + u[0] * L * 0.45 + n[0] * 26, base[1] + u[1] * L * 0.45 + n[1] * 26 - 6)
    bot = (base[0] + u[0] * L * 0.55 - n[0] * 26, base[1] + u[1] * L * 0.55 - n[1] * 26 + L * g * 0.4)
    c.circle(hx, hy, r, BODY)
    c.poly(qcurve((base[0] + n[0] * 14, base[1] + n[1] * 14), top, tip)
           + qcurve(tip, bot, (base[0] - n[0] * 14, base[1] - n[1] * 14)), BODY)
    c.circle(base[0], base[1], 14, PINK)
    # Brillants du justaucorps : en diagonale sur le buste
    wx, wy = p["waist"]; cx, cy = p["chest"]
    for i, t in enumerate((0.0, 0.25, 0.5, 0.75, 1.0)):
        c.circle(wx + (cx - wx) * t + (6 if i % 2 else -6), wy + (cy - wy) * t, 5 + i % 2, SHINE)


# --- Les modèles proposés (coordonnées sur 1024 x 1024 ; dessus de la poutre à y = 748)
POSES = {
    "A": {  # la silhouette de l'affiche : grand jeté, jambe avant qui monte
        "nom": "Grand jeté (silhouette de l'affiche)",
        "hip": (515, 535), "waist": (530, 470), "chest": (548, 395), "neck": (566, 338),
        "head": (586, 282), "hair": (-0.85, 0.2),
        "widths": {"thigh": (92, 58), "calf": (58, 34), "foot": (32, 11), "hip": (104, 74)},
        "legs": [((515, 535), (700, 488), (842, 452), (905, 440)),
                 ((515, 535), (330, 556), (190, 548), (128, 560))],
        "arms": [((578, 372), (668, 300), (752, 238)), ((530, 378), (448, 318), (372, 286))],
        "motion": [((120, 470), (160, 458), (198, 466)), ((104, 520), (150, 512), (196, 520)), ((128, 610), (162, 608), (192, 614))],
    },
    "B": {  # grand écart horizontal
        "nom": "Grand écart sauté",
        "hip": (515, 540), "waist": (530, 470), "chest": (548, 395), "neck": (566, 338),
        "head": (586, 282), "hair": (-0.85, 0.2),
        "legs": [((540, 524), (700, 510), (846, 492), (908, 484)),
                 ((494, 528), (336, 526), (188, 516), (126, 508))],
        "arms": [((578, 372), (668, 300), (742, 245)), ((530, 378), (448, 318), (384, 291))],
        "motion": [((34, 476), (64, 470), (94, 476)), ((24, 512), (58, 508), (92, 514)), ((38, 548), (64, 546), (90, 552))],
    },
    "C": {  # arabesque, debout sur la poutre
        "nom": "Arabesque sur la poutre", "halo": (520, 430),
        "hip": (515, 515), "waist": (528, 448), "chest": (552, 378), "neck": (572, 324),
        "head": (594, 274), "hair": (-0.75, 0.66),
        "legs": [((518, 520), (522, 628), (524, 724), (566, 742)),
                 ((506, 514), (362, 484), (222, 452), (162, 438))],
        "arms": [((580, 358), (664, 322), (748, 290)), ((536, 362), (468, 312), (410, 260))],
    },
    "D": {  # appui tendu renversé (ATR) écart sur la poutre
        "nom": "ATR écart sur la poutre", "halo": (520, 450),
        "hip": (524, 440), "waist": (522, 510), "chest": (520, 580), "neck": (548, 632),
        "head": (580, 678), "head_r": 40, "hair": (0.75, 0.66), "hair_len": 40, "hair_fall": 0.1,
        "legs": [((532, 436), (626, 350), (708, 260), (744, 224)),
                 ((514, 438), (420, 352), (338, 268), (302, 234))],
        "arms": [((510, 606), (508, 664), (506, 716)), ((526, 606), (526, 664), (526, 716))],
    },
    "E": {  # saut extension, bras en V
        "nom": "Saut extension, bras en V", "halo": (520, 420),
        "hip": (520, 520), "waist": (520, 455), "chest": (524, 385), "neck": (530, 330),
        "head": (538, 280), "hair": (-0.98, -0.2), "hair_len": 80, "hair_fall": 0.6,
        "legs": [((512, 526), (512, 606), (514, 680), (520, 716)),
                 ((528, 526), (530, 606), (532, 680), (540, 716))],
        "arms": [((546, 362), (606, 282), (654, 204)), ((506, 362), (452, 284), (406, 208))],
    },
    "F": {  # saut groupé
        "nom": "Saut groupé", "halo": (530, 440),
        "hip": (510, 560), "waist": (512, 488), "chest": (526, 412), "neck": (542, 356),
        "head": (560, 304), "hair": (-0.95, 0.1),
        "legs": [((518, 556), (642, 492), (662, 600), (700, 630)),
                 ((508, 562), (628, 506), (648, 614), (686, 644))],
        "arms": [((556, 388), (618, 448), (652, 520)), ((540, 392), (600, 456), (634, 528))],
        "motion": [((380, 470), (412, 462), (440, 468)), ((364, 520), (402, 514), (436, 520)), ((382, 570), (410, 568), (436, 574))],
    },
}


def render(key):
    p = POSES[key]
    c = Canvas()
    scene(c, p.get("halo", (540, 440)))
    gymnast(c, p)
    random.seed(7)
    noise = Image.effect_noise(c.img.size, 22).convert("L").filter(ImageFilter.GaussianBlur(0.8))
    return Image.blend(c.img, Image.merge("RGB", (noise, noise, noise)), 0.06)


def planche(path):
    """Tous les modèles côte à côte, avec leur lettre et leur nom."""
    keys = list(POSES)
    tile, pad, label = 420, 30, 70
    cols = 3
    rows = math.ceil(len(keys) / cols)
    sheet = Image.new("RGB", (cols * (tile + pad) + pad, rows * (tile + label + pad) + pad), (250, 250, 252))
    dr = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("arialbd.ttf", 30)
        small = ImageFont.truetype("arial.ttf", 22)
    except OSError:
        font = small = ImageFont.load_default()
    for i, key in enumerate(keys):
        x = pad + (i % cols) * (tile + pad)
        y = pad + (i // cols) * (tile + label + pad)
        icon = render(key).resize((tile, tile), Image.LANCZOS)
        sheet.paste(icon, (x, y))
        dr.text((x, y + tile + 10), f"Modèle {key}", fill=(30, 30, 40), font=font)
        dr.text((x, y + tile + 44), POSES[key]["nom"], fill=(90, 95, 110), font=small)
    sheet.save(path)


if __name__ == "__main__":
    arg = sys.argv[1] if len(sys.argv) > 1 else "A"
    if arg == "--planche":
        out = os.path.join(ROOT, "propositions-logo")
        os.makedirs(out, exist_ok=True)
        planche(os.path.join(out, "planche.png"))
        for key in POSES:
            render(key).resize((512, 512), Image.LANCZOS).save(os.path.join(out, f"modele-{key}.png"))
        print("planche ok")
    else:
        final = render(arg.upper())
        for size in (180, 192, 512):
            final.resize((size, size), Image.LANCZOS).save(os.path.join(ROOT, "icons", f"icon-{size}.png"))
        print("icônes installées : modèle", arg.upper())
