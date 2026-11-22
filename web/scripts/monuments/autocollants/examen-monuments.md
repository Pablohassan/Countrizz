# Examen des monuments, rendu v9 (21/11)

Rendu v9 : modèle original (avant allègement web), éclairage EEVEE (soleil de trois quarts + ciel), image finale à 2× la
densité du Pixel 9 (352 px pour 67 px CSS), réduction Lanczos sans filtre médian, liseré crème de 1 px CSS.

## À remplacer — le modèle lui-même est trop pauvre

| Monument | Défaut | Solution |
|---|---|---|
| FJI Sri Siva Subramaniya | boîte de 1 606 triangles, texture 512 : simpliste | chercher un meilleur modèle (Sketchfab, NC compris) ; sinon un autre monument des Fidji |
| JPN Himeji | 2 536 triangles, morceaux flottants, ailes coupées | autre modèle de Himeji |
| TUR Sainte-Sophie | photogrammétrie déchirée (murs ouverts, rose délavé) | autre modèle |
| HRV Šibenik | volumes en blocs sans détail, sans texture d'origine | autre modèle, ou texturer (skill `texturer-modele-3d`) |
| BGR Nessebar | église peu connue, peu reconnaissable | retirer : Alexandre-Nevski suffit pour la Bulgarie |
| les 16 exclus | paysages (10) et illisibles en petit (6) | nouveaux modèles pour Mostar, Borobudur, Persépolis (colonnes), Badshahi (façade) ; les autres restent exclus |

## Retouchés dans cette passe

| Monument | Défaut | Fait |
|---|---|---|
| DEU porte de Brandebourg | ailes et bâtiments voisins, détour confus | recadrée sur la porte seule, quadrige net |
| GBR Stonehenge | cercle illisible de côté | vue plongeante : le cercle se lit |
| BRA-Q2844 Congrès (Brasilia) | pelouse verte, angle sans les coupoles | pelouse retirée, angle qui montre tours, bol et coupole |
| BGD Chunakhola | herbe sous la mosquée, modèle allégé | sol coupé ; original à 198 747 triangles au lieu de 24 931 |
| FIN Helsinki | gris uniforme | original 2048 px + vrai éclairage : blanc, dômes clairs |
| BEL Atomium | morceaux de pavillon à droite | recadré |
| NPL Bodnath | socle noir | coupé |
| PAK-Q500983 Faisal | esplanade grise | coupée |
| ROU Bran | trop de rocher | coupé plus haut (un peu de roche reste sous le château) |

## Encore à reprendre (retouche simple)

| Monument | Défaut | Solution |
|---|---|---|
| AUS-Q45178 opéra de Sydney | socle brun trop présent | couper le socle |
| ARE-Q695604 Cheikh Zayed | l'enceinte domine, dômes petits | recadrer sur la salle de prière |
| EGY-Q134140 Abou Simbel | frange de ciel bleu en haut de la falaise | retirer les pixels bleus |
| DEU-Q4152 Neuschwanstein | sapins en bas à droite | les retirer |
| CHN-Q80290 Cité interdite | large et basse | angle plus frontal |

## Validables en l'état (v9)

Burj Khalifa, Garni, Alexandre-Nevski, Christ Rédempteur, tour CN, moaï, temple du Ciel, Cologne, pyramides, Sphinx,
Sagrada Família, Lalibela, obélisque d'Aksoum, Tour Eiffel, Big Ben, Svétitskhovéli, Djvari, Saint-Georges (Grenade),
Parlement de Budapest, Prambanan, Taj Mahal, Ur, Samarra, Colisée, David, Pétra, tour de Tokyo, Koutoubia,
Mohammed V, Hassan-II, Kukulcán, Petronas, Belém, Saint-Basile, Médine, Bratislava, Palmyre, Taipei 101,
Statue de la Liberté, Willis Tower.
