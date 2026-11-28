import { describe, expect, it } from 'vitest';
import credits from './credits.json';
import { mentionsMonuments } from './mentions';

describe('mentionsMonuments', () => {
  it('crédite chaque monument : auteur, licence et page du modèle, et la photo quand il a été peint', () => {
    const lignes = mentionsMonuments();
    const entrees = Object.values(credits as Record<string, { auteur: string; licence: string; page: string; photo?: { auteur: string; page: string } }>);
    expect(lignes).toHaveLength(entrees.length);
    entrees.forEach((c, i) => {
      for (const morceau of [c.auteur, c.page, c.photo?.auteur, c.photo?.page]) if (morceau) expect(lignes[i]).toContain(morceau);
    });
  });

  it('donne la licence du modèle d’origine et celle de la version du jeu quand elles diffèrent', () => {
    const [ligne] = mentionsMonuments({
      PRT: { titre: 'LissabonTower', auteur: 'leesersjark', licence: 'CC BY-SA 4.0', licenceModele: 'CC BY 4.0', page: 'https://a', photo: { auteur: 'R. A.', licence: 'CC BY-SA 4.0', page: 'https://b' } },
    });
    expect(ligne).toBe('Tour de Belém — modèle « LissabonTower » de leesersjark (CC BY 4.0), https://a ; peint d\'après une photo de R. A. (CC BY-SA 4.0), https://b ; version du jeu sous CC BY-SA 4.0');
  });
});
