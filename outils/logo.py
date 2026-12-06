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

# Couleurs (palette d'affiche, volontairement réduite)
PAPER = (243, 231, 211)   # fond crème
SUN = (232, 104, 74)      # grand disque corail
INK = (31, 42, 68)        # silhouette bleu nuit
WOOD = (181, 120, 74)     # poutre
WOOD_TOP = (211, 154, 104)
MOTION = (205, 178, 146)  # traits de mouvement, discrets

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

def limb(a, b, wa, wb, bulge=1.0, fill=INK):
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

# --- Fond : papier + grand soleil
circle(540, 440, 318, SUN)

# --- Poutre en bois
d.rounded_rectangle([S(96, 792), S(928, 846)], radius=10 * K, fill=WOOD)
d.rounded_rectangle([S(96, 792), S(928, 806)], radius=7 * K, fill=WOOD_TOP)
d.polygon([S(210, 846), S(186, 1024), S(226, 1024), S(246, 846)], fill=WOOD)
d.polygon([S(814, 846), S(838, 1024), S(798, 1024), S(778, 846)], fill=WOOD)

# --- Traits de mouvement derrière la jambe arrière
for p0, p1, p2 in [((120, 470), (160, 458), (198, 466)),
                   ((104, 520), (150, 512), (196, 520)),
                   ((128, 570), (162, 570), (192, 578))]:
    stroke(qcurve(p0, p1, p2, 20), 12, MOTION)

# --- Gymnaste en grand jeté (silhouette bleu nuit)
hip, waist, chest, neck = (515, 535), (530, 470), (548, 395), (566, 338)
# Jambes : avant tendue vers l'avant, arrière vers la gauche, pieds pointés
limb(hip, (700, 488), 92, 58, 1.06)        # cuisse avant
limb((700, 488), (842, 452), 58, 34)       # mollet avant
limb((842, 452), (905, 440), 32, 11)       # pied avant
limb(hip, (330, 556), 92, 58, 1.06)        # cuisse arrière
limb((330, 556), (190, 548), 58, 34)       # mollet arrière
limb((190, 548), (128, 560), 32, 11)       # pied arrière
# Buste : bassin, taille fine, poitrine, cou
limb(hip, waist, 104, 74)
limb(waist, chest, 74, 98)
limb(chest, neck, 70, 34)
# Bras : l'un vers l'avant-haut, l'autre ouvert vers l'arrière, mains
limb((578, 372), (668, 300), 34, 26)
limb((668, 300), (752, 238), 26, 20)
ellipse_rot(764, 229, 17, 12, -38, INK)
limb((530, 378), (448, 318), 34, 26)
limb((448, 318), (372, 286), 26, 20)
ellipse_rot(358, 281, 17, 12, 20, INK)
# Tête, chignon et queue de cheval qui vole
circle(586, 282, 50, INK)
circle(545, 258, 20, INK)  # chouchou
# queue de cheval : part de l'arrière de la tête et flotte vers l'arrière-bas
d.polygon([S(*p) for p in qcurve((540, 246), (488, 236), (452, 290)) + qcurve((452, 290), (496, 268), (548, 274))], fill=INK)
# Encolure du justaucorps (petit trait corail pour lire le buste)
stroke(qcurve((548, 352), (568, 366), (588, 354), 16), 7, SUN)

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
