# =====================================================================
# logo.py : dessine le logo de l'app (style affiche sportive dessinée).
#
#   python outils/logo.py            -> écrit icons/icon-180.png, icon-192.png, icon-512.png
#   python outils/logo.py <dossier>  -> écrit les icônes (et preview.png) dans <dossier>
#
# Tout est dessiné avec Pillow à partir de formes simples (cercles, membres
# effilés, courbes), en très grand puis réduit, avec un léger grain "papier".
# Les coordonnées sont sur une grille de 1024 x 1024.
# =====================================================================
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# Couleurs : ambiance salle de gym (mur bleu clair, tapis bleu, justaucorps rose)
PAPER = (203, 228, 242)   # mur bleu clair (fond)
LIGHT = (234, 245, 251)   # halo lumineux derrière la gymnaste
FLOOR = (61, 124, 201)    # tapis bleu
SUEDE = (232, 208, 164)   # dessus de poutre (suédine beige)
SUEDE_DARK = (196, 166, 118)
METAL = (132, 144, 158)   # pieds de la poutre
METAL_DARK = (98, 108, 122)
BODY = (28, 30, 38)       # silhouette noire (corps, tête, cheveux)
LEO = BODY                # justaucorps : noir aussi (silhouette complète)
TRIM = (234, 245, 251)    # liseré clair qui dessine la coupe du justaucorps
PINK = (214, 51, 108)     # chouchou rose (seule touche de couleur)
SHINE = (255, 255, 255)   # brillants du justaucorps
MOTION = (255, 255, 255)  # traits de mouvement

K = 2  # dessin à 2048 px, réduit ensuite (bords lisses)
img = Image.new("RGB", (1024 * K, 1024 * K), PAPER)
d = ImageDraw.Draw(img)
S = lambda x, y: (x * K, y * K)

def circle(cx, cy, r, fill):
    d.ellipse([S(cx - r, cy - r), S(cx + r, cy + r)], fill=fill)

def qcurve(p0, p1, p2, n=40):
    """Points d'une courbe de Bézier quadratique."""
    pts = []
    for i in range(n + 1):
        t = i / n
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]
        pts.append((x, y))
    return pts

def limb(a, b, wa, wb, bulge=1.0, fill=LEO):
    """Membre effilé de a (largeur wa) à b (largeur wb), bouts arrondis, léger galbe."""
    ax, ay = a; bx, by = b
    dx, dy = bx - ax, by - ay
    L = math.hypot(dx, dy)
    nx, ny = -dy / L, dx / L
    mx, my = ax + dx * 0.4, ay + dy * 0.4
    wm = (wa * 0.6 + wb * 0.4) * bulge
    off = lambda x, y, w, s: (x + nx * w / 2 * s, y + ny * w / 2 * s)
    side1 = qcurve(off(ax, ay, wa, 1), off(mx, my, wm, 1), off(bx, by, wb, 1))
    side2 = qcurve(off(bx, by, wb, -1), off(mx, my, wm, -1), off(ax, ay, wa, -1))
    d.polygon([S(*p) for p in side1 + side2], fill=fill)
    circle(ax, ay, wa / 2, fill)
    circle(bx, by, wb / 2, fill)

def stroke(points, width, fill):
    pts = [S(*p) for p in points]
    d.line(pts, fill=fill, width=int(width * K), joint="curve")
    for p in (points[0], points[-1]):
        circle(p[0], p[1], width / 2, fill)

