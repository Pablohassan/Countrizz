"""Tableau de bord Grafana « Countrizz — fréquentation » (16/12), lu dans Loki (journal nginx des pods countrizz-web).

Source des comptes : les requêtes `/__stats?e=<ouverture|partie|fin>&v=<numéro tiré au hasard>&…` envoyées par le jeu
(web/src/app/stats.ts) ; un joueur = un numéro (un appareil). Avant le 16/12 : seulement les adresses IP qui ont ouvert
la page (approximatif : robots compris, une box = plusieurs personnes), gardé en dernier panneau pour la continuité.

    python3 deploy/grafana/gen_frequentation.py > deploy/k8s/grafana-frequentation.yaml
    ssh pablo1@192.168.1.171 'kubectl apply -f -' < deploy/k8s/grafana-frequentation.yaml
(le conteneur grafana-sc-dashboard charge tout ConfigMap de `monitoring` étiqueté grafana_dashboard=1)."""
import json

DS = {'type': 'loki', 'uid': '${ds}'}
STATS = '{namespace="countrizz"} |= "/__stats?"'
V = '| regexp "[?&]v=(?P<v>[0-9a-f]+)"'
MODE = '| regexp "[?&]mode=(?P<mode>[a-z]+)"'
NIVEAU = '| regexp "[?&]niveau=(?P<niveau>[a-z]+)"'
IP = ('{namespace="countrizz"} != "Blackbox" != "/__stats" !~ "(?i)bot|crawl|spider|preview|curl|python|wget|HeadlessChrome|Playwright" '
      '| pattern `<_> - - [<_>] "<_> <path> <_>" <_> <_> "<_>" "<_>" "<ip>"` | path=~"/(\\\\?.*)?|/sw\\\\.js" | ip!~"192\\\\.168\\\\..*"')

panels, ident = [], [0]


def panneau(type_, titre, desc, cibles, x, y, w, h, **extra):
    ident[0] += 1
    p = {'id': ident[0], 'type': type_, 'title': titre, 'description': desc, 'datasource': DS,
         'gridPos': {'h': h, 'w': w, 'x': x, 'y': y},
         'targets': [{'expr': e, 'legendFormat': lg, 'refId': chr(65 + i), 'queryType': q} for i, (e, lg, q) in enumerate(cibles)]}
    p.update(extra)
    panels.append(p)


def stat(titre, desc, expr, x, y, w=6):
    panneau('stat', titre, desc, [(expr, '', 'instant')], x, y, w, 5,
            fieldConfig={'defaults': {'unit': 'none', 'color': {'mode': 'fixed', 'fixedColor': 'yellow'}, 'decimals': 0}, 'overrides': []},
            options={'reduceOptions': {'calcs': ['lastNotNull'], 'fields': '', 'values': False}, 'colorMode': 'value',
                     'graphMode': 'none', 'textMode': 'value', 'justifyMode': 'center'})


def courbes(titre, desc, cibles, x, y, w=12, empile=False):
    panneau('timeseries', titre, desc, [(e, lg, 'range') for e, lg in cibles], x, y, w, 9, interval='1d', maxDataPoints=400,
            fieldConfig={'defaults': {'unit': 'none', 'decimals': 0, 'min': 0, 'color': {'mode': 'palette-classic'},
                                      'custom': {'drawStyle': 'bars', 'fillOpacity': 70, 'lineWidth': 1, 'showPoints': 'never',
                                                 'stacking': {'mode': 'normal' if empile else 'none', 'group': 'A'}}},
                         'overrides': []},
            options={'legend': {'displayMode': 'list', 'placement': 'bottom', 'calcs': ['sum']}, 'tooltip': {'mode': 'multi', 'sort': 'desc'}})


def joueurs(fenetre):
    return f'count(count by (v) (count_over_time({STATS} {V} [{fenetre}])))'


