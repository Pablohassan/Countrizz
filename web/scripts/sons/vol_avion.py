"""Son du vol entre deux pays, refait en avion (16/12 : « le bruit durant le vol ne ressemble pas trop au décollage d'un
avion »). Les souffles du 05/12 (vol-3, « avion en papier ») sont remplacés par un moteur synthétique qui DÉCOLLE :

- grondement : bruit rose filtré, plus clair et plus fort à pleine poussée, avec des turbulences lentes et le
  « crépitement » d'un réacteur (impulsions rares filtrées dans l'aigu) ;
- sifflement de turbine : quelques partiels dont la hauteur suit la poussée (montée en régime au départ) ;
- « scie » de la soufflante (buzz-saw, le son typique du décollage d'un jet vu de la cabine) : harmoniques de la
  rotation, gardées entre 250 et 1 800 Hz pour qu'elles vivent au haut-parleur d'un téléphone ;
- hélice (variante 3) : impulsions des pales, ronflement de moteur à pistons.
Le mouvement : la caméra recule en tournant (décollage, pleine poussée, l'avion s'éloigne), culmine (croisière lointaine),
plonge vers le pays (approche, l'avion repasse au plus près) ; Doppler et écho du sol (peigne qui « flange ») suivent la
distance.

    python3 web/scripts/sons/vol_avion.py <dossier de sortie>

Sortie : avion-1..3 (.wav, .m4a), 7,5 s comme le vol d'avant (le jeu ajuste la vitesse de lecture à la durée du vol)."""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path.home() / '.claude/skills/sons-de-jeu/scripts'))
from synthe import SR  # noqa: E402
from mixage import passe_haut, passe_bas, master, ecrire  # noqa: E402
from souffle import bruit_rose, courbe, lisse, balaye, peigne, doppler  # noqa: E402

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
D = 7.5
N = int(SR * D)
t = np.arange(N) / SR

# poussée (0 à 1) et distance (1 = au plus près) le long du vol de la caméra
POUSSEE = courbe([(0, 0.12), (0.3, 0.3), (1.3, 0.9), (2.1, 1.0), (3.2, 0.85), (4.5, 0.65), (5.7, 0.65), (6.7, 0.75), (7.2, 0.5), (D, 0.2)], N)