def ellipse_rot(cx, cy, rx, ry, angle, fill):
    pts = []
    a = math.radians(angle)
    for i in range(48):
        t = 2 * math.pi * i / 48
        x, y = rx * math.cos(t), ry * math.sin(t)
        pts.append(S(cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
    d.polygon(pts, fill=fill)

# --- Décor : halo lumineux, tapis au sol
circle(540, 440, 330, LIGHT)
d.rectangle([S(0, 905), S(1024, 1024)], fill=FLOOR)

# --- Poutre : longue barre fine en suédine, sur deux pieds métalliques à large base
for x in (250, 774):
    d.polygon([S(x - 15, 790), S(x + 15, 790), S(x + 19, 925), S(x - 19, 925)], fill=METAL)   # montant
    d.rounded_rectangle([S(x - 34, 782), S(x + 34, 800)], radius=5 * K, fill=METAL_DARK)      # support sous la poutre
    d.rounded_rectangle([S(x - 88, 922), S(x + 88, 944)], radius=10 * K, fill=METAL_DARK)     # pied au sol
d.rounded_rectangle([S(60, 748), S(964, 790)], radius=14 * K, fill=SUEDE)
d.rounded_rectangle([S(60, 778), S(964, 790)], radius=6 * K, fill=SUEDE_DARK)

# --- Traits de mouvement derrière le pied arrière
for p0, p1, p2 in [((34, 476), (64, 470), (94, 476)),
                   ((24, 512), (58, 508), (92, 514)),
                   ((38, 548), (64, 546), (90, 552))]:
    stroke(qcurve(p0, p1, p2, 20), 12, MOTION)

# --- Gymnaste en grand jeté : silhouette noire, justaucorps rose
hip, waist, chest, neck = (515, 540), (530, 470), (548, 395), (566, 338)
# Jambes en grand écart : le bassin au plus bas, les deux jambes remontent un peu,
# genoux tendus, mollets galbés, pieds pointés
limb((540, 524), (700, 510), 70, 46, 1.04, BODY)   # cuisse avant
limb((700, 510), (846, 492), 46, 24, 1.22, BODY)   # mollet avant (galbé sous le genou)
limb((846, 492), (908, 484), 24, 8, 1.0, BODY)     # pied avant
limb((494, 528), (336, 526), 70, 46, 1.04, BODY)   # cuisse arrière
limb((336, 526), (188, 516), 46, 24, 1.22, BODY)   # mollet arrière
limb((188, 516), (126, 508), 24, 8, 1.0, BODY)     # pied arrière
# Cou, puis justaucorps : buste
limb(chest, neck, 60, 34, 1.0, BODY)
limb(waist, chest, 76, 98, 1.0, LEO)
# Bas du justaucorps : coupe échancrée qui suit le haut des cuisses
d.polygon([S(*p) for p in [(492, 466)] + qcurve((486, 500), (478, 522), (470, 532), 12)
           + qcurve((470, 532), (494, 540), (516, 550), 12) + qcurve((516, 550), (538, 538), (562, 528), 12)
           + qcurve((562, 528), (566, 496), (568, 470), 12)], fill=LEO)
# Bras : manches longues du justaucorps, mains en silhouette
limb((578, 372), (668, 300), 34, 26, 1.0, LEO)
limb((668, 300), (742, 245), 26, 20, 1.0, LEO)
ellipse_rot(760, 232, 18, 12, -38, BODY)
limb((530, 378), (448, 318), 34, 26, 1.0, LEO)
limb((448, 318), (384, 291), 26, 20, 1.0, LEO)
ellipse_rot(366, 284, 18, 12, 20, BODY)
# Liseré du justaucorps : coupe échancrée sur les hanches et poignets des manches
stroke(qcurve((512, 544), (536, 530), (552, 494), 16), 6, TRIM)  # coupe échancrée (vue de côté)
def cuff(a, b, half=13):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L, dx / L
    stroke([(b[0] + nx * half, b[1] + ny * half), (b[0] - nx * half, b[1] - ny * half)], 5, TRIM)
cuff((668, 300), (738, 248))
cuff((448, 318), (390, 293))
# Brillants sur le justaucorps (diagonale)
for (x, y, r) in [(516, 470, 5), (527, 452, 6), (538, 434, 5), (549, 417, 6), (560, 400, 5)]:
    circle(x, y, r, SHINE)
# Tête en silhouette, queue de cheval et chouchou rose
circle(586, 282, 50, BODY)
d.polygon([S(*p) for p in qcurve((540, 246), (488, 236), (452, 290)) + qcurve((452, 290), (496, 268), (548, 274))], fill=BODY)
circle(543, 258, 17, PINK)

def paper_grain(im):
    """Grain léger, comme une affiche imprimée."""
    random.seed(7)
    noise = Image.effect_noise(im.size, 22).convert("L").filter(ImageFilter.GaussianBlur(0.8))
    grain = Image.merge("RGB", (noise, noise, noise))
    return Image.blend(im, grain, 0.06)

if __name__ == "__main__":
    out_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "icons")
    final = paper_grain(img)
    for size in (180, 192, 512):
        final.resize((size, size), Image.LANCZOS).save(os.path.join(out_dir, f"icon-{size}.png"))
    if len(sys.argv) > 1:
        final.resize((512, 512), Image.LANCZOS).save(os.path.join(out_dir, "preview.png"))
    print("ok")
