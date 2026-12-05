"""Fabrique les sons de Countrizz selon la direction artistique
(docs/superpowers/specs/2026-12-04-countrizz-sons-direction-artistique.md), avec les outils du skill `sons-de-jeu`.

    python3 web/scripts/sons/fabrique.py <dossier des lots Woosh> <dossier de sortie>

Le dossier des lots contient bruitages-v2/, bruitages-v3/ (et bruitages-intro/) ; CHOIX (choix.json) dit quelle prise
sert à quoi. Sortie : <son>.wav + <son>.m4a et manifeste.json pour page_ecoute.py.

05/12, retours de l'utilisateur : notes de marimba et de glockenspiel rejetées (« on dirait un vieux téléphone ») ; la
réponse, la série, le record, le bonus et le chrono deviennent des bruitages d'objets du bureau, discrets. Validés et
gardés tels quels : tampon-4, refuse-1, feutre-2, passeport-ouvre, bouton-1. Vol refait (souffles synthétiques)."""
import json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path.home() / '.claude/skills/sons-de-jeu/scripts'))
from synthe import frappe, superpose, SR  # noqa: E402
from mixage import lire, attaque, attaques, couper, transposer, passe_haut, passe_bas, master, ecrire  # noqa: E402
from souffle import passage, vent, montee, courbe  # noqa: E402

LOTS, OUT = Path(sys.argv[1]), Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
# crête de chaque famille (dB) ; les sons d'objets sont discrets : sous le tampon, qui reste le geste fort du jeu
NIVEAU = {'tampon': -3, 'refuse': -3, 'sceau': -2, 'feutre': -6, 'page': -8, 'passeport-ouvre': -6, 'bouton': -10,
          'juste': -9, 'faux': -10, 'serie': -6, 'record': -4, 'bonus': -10, 'tic': -14, 'vol': -12}
CHOIX = json.loads((Path(__file__).parent / 'choix.json').read_text())
# chocs : l'attaque est prise près de la crête (un froissement avant le coup ne doit pas retarder le son)
SEUIL = {'tampon': -10, 'carton': -10, 'sourd': -10, 'coche': -12}


def bruit(cle: str, i: int = 0, avant: float = 0.004) -> np.ndarray:
    e = CHOIX[cle][i % len(CHOIX[cle])]
    x = lire(str(LOTS / e[0]))
    if len(e) > 2: a = attaques(x)[e[2]]; avant = max(avant, 0.012)      # n-ième événement de la prise
    else: a = attaque(x, SEUIL.get(cle, -24))
    return couper(x, max(0, a - avant), a + e[1], entree=0.001, sortie=min(0.08, e[1] / 3))


def sortir(nom: str, x, famille: str, **kw) -> None:
    ecrire(master(x, crete_db=-1 + NIVEAU[famille], **kw), str(OUT / nom))


# --- validés le 05/12 (inchangés) ---
sortir('tampon-4', bruit('tampon', 3), 'tampon', ecrase_db=2)
sortir('refuse-1', passe_bas(transposer(bruit('tampon', 1), -2.5), 6000), 'refuse', ecrase_db=3)
sortir('feutre-2', bruit('feutre', 1), 'feutre')
sortir('passeport-ouvre', bruit('couverture', 0), 'passeport-ouvre')
sortir('bouton-1', superpose([(bruit('carton', 0), 0), (frappe('D6', 'bois', force=0.5, etouffe=0.5, graine=60), 0.002, -12)]), 'bouton')
# --- pas encore commentés (inchangés) ---
for i in range(3): sortir(f'page-{i + 1}', bruit('page', i), 'page')
sortir('sceau', superpose([(transposer(bruit('tampon', 0), -3.5), 0), (frappe('D5', 'marimba', force=1, graine=40), 0.005, -10)]), 'sceau', ecrase_db=3)
sortir('sceau-2', superpose([(transposer(bruit('tampon', 0), -3.5), 0), (transposer(bruit('sourd', 0), -3), 0.002, -6)]), 'sceau', ecrase_db=3)   # sans note : tampon lourd + coup sourd

# --- réponse juste : un geste bref et doux sur le papier, aucune note ---
sortir('juste-1', passe_bas(bruit('coche', 0), 6500), 'juste')                                   # coche au feutre
sortir('juste-2', passe_bas(bruit('coche', 1), 6500), 'juste')                                   # coche au feutre, plus courte
sortir('juste-3', bruit('pastille'), 'juste')                                   # pastille collée du pouce
sortir('juste-4', bruit('bille'), 'juste')                                      # bille de bois qui tombe dans le bol

# --- réponse fausse : mat, plus bas, sans reproche ---
sortir('faux-1', bruit('sourd', 0), 'faux')                                     # tape sur un carton
sortir('faux-2', bruit('gomme'), 'faux')                                        # deux coups de gomme
sortir('faux-3', bruit('froisse'), 'faux')                                      # papier froissé, un geste
sortir('faux-4', superpose([(transposer(bruit('sourd', 1), -2), 0), (bruit('gomme'), 0.06, -8)]), 'faux')

# --- série, record, bonus ---
sortir('serie3', bruit('liasse'), 'serie')                                      # on tape la liasse sur le bureau
sortir('serie5', bruit('cartes'), 'serie')                                      # les cartes battues
sortir('record', superpose([(bruit('cartes'), 0), (passe_haut(bruit('confettis'), 400), 0.35, -6)]), 'record')
sortir('bonus', bruit('chrono-clic'), 'bonus')                                  # le bouton du chronomètre

