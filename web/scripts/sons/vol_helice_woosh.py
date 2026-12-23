"""Son du vol en petit avion à hélice, d'après des prises Woosh-Flow (23/12). Woosh rend 5 s à peu près stationnaires
(cf. skill sons-de-jeu) : la dynamique du vol se fait au montage. Trois moments du vol de la caméra, trois prises :
décollage à pleine puissance (0 à 3,2 s), l'avion au loin (3 à 5,8 s), l'avion qui repasse au plus près à l'arrivée
(5,6 s à la fin, centré sur la bosse de la prise « passage »). Fondus enchaînés à puissance constante, niveaux
égalisés puis courbe de distance (même repères que vol_avion.py), l'air qui étouffe les aigus au loin.

Prompts du lot (sur le M6, `woosh_lot.py`, 6 graines, cfg 6,5) : web/scripts/sons/helice_prompts.json.

    python3 web/scripts/sons/vol_helice_woosh.py <dossier des prises> <dossier de sortie>
"""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path.home() / '.claude/skills/sons-de-jeu/scripts'))
from synthe import SR  # noqa: E402
from mixage import lire, passe_haut, master, ecrire  # noqa: E402
from souffle import courbe, balaye  # noqa: E402

PRISES, OUT = Path(sys.argv[1]), Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
D = 7.5
N = int(SR * D)
t = np.arange(N) / SR
FONDU = 0.8


def niveau(x): return np.sqrt(np.mean(passe_haut(x, 160) ** 2)) + 1e-9


def morceau(nom: str, debut_prise: float, debut: float, fin: float) -> np.ndarray:
    """La prise `nom`, lue à partir de `debut_prise`, posée de `debut` à `fin` (avec les fondus autour), niveau égalisé."""
    x = lire(str(PRISES / f'{nom}.wav'))
    x = x / niveau(x[int(0.3 * SR):])
    y = np.zeros(N, np.float32)
    a, b = max(0, int((debut - FONDU / 2) * SR)), min(N, int((fin + FONDU / 2) * SR))
    s = int(debut_prise * SR) - (int(debut * SR) - a)
    seg = x[max(0, s):max(0, s) + (b - a)]
    y[a:a + len(seg)] = seg
    # fenêtre à puissance constante (sin/cos) sur les fondus ; rien au début et à la fin du son
    w = np.ones(N)
    if debut > 0: w *= np.clip((t - (debut - FONDU / 2)) / FONDU, 0, 1)
    if fin < D: w *= np.clip(((fin + FONDU / 2) - t) / FONDU, 0, 1)
    return y * np.sin(w * np.pi / 2).astype(np.float32)


DISTANCE = courbe([(0, 1.0), (1.9, 1.0), (3.2, 1.7), (4.6, 2.3), (5.6, 2.1), (6.4, 1.5), (7.0, 1.0), (D, 1.2)], N, log=True)


def vol(decollage: str, loin: str, passage: str, bosse: float) -> np.ndarray:
    y = (morceau(decollage, 0.4, 0, 3.2)
         + 0.8 * morceau(loin, 0.5, 3.2, 5.6)
         + morceau(passage, max(0.4, bosse - 1.4), 5.6, D))    # la bosse de la prise tombe vers 7 s
    y = balaye(y, 1500 + 14000 / DISTANCE ** 2, 0.7, type_='bas')
    env = 1 / DISTANCE ** 0.8 * np.clip(t / 0.15, 0, 1) * np.clip((D - t) / 0.45, 0, 1)
    return (y * env).astype(np.float32)


# choix sur la planche (notes CLAP, prises sans événement parasite) ; « bosse » = instant du passage dans la prise
variantes = {
    'woosh-a': vol('decollage-0', 'lointain-2', 'passage-5', 1.75),
    'woosh-b': vol('decollage-2', 'lointain-4', 'passage-2', 1.25),
    'woosh-c': vol('decollage-5', 'lointain-0', 'passage-0', 4.25),
}
for nom, x in variantes.items():
    ecrire(master(x, crete_db=-13, queue_db=-60), str(OUT / nom))
    y = passe_haut(x, 160)
    rms = [20 * np.log10(np.sqrt(np.mean(y[i:i + SR // 2] ** 2)) + 1e-9) for i in range(0, N - SR // 2 + 1, SR // 2)]
    print(nom, ' '.join(f'{r - max(rms):+.0f}' for r in rms))
