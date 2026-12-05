"""Bande-son de l'intro en pâte à modeler (vidéo de 19,8 s), calée À LA MILLISECONDE sur sa chronologie
(src/intro/temps.ts et timeline.ts : formules recopiées ici, à reprendre s'ils changent).

    python3 web/scripts/sons/intro.py <dossier des lots Woosh> <dossier de sortie>

05/12, retours sur la 1re version : « un souffle permanent comme un courant d'air », « on doit identifier distinctement
la Terre qui arrive », impact « pas assez puissant », « manque de synchro », « inspire-toi des films d'animation ».
Donc : aucun fond continu (le silence fait partie du son) ; la chute s'entend (sifflet ou grondement qui grossit avec
la vitesse, coupé 50 ms avant le coup) ; l'impact en quatre couches (choc, pâte écrasée, grave, poussière) ; le
rebond et l'ondulation de la pâte suivent la courbe d'écrasement du code ; chaque lettre sonne quand elle atteint sa
taille (et non quand elle part), avec une hauteur qui monte de lettre en lettre."""
import json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path.home() / '.claude/skills/sons-de-jeu/scripts'))
from synthe import superpose, SR  # noqa: E402
from mixage import lire, attaque, attaques, couper, transposer, master, ecrire, fondu  # noqa: E402
from souffle import passage, montee, balaye, bruit_rose  # noqa: E402
from cartoon import sifflet_chute, boum, grondement, boing  # noqa: E402

LOTS, OUT = Path(sys.argv[1]), Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
CHOIX = json.loads((Path(__file__).parent / 'choix.json').read_text())
FIN = 19.8

# ---------- la chronologie (src/intro/temps.ts, timeline.ts) ----------
CHUTE, D_CHUTE = 1.2, 2.4; T_SOL = CHUTE + D_CHUTE            # la Terre touche le sol à 3,600
DEZOOM1 = 5.8
LETTRES, D_LETTRE = 6.4, 0.45                                  # + 0,09·i, 8 lettres
REZOOM, D_REZOOM = 8.8, 2.0
T_POINT, D_POINT = 10.8, 0.42; T_BILLE = T_POINT + D_POINT     # la bille se pose sur Paris à 11,220
T_FRONTIERE, D_FRONTIERE = 11.5, 1.5
T_DRAPEAU = 13.0
BULLES_APPARAIT = (11.1, 11.8, 13.3); BULLES_RETOURNE = (14.0, 14.3, 14.6)
RETRAIT = 16.2
DEZOOM2 = 16.4
T_TITRE = 17.0 + 0.5                                           # ACCUEIL + 0,5, + 0,09·i


def ecart_impact(w):
    """timeline.ts ecartImpact : sy − 1 après l'impact (0,12 au contact, écrasé à −0,107 à +0,177 s, ondule à 1,8 Hz)."""
    om = 2 * np.pi * 1.8; b = (3 * 0.12 - 2.0) / om
    return np.exp(-3 * w) * (0.12 * np.cos(om * w) + b * np.sin(om * w))


def rebond(x, k=2.2):
    x = np.clip(x, 0, 1) - 1; return 1 + (k + 1) * x ** 3 + k * x ** 2


def elan(x):
    """home.css cubic-bezier(.25, .46, .45, 1.54) (l'élan des lettres du titre)."""
    s = np.linspace(0, 1, 4001); cx, bx = 0.75, 3 * (0.45 - 0.25) - 0.75; ax = 1 - cx - bx
    cy, by = 1.38, 3 * (1.54 - 0.46) - 1.38; ay = 1 - cy - by
    X = ((ax * s + bx) * s + cx) * s; Y = ((ay * s + by) * s + cy) * s
    return np.interp(x, X, Y)


def a_taille(f, duree):
    """Instant (s) où une animation d'échelle 0 → 1 (avec dépassement) atteint sa taille : c'est là que le pop sonne."""
    p = np.linspace(0, 1, 2001); return float(p[np.argmax(f(p) >= 1)] * duree)