def adoucir(x: np.ndarray, s: float = 0.35) -> np.ndarray:
    """Moyenne glissante de `s` secondes : le régime et la distance changent sans cassure audible."""
    k = int(SR * s); p = np.pad(x.astype(np.float64), (k, k), mode='edge'); c = np.cumsum(p) / k
    return c[k + k // 2: k + k // 2 + len(x)] - c[k // 2: k // 2 + len(x)]


DISTANCE = courbe([(0, 1.0), (1.9, 1.0), (3.2, 1.7), (4.6, 2.3), (5.6, 2.1), (6.4, 1.5), (7.0, 1.0), (D, 1.2)], N, log=True)
POUSSEE, DISTANCE = adoucir(POUSSEE), adoucir(DISTANCE)


def sinus(f: np.ndarray, graine: int, vibrato: float = 0.004) -> np.ndarray:
    """Oscillateur dont la fréquence suit `f` (une valeur par échantillon), avec un léger flottement."""
    ff = f * (1 + vibrato * lisse(len(f), 3.0, graine))
    return np.sin(2 * np.pi * np.cumsum(ff) / SR + np.random.default_rng(graine).uniform(0, 6.28)).astype(np.float32)


def grondement(graine: int, clair: float = 1.0) -> np.ndarray:
    p = POUSSEE
    x = bruit_rose(D, graine)
    x = balaye(x, (350 + 2600 * p ** 1.3) * clair, 0.7, type_='bas', ordre=2)
    x *= 0.55 + 0.45 * p
    x *= 1 + 0.25 * lisse(N, 6.0, graine + 1)                      # turbulences
    rng = np.random.default_rng(graine + 2)
    crepite = (rng.random(N) < 0.0005 * p ** 3) * rng.standard_normal(N)      # le crépitement d'un réacteur à fond
    crepite = passe_haut(passe_bas(crepite.astype(np.float32), 5000), 900)
    return (x / (np.abs(x).max() + 1e-9) + 0.5 * crepite / (np.abs(crepite).max() + 1e-9)).astype(np.float32)


def turbine(graine: int, haut: float = 1.0) -> np.ndarray:
    f = (650 + 2500 * POUSSEE ** 0.8) * haut
    y = sinus(f, graine) + 0.45 * sinus(2 * f, graine + 1) + 0.25 * sinus(1.5 * f, graine + 2) + 0.15 * sinus(3.02 * f, graine + 3)
    return (y * (0.25 + 0.75 * POUSSEE)).astype(np.float32)


def scie(graine: int) -> np.ndarray:
    """Harmoniques de la rotation de la soufflante (buzz-saw), fortes à pleine poussée seulement."""
    f0 = 38 + 72 * POUSSEE
    y = np.zeros(N, np.float32)
    for k in range(2, 42):
        y += sinus(f0 * k, graine + k, vibrato=0.002) / k ** 0.7 * (1 + 0.6 * lisse(N, 1.5, graine + 100 + k))
    y = passe_haut(passe_bas(y, 1800), 250)
    return (y / (np.abs(y).max() + 1e-9) * np.clip((POUSSEE - 0.45) / 0.45, 0, 1) ** 1.5).astype(np.float32)


def helice(graine: int) -> np.ndarray:
    """Moteur à pistons et hélice : impulsions des pales (bourdon riche) et ronflement du moteur."""
    pales = 55 + 45 * POUSSEE                        # passages de pales par seconde
    phase = np.cumsum(pales) / SR
    imp = np.exp(-((phase % 1.0) * 9) ** 2).astype(np.float32)       # une impulsion douce par pale
    imp = imp - imp.mean()
    moteur = np.zeros(N, np.float32)
    for k in range(1, 18):
        moteur += sinus(pales * 0.5 * k, graine + k, vibrato=0.006) / k
    y = passe_haut(passe_bas(imp + 0.5 * moteur / (np.abs(moteur).max() + 1e-9), 2600), 140)
    return (y / (np.abs(y).max() + 1e-9) * (0.35 + 0.65 * POUSSEE)).astype(np.float32)


def espace(x: np.ndarray, sol: float = 0.55) -> np.ndarray:
    """Place la source : Doppler selon la vitesse radiale, l'air étouffe ce qui est loin, écho du sol, niveau."""
    vr = np.gradient(DISTANCE) * SR * 0.012                  # fraction (petite) de la vitesse du son
    y = doppler(np.concatenate([x, np.zeros(SR // 2, np.float32)]), np.concatenate([vr, np.full(SR // 2, vr[-1])]))[:N]
    y = balaye(y, 1100 + 14000 / DISTANCE ** 1.8, 0.7, type_='bas')
    y = peigne(y, 0.8 + 5.5 / DISTANCE ** 1.2, sol)
    env = 1 / DISTANCE ** 0.9
    env *= np.clip(t / 0.12, 0, 1) * np.clip((D - t) / 0.45, 0, 1)       # entrée et sortie sans clic
    return (y * env).astype(np.float32)


def melange(couches) -> np.ndarray:
    y = np.zeros(N, np.float32)
    for x, db in couches:
        y += x / (np.abs(x).max() + 1e-9) * 10 ** (db / 20)
    return y


# 1 : jet de ligne au décollage (grondement, turbine, scie de la soufflante)
avion1 = espace(melange([(grondement(1), 0), (turbine(2), -13), (scie(3), -8)]))
# 2 : jet plus doux, plus « dessin animé » : moins de grondement, la turbine qui chante en avant
avion2 = espace(melange([(grondement(11, clair=0.8), -5), (turbine(12, haut=1.15), -7), (scie(13), -14)]), sol=0.45)
# 3 : petit avion à hélice (le monde du jeu : un voyage en coucou)
avion3 = espace(melange([(helice(21), 0), (grondement(22, clair=0.7), -8)]), sol=0.6)

for nom, x in (('avion-1', avion1), ('avion-2', avion2), ('avion-3', avion3)):
    ecrire(master(x, crete_db=-1 - 12, queue_db=-60), str(OUT / nom))
    # niveau par demi-seconde (un creux de plus de 16 dB disparaît au téléphone)
    y = passe_haut(x, 160)
    rms = [20 * np.log10(np.sqrt(np.mean(y[i:i + SR // 2] ** 2)) + 1e-9) for i in range(0, N - SR // 2 + 1, SR // 2)]
    m = max(rms)
    print(nom, ' '.join(f'{r - m:+.0f}' for r in rms))
