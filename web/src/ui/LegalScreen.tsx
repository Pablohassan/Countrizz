import { useEffect, useState } from 'react';
import { eoxAttribution } from '../globe/credits';
import { mentionsMonuments } from '../globe/monuments/mentions';
import type { Messages } from '../i18n';
import './screens.css';

/** « Mentions et licences » (spec 2A §12, décision 8 du plan) : les attributions exigées, en liste brute. */
export function LegalScreen({ m, onBack }: { m: Messages; onBack(): void }) {
  const [files, setFiles] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    void Promise.all(['/data/credits.json', '/textures/credits.json'].map((u) => fetch(u).then((r) => r.text())))
      .then((t) => { if (alive) setFiles(t); }, () => {});
    return () => { alive = false; };
  }, []);
  return (
    <div className="ecran mentions">
      <button type="button" className="ecran-retour" onClick={onBack}><span>{m.about.back}</span></button>
      <h1 className="ecran-titre">{m.about.legal}</h1>
      <div className="mentions-panneau">
        <p>{eoxAttribution()}</p>
        {files.map((f, i) => <pre key={i}>{f}</pre>)}
        <pre>{['Modèles 3D des monuments', ...mentionsMonuments()].join('\n')}</pre>
        <pre>{['Sons', 'Bruitages générés avec Woosh-Flow (Sony AI), poids sous licence CC BY-NC 4.0 — https://sonyresearch.github.io/Woosh',
          'Souffles, moteur de l’avion et sons de l’intro : synthèse propre à Countrizz.'].join('\n')}</pre>
        <pre>{['Statistiques de fréquentation', 'À l’ouverture et à chaque partie, le jeu envoie à son serveur l’événement (mode, niveau, score) et un numéro tiré au hasard,',
          'gardé sur cet appareil 13 mois au plus : ni nom, ni donnée personnelle, aucun service tiers. Ces comptes servent seulement à savoir',
          'combien de personnes jouent. Pour ne plus être compté : effacer les données du site dans le navigateur.'].join('\n')}</pre>
      </div>
    </div>
  );
}