A_TAILLE_LOGO, A_TAILLE_TITRE = a_taille(rebond, D_LETTRE), a_taille(elan, D_LETTRE)


def bruit(cle: str, i: int = 0, avant: float = 0.004, seuil: float = -24) -> np.ndarray:
    e = CHOIX[cle][i % len(CHOIX[cle])]
    x = lire(str(LOTS / e[0]))
    if len(e) > 2: a = attaques(x)[e[2]]; avant = max(avant, 0.012)
    else: a = attaque(x, seuil)
    return couper(x, max(0, a - avant), a + e[1], entree=0.001, sortie=min(0.08, e[1] / 3))


def arrivee_grondement(duree: float, graine: int = 0) -> np.ndarray:
    """Un gros objet qui fonce vers nous : grondement grave + souffle dont la fréquence et le volume suivent la vitesse
    de la chute (position en v³ → vitesse en v²)."""
    n = int(SR * duree); u = np.arange(n) / n; vit = u ** 2
    fc = 140 + 1300 * vit ** 1.2
    x = balaye(bruit_rose(duree, graine), fc, 0.9, ordre=2)
    x += 0.6 * balaye(bruit_rose(duree, graine + 1), fc * 0.35, 1.2, ordre=2)
    return (x * (0.05 + vit ** 1.3) * np.clip(u / 0.05, 0, 1)).astype(np.float32)


