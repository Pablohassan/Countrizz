import credits from './credits.json';
import { lieuDe } from './charger';

interface Credit { titre: string; auteur: string; licence: string; licenceModele?: string; page: string; photo?: { auteur: string; licence: string; page: string } }

/**
 * Attributions des modèles 3D des monuments, une ligne par monument, pour « Mentions et licences » : exigées par les CC BY
 * dès que les monuments sortent de `?monuments` (HANDOFF du 16/11) — c'est le cas avec le mode Monuments (bêta, 28/11).
 * `licence` : celle de la version du jeu ; `licenceModele` : celle du modèle d'origine quand elle diffère (modèle peint
 * d'après une photo, dont l'auteur et la licence suivent).
 */
export function mentionsMonuments(importes: Record<string, Credit> = credits as Record<string, Credit>): string[] {
  return Object.entries(importes).map(([cle, c]) => {
    const nom = lieuDe(cle)?.nom ?? cle;
    const modele = `modèle « ${c.titre} » de ${c.auteur} (${c.licenceModele ?? c.licence}), ${c.page}`;
    const photo = c.photo ? ` ; peint d'après une photo de ${c.photo.auteur} (${c.photo.licence}), ${c.photo.page} ; version du jeu sous ${c.licence}` : '';
    return `${nom} — ${modele}${photo}`;
  });
}