# --- chrono, dernières secondes : tic et tac d'une vraie horloge, ou d'une montre ---
for i in range(2): sortir(f'tic-{i + 1}', bruit('horloge', i), 'tic')
for i in range(2): sortir(f'tic-{i + 3}', bruit('montre', i), 'tic')


# --- vol (6,3 à 9 s) : la caméra recule en tournant, culmine, puis plonge vers le pays ---
def vol(D: float, style: int, graine: int = 0) -> np.ndarray:
    """1 : souffles synthétiques seuls ; 2 : les mêmes avec de l'air réel (drap fouetté, rafale) ; 3 : plus léger, plus
    haut (un avion en papier). Départ : un souffle qui s'éloigne ; lit : vent d'altitude qui s'amincit au sommet ;
    arrivée : le souffle s'accélère et passe au plus près à l'instant où la caméra se pose."""
    clair = 1.35 if style == 3 else 1.0
    n = int(SR * D)
    depart = passage(1.8, centre=0.22, f_bas=320 * clair, f_haut=1900 * clair, proche=0.45, vitesse=0.07, graine=graine)
    lit = vent(D, [(0, 800 * clair), (D * 0.5, 1900 * clair), (D, 1000 * clair)], rafales=0.5, graine=graine + 3)
    forme = courbe([(0, 0.0), (0.6, 0.45), (D * 0.5, 0.3), (D - 2.2, 0.4), (D - 0.3, 0.25), (D, 0.0)], n)
    lit = lit[:n] * forme
    m = montee(2.2, 450 * clair, 2900 * clair, graine=graine + 5)
    arrivee = passage(1.3, centre=0.5, f_bas=420 * clair, f_haut=3100 * clair, proche=0.22, vitesse=0.1, graine=graine + 9)
    couches = [(lit, 0, 5), (depart, 0, 0), (m, D - 0.5 - 2.2, -2), (arrivee, D - 1.0, 0)]
    if style == 2:
        air = passe_bas(lire(str(LOTS / CHOIX['rafale'][0][0])), 2500)
        air = np.tile(air, int(np.ceil(D / (len(air) / SR))) + 1)[:n] * forme
        couches += [(bruit('drap', 0), 0.05, -4), (air, 0, -9), (bruit('drap', 1), D - 0.62, -6)]
    if style == 3:
        couches += [(bruit('drap', 1), 0.02, -8)]
    return superpose(couches)


for s in (1, 2, 3):
    sortir(f'vol-{s}', vol(7.5, s, graine=10 * s), 'vol', queue_db=-60)

manifeste = {
    'titre': 'Countrizz — sons (05/12, 2e tour)',
    'intro': "L'intro est refaite façon film d'animation (sans souffle permanent, calée sur l'image). Ta sélection est en dessous ; "
             "deux points à trancher : la série et le sceau.",
    'films': [
        {'titre': 'Animation de démarrage (19,8 s)', 'note': '1 « film d’animation » : la Terre arrive en grondant, s’écrase, la pâte tremble · 2 « cartoon » : elle tombe en sifflant, rebondit avec un boing calé sur l’écrasement',
         'videos': ['/video/intro-portrait-60.hevc.mp4', '/video/intro-portrait-60.av1.mp4'], 'sons': ['intro-1', 'intro-2']},
    ],
    'scenes': [
        {'titre': 'Bonne réponse : coche, tampon ADMIS', 'pas': [['juste-2', 0], ['tampon-4', 420]]},
        {'titre': 'Mauvaise réponse : gomme, REFUSÉ, feutre', 'pas': [['faux-2', 0], ['refuse-1', 420], ['feutre-2', 900]]},
        {'titre': 'Chrono : 5 dernières secondes', 'pas': [['tic-2', 0], ['tic-2', 1000], ['tic-2', 2000], ['tic-2', 3000], ['tic-2', 4000]]},
        {'titre': 'Fin : passeport, page, sceau, record', 'pas': [['passeport-ouvre', 0], ['page-2', 700], ['sceau', 1400], ['record', 1750]]},
        {'titre': 'Fin, avec le sceau sans note', 'pas': [['passeport-ouvre', 0], ['page-2', 700], ['sceau-2', 1400], ['record', 1750]]},
    ],
    'groupes': [
        {'titre': 'Ta sélection du 05/12', 'note': 'juste 2 · faux 2 · série 3 (cartes + confettis) · bonus · chrono 2 · vol 3 · page 2 · tampon 4 · REFUSÉ 1 · feutre 2 · passeport · bouton 1',
         'sons': ['juste-2', 'faux-2', 'record', 'bonus', 'tic-2', 'vol-3', 'page-2', 'tampon-4', 'refuse-1', 'feutre-2', 'passeport-ouvre', 'bouton-1']},
        {'titre': 'Série : j’ai lu « 3 » = le 3e bouton', 'note': '1 liasse (×3) · 2 cartes (×5) · 3 cartes + confettis (record)', 'sons': ['serie3', 'serie5', 'record']},
        {'titre': 'Sceau : avec ou sans note ?', 'note': '1 tampon lourd + note grave de marimba · 2 tampon lourd + coup sourd', 'sons': ['sceau', 'sceau-2']},
    ],
}
(OUT / 'manifeste.json').write_text(json.dumps(manifeste, ensure_ascii=False, indent=1))
print('fait :', len(list(OUT.glob('*.m4a'))), 'sons')