def bande(style: int) -> np.ndarray:
    """1 « film d'animation » : la Terre arrive en grondant, s'écrase, la pâte tremble (pas de sifflet).
    2 « cartoon » : la même, mais elle tombe en sifflant et rebondit avec un boing qui suit l'écrasement."""
    c = []
    SILENCE = 0.05                                              # le temps de silence avant le coup
    # ----- 1,2 → 3,6 : la Terre tombe (lente, puis de plus en plus vite) -----
    if style == 1:
        c.append((arrivee_grondement(D_CHUTE - SILENCE, 3), CHUTE, -6))
        # un vrai grondement qui grossit (Woosh) : on garde les 2,35 s qui finissent sur sa crête, coupées avant le coup
        m = lire(str(LOTS / CHOIX['meteore'][0][0])); fin_m = int(SR * 4.84); d = int(SR * (D_CHUTE - SILENCE))
        u = np.arange(d) / d
        c.append(((m[fin_m - d:fin_m] * (0.08 + 0.92 * u ** 2.5)).astype(np.float32), CHUTE, -4))   # de loin, puis tout près
    else:
        s = sifflet_chute(D_CHUTE - SILENCE, f_haut=1600, f_bas=420, courbe=lambda u: u ** 3, graine=3)
        u = np.arange(len(s)) / len(s)
        c.append(((s * (0.3 + 0.7 * u ** 2)).astype(np.float32), CHUTE, -7))                         # il se rapproche
        c.append((arrivee_grondement(D_CHUTE - SILENCE, 3), CHUTE, -12))
    # ----- 3,600 : l'impact, en quatre couches -----
    c.append((fondu(bruit('impact', 0, seuil=-10), 0, 0.9), T_SOL - 0.003, 0))       # le choc, et sa queue qui s'éteint
    c.append((bruit('ecrase', 0, seuil=-10), T_SOL - 0.002, -3))                     # la pâte qui s'écrase
    c.append((boum(1.2, f0=110, f1=42, sature=3.0), T_SOL, -2))                      # le grave
    c.append((grondement(1.6, 260, graine=5), T_SOL + 0.01, -10))                    # la poussière, le sol
    # ----- 3,6 → 5,2 : petit saut (sommet 3,795, retombe 4,020) et ondulation à 1,8 Hz -----
    c.append((transposer(bruit('ecrase', 1, seuil=-10), 3), 4.020 - 0.003, -12))
    ondule = lambda t: ecart_impact(t) / 0.12
    if style == 1:
        g = bruit('gelee', 0); n = min(len(g), int(SR * 1.6)); t = np.arange(n) / SR
        c.append(((g[:n] * np.abs(ondule(t)) ** 0.7).astype(np.float32), T_SOL + 0.02, -6))
    else:
        c.append((boing(1.6, ondule, f=105, profondeur=0.3, timbre=0.6), T_SOL + 0.005, -7))
    # ----- 5,8 : la Terre recule et devient le « o » -----
    c.append((fondu(passage(1.6, centre=0.35, f_bas=300, f_haut=1600, proche=0.5, vitesse=0.06, graine=6), 0.3, 0.3), DEZOOM1 - 0.1, -14))
    # ----- les 8 lettres : chacune sonne quand elle atteint sa taille ; la hauteur monte de lettre en lettre -----
    c.append((bruit('baguette', 0), LETTRES - 0.05, -14))                            # le « C » arrive de la gauche
    for i in range(8):
        c.append((transposer(bruit('pop', i), -2 + 0.8 * i), LETTRES + 0.09 * i + A_TAILLE_LOGO - 0.004, -10))
    # ----- 8,8 : les lettres s'envolent, plongée vers la France -----
    c.append((bruit('baguette', 1), REZOOM, -12))
    c.append((fondu(montee(D_REZOOM - 0.2, 350, 2400, graine=7), 0.2, 0.25), REZOOM + 0.05, -15))
    # ----- 10,8 → 11,22 : la bille rouge tombe sur Paris, s'écrase, tremble à 2,6 Hz -----
    if style == 2:
        c.append((sifflet_chute(D_POINT - 0.03, f_haut=2400, f_bas=1100, courbe=lambda u: u ** 2, graine=8), T_POINT, -18))
    c.append((bruit('plop', 0), T_BILLE - 0.004, -4))
    tremble = lambda t: np.exp(-5.5 * t) * np.sin(2 * np.pi * 2.6 * t) * 2.2
    c.append((boing(0.9, tremble, f=260, profondeur=0.25, timbre=0.3), T_BILLE + 0.01, -20 if style == 1 else -14))
    # ----- les bulles des questions apparaissent -----
    for i, t in enumerate(BULLES_APPARAIT): c.append((transposer(bruit('pop', 8 + i), 1 + i), t + 0.1, -14))
    # ----- 11,5 → 13,0 : la frontière se déroule (vite puis lentement : 1 − (1 − u)³, vitesse en (1 − u)²) -----
    roule = bruit('roule', 0); n = min(len(roule), int(SR * D_FRONTIERE)); t = np.arange(n) / SR
    c.append(((roule[:n] * (1 - t / D_FRONTIERE) ** 2).astype(np.float32), T_FRONTIERE, -9))
    # ----- 13,0 : le drapeau jaillit (plein à 13,45) -----
    c.append((bruit('fwip', 0), T_DRAPEAU + 0.03, -8))
    # ----- les bulles se retournent -----
    for i, t in enumerate(BULLES_RETOURNE): c.append((bruit('retourne', i), t + 0.05, -10))
    # ----- 16,2 : tout se range ; 16,4 : second recul vers le titre -----
    c.append((bruit('baguette', 0), RETRAIT, -16))
    c.append((fondu(passage(2.2, centre=0.45, f_bas=280, f_haut=1400, proche=0.6, vitesse=0.05, graine=9), 0.4, 0.4), DEZOOM2 - 0.3, -16))
    # ----- les lettres du titre -----
    for i in range(8):
        c.append((transposer(bruit('pop', 3 + i), -1 + 0.8 * i), T_TITRE + 0.09 * i + A_TAILLE_TITRE - 0.004, -13))
    return superpose(c)[:int(SR * FIN)]


print('pops : logo à +%.3f s, titre à +%.3f s du départ de chaque lettre' % (A_TAILLE_LOGO, A_TAILLE_TITRE))
for v in (1, 2):
    x = bande(v); x = np.pad(x, (0, max(0, int(SR * FIN) - len(x))))
    # passe-haut à 35 Hz (et non 160) : le grave de l'impact reste entier au casque ; au téléphone, ses harmoniques portent
    ecrire(master(x, crete_db=-1, passe_haut_hz=35, queue_db=-200), str(OUT / f'intro-{v}'))
print('intro : 2 bandes de', FIN, 's')
