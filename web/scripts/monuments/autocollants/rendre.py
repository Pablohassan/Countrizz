# python3 rendre.py [clé …] : autocollants des monuments (22/11) — rendu Blender (rendu9.py, réglages de rendus.json : modèle
# source dans ../.cache, angle, coupe, `env` des cas particuliers) puis autocollant (autocollants9.py, règles de regles.py).
# Sans clé : tous, puis les planches (v9/planche*.html, à ouvrir depuis un serveur). Sorties : v9/brut (ignoré par git), v9/auto.
import json
import os
import subprocess
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
MONUMENTS = os.path.dirname(ICI)
BLENDER = os.environ.get("BLENDER", "/Applications/Blender 5.3.app/Contents/MacOS/Blender")
sys.argv[1:1] = [ICI]   # autocollants9 lit son dossier dans sys.argv[1]
sys.path.insert(0, ICI)
import autocollants9 as A   # noqa: E402

rendus = json.load(open(os.path.join(ICI, "rendus.json")))
cles = sys.argv[2:] or list(rendus)
os.makedirs(os.path.join(ICI, "v9", "brut"), exist_ok=True)
for k in cles:
    r = rendus[k]
    env = {**os.environ, **{n: (os.path.join(MONUMENTS, v) if n == "ACIER_ENV" else v) for n, v in r.get("env", {}).items()}}
    brut = os.path.join(ICI, "v9", "brut", f"{k}.png")
    p = subprocess.run([BLENDER, "-b", "--factory-startup", "--python", os.path.join(ICI, "rendu9.py"), "--",
                        os.path.join(MONUMENTS, r["source"]), brut, *map(str, r["args"])], env=env, capture_output=True, text=True)
    if not os.path.exists(brut) or "OK " not in p.stdout:
        print(k, "ÉCHEC du rendu", p.stderr[-300:]); continue
    print(k, A.autocollant(k, brut, os.path.join(ICI, "v9", "auto", f"{k}.png")))
if not sys.argv[2:]:
    print("planches :", A.planches())