stat('Joueurs (24 h)', 'Appareils différents qui ont ouvert le jeu dans les dernières 24 h (un numéro tiré au hasard par appareil).', joueurs('24h'), 0, 0)
stat('Joueurs (7 jours)', 'Appareils différents sur 7 jours.', joueurs('7d'), 6, 0)
stat('Joueurs (30 jours)', 'Appareils différents sur 30 jours.', joueurs('30d'), 12, 0)
stat('Parties (24 h)', 'Parties lancées dans les dernières 24 h (modes, défi du jour, Monuments, « Rejouer » compris).',
     f'sum(count_over_time({STATS} |= "e=partie" [24h]))', 18, 0)
courbes('Joueurs par jour', 'Appareils différents par jour ; « ont joué » : au moins une partie lancée.',
        [(f'count(count by (v) (count_over_time({STATS} {V} [$__interval])))', 'ont ouvert le jeu'),
         (f'count(count by (v) (count_over_time({STATS} |= "e=partie" {V} [$__interval])))', 'ont joué')], 0, 5)
courbes('Parties par jour et par mode', 'flag = Drapeau, country = Pays, capital = Capitale, monuments = Monuments (bêta).',
        [(f'sum by (mode) (count_over_time({STATS} |= "e=partie" {MODE} [$__interval]))', '{{mode}}')], 12, 5, empile=True)
courbes('Parties par niveau', 'facile, difficile, defi (défi du jour), enfant / adulte (Monuments).',
        [(f'sum by (niveau) (count_over_time({STATS} |= "e=partie" {NIVEAU} [$__interval]))', '{{niveau}}')], 0, 14, empile=True)
courbes('Appli installée ou navigateur', 'Ouvertures du jeu : app=1 depuis l’appli installée (écran d’accueil du téléphone), app=0 dans le navigateur.',
        [(f'sum by (app) (count_over_time({STATS} |= "e=ouverture" | regexp "[?&]app=(?P<app>[01])" [$__interval]))', 'app={{app}}')], 12, 14, empile=True)
courbes('Parties finies par jour', 'Parties menées jusqu’à l’écran de fin.',
        [(f'sum(count_over_time({STATS} |= "e=fin" [$__interval]))', 'parties finies')], 0, 23)
courbes('Avant le compteur : adresses IP par jour (approximatif)',
        'Adresses IP différentes qui ont ouvert la page (ou vérifié l’appli installée) : robots compris, une box peut cacher plusieurs personnes. '
        'Gardé pour comparer avec les jours d’avant le 16/12.',
        [(f'count(count by (ip) (count_over_time({IP} [$__interval])))', 'adresses IP')], 12, 23)

tableau = {
    'title': 'Countrizz — fréquentation', 'uid': 'countrizz-frequentation', 'editable': False, 'schemaVersion': 42, 'version': 1,
    'description': 'Joueurs et parties de countrizz.fr, comptés dans le journal nginx des pods (Loki). Source : deploy/grafana/gen_frequentation.py du dépôt Countrizz.',
    'tags': ['countrizz', 'frequentation'], 'timezone': 'browser', 'refresh': '5m', 'graphTooltip': 1,
    'time': {'from': 'now-30d', 'to': 'now'},
    'templating': {'list': [{'name': 'ds', 'label': 'Source de données', 'type': 'datasource', 'query': 'loki', 'hide': 0,
                             'includeAll': False, 'multi': False, 'refresh': 1, 'regex': '', 'options': []}]},
    'annotations': {'list': []}, 'links': [], 'panels': panels,
}
corps = json.dumps(tableau, ensure_ascii=False, indent=2)
print('# Généré par deploy/grafana/gen_frequentation.py — ne pas modifier à la main.')
print('apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: grafana-dashboard-countrizz-frequentation\n  namespace: monitoring')
print('  labels:\n    grafana_dashboard: "1"\n  annotations:\n    grafana_folder: Countrizz\ndata:\n  countrizz-frequentation.json: |')
print('\n'.join('    ' + l for l in corps.splitlines()))
