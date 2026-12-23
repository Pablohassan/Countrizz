"""Son du vol en petit avion à hélice, 2e passe (23/12 : « le 4, petit avion à hélice, pourrait être intéressant, mais il
est encore un peu artificiel »). La 1re passe (vol_avion.py, avion-3) jouait un train d'impulsions parfaitement régulier
plus quelques sinus : c'est cette régularité que l'oreille entend comme « synthétique ». Ici le moteur est fabriqué
EXPLOSION PAR EXPLOSION, comme un vrai moteur à pistons :

- chaque cylindre a son échappement (deux résonances qui lui sont propres, à ±6 % de ses voisins) ;
- chaque explosion varie en force (±14 %) et en instant (±0,25 ms) ; le régime « chasse » un peu autour de sa consigne ;
- au relâchement des gaz (approche), des explosions ratées et quelques pétarades d'échappement ;
- l'hélice : harmoniques du passage des pales et souffle modulé à chaque pale (le « vrrr » qu'on entend du sol) ;
- autour : un peu de vent, puis Doppler, air qui étouffe les aigus au loin et écho du sol (comme vol_avion.py).

Variantes : helice-a monomoteur 4 cylindres (Cessna), helice-b bimoteur (deux moteurs à 0,8 % l'un de l'autre :
le battement « wouh-wouh » des vieux avions de ligne), helice-c moteur en étoile 9 cylindres (plus grave, plus rond).

    python3 web/scripts/sons/vol_helice.py <dossier de sortie>
"""
import sys
from pathlib import Path
import numpy as np
from scipy.signal import lfilter
sys.path.insert(0, str(Path.home() / '.claude/skills/sons-de-jeu/scripts'))
from synthe import SR  # noqa: E402
from mixage import passe_haut, passe_bas, master, ecrire  # noqa: E402
from souffle import bruit_rose, courbe, lisse, balaye, peigne, doppler, vent  # noqa: E402

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
D = 7.5
N = int(SR * D)
t = np.arange(N) / SR


def adoucir(x: np.ndarray, s: float = 0.35) -> np.ndarray:
    k = int(SR * s); p = np.pad(x.astype(np.float64), (k, k), mode='edge'); c = np.cumsum(p) / k
    return c[k + k // 2: k + k // 2 + len(x)] - c[k // 2: k // 2 + len(x)]


# gaz (0 à 1) et distance (1 = au plus près), mêmes repères que le vol de la caméra (vol_avion.py)
GAZ = adoucir(courbe([(0, 0.25), (0.25, 0.35), (1.1, 1.0), (3.0, 0.95), (4.4, 0.75), (5.8, 0.72), (6.5, 0.35), (D, 0.2)], N), 0.25)
GAZ_VOL = GAZ
DISTANCE = adoucir(courbe([(0, 1.0), (1.9, 1.0), (3.2, 1.7), (4.6, 2.3), (5.6, 2.1), (6.4, 1.5), (7.0, 1.0), (D, 1.2)], N, log=True))


def resonateur(x: np.ndarray, f: float, q: float) -> np.ndarray:
    """Passe-bande à 2 pôles (gain unité au centre) : un mode de l'échappement."""
    w = 2 * np.pi * f / SR; a = np.sin(w) / (2 * q)
    b = [a, 0, -a]; den = [1 + a, -2 * np.cos(w), 1 - a]
    return lfilter(b, den, x)


def moteur(graine: int, cylindres: int, tours_ralenti: float, tours_plein: float, modes: tuple,
           desaccord: float = 0.0) -> tuple[np.ndarray, np.ndarray]:
    """Échappement d'un moteur 4 temps : une explosion par cylindre tous les deux tours, chacune un peu différente.
    Rend le son et la phase du vilebrequin (en tours, pour caler l'hélice dessus)."""
    rng = np.random.default_rng(graine)
    chasse = 1 + 0.006 * lisse(N, 0.7, graine + 1) + 0.002 * lisse(N, 4.0, graine + 2)    # le régulateur qui chasse
    tours = (tours_ralenti + (tours_plein - tours_ralenti) * GAZ ** 0.8) * chasse * (1 + desaccord) / 60   # tours/s
    phase = np.cumsum(tours) / SR
    par_tour = cylindres / 2                                   # explosions par tour de vilebrequin
    k = np.arange(1, int(phase[-1] * par_tour))
    instants = np.searchsorted(phase, k / par_tour)
    instants = instants[instants < N - 1]
    # chaque cylindre : sa force, ses deux résonances d'échappement
    force_cyl = 1 + 0.08 * rng.standard_normal(cylindres)
    exc = np.zeros((cylindres, N))
    gr = int(0.006 * SR)
    env = np.exp(-np.arange(gr) / (0.0016 * SR))
    for i, n in enumerate(instants):
        c = i % cylindres
        g = GAZ[n]
        n = int(n + rng.normal(0, 0.00025 * SR))
        if not 0 <= n < N - gr: continue
        rate = rng.random() < 0.18 * max(0.0, 0.5 - g) * 2          # gaz réduits : explosions ratées
        a = (0.35 + 0.65 * g) * force_cyl[c] * (1 + 0.14 * rng.standard_normal()) * (0.15 if rate else 1)
        exc[c, n:n + gr] += a * env * (rng.standard_normal(gr) * 0.6 + 1.0 * (np.arange(gr) < 24))
        if rate and rng.random() < 0.35:                            # pétarade : l'essence brûle dans l'échappement
            m = min(N - gr * 3, n + int(rng.uniform(0.003, 0.012) * SR))
            exc[c, m:m + gr * 3] += 1.6 * np.exp(-np.arange(gr * 3) / (0.004 * SR)) * rng.standard_normal(gr * 3)
    y = np.zeros(N)
    for c in range(cylindres):
        dc = 1 + 0.06 * rng.standard_normal()
        y += sum(resonateur(exc[c], f * dc * (0.97 + 0.06 * rng.random()), q) * w for f, q, w in modes)
    y = passe_haut(y.astype(np.float32), 60)
    return y / (np.abs(y).max() + 1e-9), phase


def helice(phase: np.ndarray, pales: int, graine: int) -> np.ndarray:
    """Pales qui fendent l'air : harmoniques du passage des pales + souffle modulé à chaque pale."""
    rng = np.random.default_rng(graine)
    p = phase * pales                                          # passages de pales
    ton = np.zeros(N)
    for k in range(1, 30):
        ton += np.sin(2 * np.pi * k * p + rng.uniform(0, 6.28)) / k ** 1.3 * (1 + 0.3 * lisse(N, 0.8, graine + k))
    pale = (0.5 + 0.5 * np.cos(2 * np.pi * p)) ** 4             # une bouffée par pale
    souffle = balaye(bruit_rose(D, graine + 50), 900 + 1600 * GAZ, 0.8, type_='bande')
    y = 0.6 * ton / (np.abs(ton).max() + 1e-9) + souffle / (np.abs(souffle).max() + 1e-9) * (0.25 + 0.75 * pale)
    return (y * (0.4 + 0.6 * GAZ)).astype(np.float32)


def espace(x: np.ndarray, sol: float = 0.55) -> np.ndarray:
    vr = np.gradient(DISTANCE) * SR * 0.012
    y = doppler(np.concatenate([x, np.zeros(SR // 2, np.float32)]), np.concatenate([vr, np.full(SR // 2, vr[-1])]))[:N]
    y = balaye(y, 900 + 12000 / DISTANCE ** 1.8, 0.7, type_='bas')
    y = peigne(y, 0.8 + 5.5 / DISTANCE ** 1.2, sol)
    env = 1 / DISTANCE ** 0.9
    env *= np.clip(t / 0.12, 0, 1) * np.clip((D - t) / 0.45, 0, 1)
    return (y * env).astype(np.float32)


def norm(x): return x / (np.abs(x).max() + 1e-9)


def avion(graine: int, moteurs: list, pales: int, mix_helice: float, sol: float) -> np.ndarray:
    y = np.zeros(N, np.float32)
    for i, m in enumerate(moteurs):
        ech, ph = moteur(graine + 10 * i, **m)
        y += norm(ech) + mix_helice * norm(helice(ph, pales, graine + 10 * i + 5))
    air = vent(D, fc=((0, 700), (2, 1400), (5, 1000), (D, 800)), rafales=0.5, graine=graine + 99)
    y = norm(y) + 0.08 * norm(air)
    return espace(y, sol)


ECH_4 = ((140, 3.0, 1.0), (430, 4.0, 0.55), (1150, 5.0, 0.25))      # tubulure courte, pot d'un monomoteur
ECH_ETOILE = ((95, 2.5, 1.0), (300, 3.5, 0.6), (820, 4.5, 0.2))       # collecteur d'un moteur en étoile
# 24/12 (choix de l'utilisateur : le monomoteur ; réf. une vidéo de décollage à Margny-lès-Compiègne) : au début du
# décollage, le régime fait un petit pic d'accélération puis se stabilise. Pleins gaz en ~0,4 s, dépassement, retour.
def decollage(pic: float) -> np.ndarray:
    return adoucir(courbe([(0, 0.28), (0.2, 0.3), (0.6, 1.0), (0.85, 1.0 + pic), (1.5, 0.93), (2.2, 0.9), (3.0, 0.9),
                           (4.4, 0.75), (5.8, 0.72), (6.5, 0.35), (D, 0.2)], N), 0.12)


MONO = [dict(cylindres=4, tours_ralenti=1300, tours_plein=2600, modes=ECH_4)]
variantes = {'helice-a': avion(1, MONO, 2, 0.55, 0.55)}
for nom, pic in (('helice-a-pic', 0.12), ('helice-a-pic-fort', 0.22)):
    GAZ = decollage(pic)
    variantes[nom] = avion(1, MONO, 2, 0.55, 0.55)
GAZ = GAZ_VOL
variantes |= {
    'helice-b': avion(2, [dict(cylindres=6, tours_ralenti=1200, tours_plein=2350, modes=ECH_4),
                          dict(cylindres=6, tours_ralenti=1200, tours_plein=2350, modes=ECH_4, desaccord=0.008)], 3, 0.5, 0.5),
    'helice-c': avion(3, [dict(cylindres=9, tours_ralenti=900, tours_plein=2100, modes=ECH_ETOILE)], 3, 0.45, 0.6),
}
for nom, x in variantes.items():
    ecrire(master(x, crete_db=-13, queue_db=-60), str(OUT / nom))
    y = passe_haut(x, 160)
    rms = [20 * np.log10(np.sqrt(np.mean(y[i:i + SR // 2] ** 2)) + 1e-9) for i in range(0, N - SR // 2 + 1, SR // 2)]
    print(nom, ' '.join(f'{r - max(rms):+.0f}' for r in rms))
