# Monuments sans modèle 3D

État au 18/11/2026. Objectif de l'utilisateur : une centaine de monuments en tout. 23 pays ont un modèle (`web/scripts/monuments/modeles.json`) ; Israël n'en aura pas (décision du 18/11). Il en faut donc environ 77 de plus : les 77 premières lignes ci-dessous.

**Classement** : nombre de Wikipédias (langues) qui ont un article sur l'élément retenu pour le pays (Wikidata `wbgetentities`, `props=sitelinks`, sites d'autres projets exclus : Commons, Species, Wikidata, Abstract Wikipedia…), le 18/11 ; c'est un indicateur de notoriété, pas un jugement. **Nom à chercher** : la requête anglaise de `choix.json`. **Statut** : droit d'auteur français simplifié (`lib/statut.ts`).

**Ce qui fait un bon modèle** (leçons du 16 au 18/11) : le monument entier, seul, sans texte qui donne la réponse ; licence CC BY, CC BY-SA, CC0, ou NC (CC BY-NC, BY-NC-SA : acceptées le 19/11 tant que l'application n'est pas vendue) — jamais ND ; Thingiverse autorisé (19/11) ; un `.glb` qui tombe sous 1,2 Mo après allègement (`npm run monuments:modeles`). Les relevés de terrain (montagnes, chutes) sont souvent plats et illisibles : un diorama (comme le Fuji ou le mont Cook) marche mieux.

| # | Pays | Élément | Nom à chercher | Type | Langues | Statut | Recherche Sketchfab |
|---|---|---|---|---|---|---|---|
| 1 | Tanzanie (TZA) | Kilimandjaro | Mount Kilimanjaro | nature | 178 | site naturel | relevés de terrain (arizonaguide, gnaz) : illisibles, plats |
| 2 | Cambodge (KHM) | Angkor Vat | Angkor Wat | ouvrage | 134 | libre | seul modèle complet : un souvenir portant « ANGKOR WAT » sur le socle |
| 3 | Grèce (GRC) | Parthénon | Parthenon | ouvrage | 134 | libre | seulement des fragments (sculptures, frise, tête de cheval) |
| 4 | Pérou (PER) | Machu Picchu | Machu Picchu | ouvrage | 132 | libre | relevés de terrain illisibles (arizonaguide, ministère de la Culture du Pérou) |
| 5 | Vatican (VAT) | Basilique Saint-Pierre | St. Peter's Basilica | ouvrage | 131 | libre | photogrammétrie d'un quartier entier, 4 727 436 octets après allègement |
| 6 | Tuvalu (TUV) | Atoll de Funafuti | Funafuti | nature | 116 | site naturel | rien de complet trouvé (18/11) |
| 7 | Zambie (ZMB) | Chutes Victoria | Victoria Falls | nature | 104 | site naturel | rien de complet trouvé (18/11) |
| 8 | Palestine (PSE) | Mosquée Al-Aqsa (Jérusalem) | Al-Aqsa Mosque | ouvrage | 96 | libre | Al-Aqsa : un cube blanc à coupole (4 202 faces), et des poutres ; Dôme du Rocher : rien |
| 9 | Espagne (ESP) | Alhambra | Alhambra | ouvrage | 91 | libre | photogrammétrie de la colline, 1 329 392 octets après allègement, illisible |
| 10 | Venezuela (VEN) | Salto Ángel | Angel Falls | nature | 91 | site naturel | rien de complet trouvé (18/11) |
| 11 | Kenya (KEN) | Mont Kenya | Mount Kenya | nature | 84 | site naturel | rien de complet trouvé (18/11) |
| 12 | Syrie (SYR) | Krak des Chevaliers | Krak des Chevaliers | ouvrage | 74 | libre | rien de complet trouvé (18/11) |
| 13 | Viêt Nam (VNM) | Baie d'Hạ Long | Ha Long Bay | nature | 73 | site naturel | rien de complet trouvé (18/11) |
| 14 | Zimbabwe (ZWE) | Grand Zimbabwe | Great Zimbabwe | ouvrage | 73 | libre | seulement l'oiseau de pierre (symbole national), pas la cité |
| 15 | Afghanistan (AFG) | Minaret de Djam | Minaret of Jam | ouvrage | 72 | libre | hors sujet (un minaret de Marrakech) |
| 16 | Corée du Nord (PRK) | Mont Paektu | Paektu Mountain | nature | 72 | site naturel | rien de complet trouvé (18/11) |
| 17 | Afrique du Sud (ZAF) | Montagne de la Table | Table Mountain | nature | 69 | site naturel | relevés de terrain illisibles ; hors sujet (une canette) |
| 18 | Libye (LBY) | Leptis Magna | Leptis Magna | ouvrage | 67 | libre | rien de complet trouvé (18/11) |
| 19 | Îles Marshall (MHL) | Atoll de Bikini | Bikini Atoll | nature | 66 | site naturel | jouets (palmiers, sphère), pas l'atoll |
| 20 | Pakistan (PAK) | Mosquée Badshahi | Badshahi Mosque | ouvrage | 66 | libre | mosquée Badshahi (tourisminpakistan) : bloquée à 1 223 460 octets, au-dessus du plafond |
| 21 | Autriche (AUT) | Château de Schönbrunn | Schönbrunn Palace | ouvrage | 64 | libre | seulement des ornements et sculptures du parc |
| 22 | Kiribati (KIR) | Atoll de Tarawa | Tarawa | nature | 64 | site naturel | hors sujet (navires) |
| 23 | Yémen (YEM) | Shibam (gratte-ciel de terre) | Shibam | ouvrage | 63 | libre | rien de complet trouvé (18/11) |
| 24 | Ukraine (UKR) | Cathédrale Sainte-Sophie de Kyiv | Saint Sophia Cathedral, Kyiv | ouvrage | 62 | libre | rien de complet trouvé (18/11) |
| 25 | Albanie (ALB) | Butrint | Butrint | ouvrage | 61 | libre | photogrammétrie : 1 986 060 octets après allègement |
| 26 | Tchéquie (CZE) | Pont Charles | Charles Bridge | ouvrage | 61 | libre | rien de complet trouvé (18/11) |
| 27 | Cameroun (CMR) | Mont Cameroun | Mount Cameroon | nature | 59 | site naturel | une dalle noire illisible |
| 28 | Sri Lanka (LKA) | Sigiriya | Sigiriya | ouvrage | 58 | libre | rien de complet trouvé (18/11) |
| 29 | Algérie (DZA) | Timgad | Timgad | ouvrage | 56 | libre | rien de complet trouvé (18/11) |
| 30 | Mali (MLI) | Grande mosquée de Djenné | Great Mosque of Djenné | ouvrage | 56 | à vérifier | diorama d'élèves illisible |
| 31 | Ouzbékistan (UZB) | Registan (Samarcande) | Registan | ouvrage | 56 | libre | rien de complet trouvé (18/11) |
| 32 | Portugal (PRT) | Tour de Belém | Belém Tower | ouvrage | 56 | libre | tour de Belém : un souvenir portant « TORRE BELEM » sur le socle |
| 33 | RD Congo (COD) | Nyiragongo | Nyiragongo | nature | 56 | site naturel | rien de complet trouvé (18/11) |
| 34 | Belgique (BEL) | Grand-Place de Bruxelles | Grand-Place | ouvrage | 55 | libre | hors sujet (places de Lille et Lyon) |
| 35 | Danemark (DNK) | Château de Kronborg | Kronborg | ouvrage | 54 | libre | rien de complet trouvé (18/11) |
| 36 | Birmanie (MMR) | Pagode Shwedagon | Shwedagon Pagoda | ouvrage | 53 | libre | rien de complet trouvé (18/11) |
| 37 | Turkménistan (TKM) | Cratère de Darvaza | Darvaza gas crater | nature | 53 | site naturel | rien de complet trouvé (18/11) |
| 38 | Djibouti (DJI) | Lac Assal | Lake Assal (Djibouti) | nature | 52 | site naturel | rien de complet trouvé (18/11) |
| 39 | Bulgarie (BGR) | Cathédrale Alexandre-Nevski de Sofia | Alexander Nevsky Cathedral, Sofia | ouvrage | 51 | libre | rien de complet trouvé (18/11) |
| 40 | Micronésie (FSM) | Nan Madol | Nan Madol | ouvrage | 50 | libre | rien de complet trouvé (18/11) |
| 41 | Bahreïn (BHR) | Qal'at al-Bahreïn | Qal'at al-Bahrain | ouvrage | 49 | libre | rien de complet trouvé (18/11) |
| 42 | Botswana (BWA) | Collines de Tsodilo | Tsodilo | nature | 49 | site naturel | rien de complet trouvé (18/11) |
| 43 | Équateur (ECU) | Cotopaxi | Cotopaxi | nature | 49 | site naturel | rien de complet trouvé (18/11) |
| 44 | Biélorussie (BLR) | Château de Mir | Mir Castle Complex | ouvrage | 48 | libre | rien de complet trouvé (18/11) |
| 45 | Azerbaïdjan (AZE) | Tour de la Vierge (Bakou) | Maiden Tower | ouvrage | 47 | libre | tour de la Vierge en diorama : 1 590 384 octets après allègement, objets parasites |
| 46 | Gambie (GMB) | Île Kunta Kinteh | Kunta Kinteh Island | ouvrage | 47 | libre | rien de complet trouvé (18/11) |
| 47 | Kazakhstan (KAZ) | Mausolée de Khoja Ahmed Yasavi | Mausoleum of Khoja Ahmed Yasawi | ouvrage | 47 | libre | rien de complet trouvé (18/11) |
| 48 | Slovaquie (SVK) | Château de Spiš | Spiš Castle | ouvrage | 47 | libre | rien de complet trouvé (18/11) |
| 49 | Côte d'Ivoire (CIV) | Basilique Notre-Dame-de-la-Paix de Yamoussoukro | Basilica of Our Lady of Peace of Yamoussoukro | ouvrage | 46 | protégé | rien de complet trouvé (18/11) |
| 50 | Corée du Sud (KOR) | Palais Gyeongbokgung | Gyeongbokgung | ouvrage | 45 | libre | seulement du mobilier du palais |
| 51 | Cap-Vert (CPV) | Pico do Fogo | Pico do Fogo | nature | 44 | site naturel | rien de complet trouvé (18/11) |
| 52 | Irlande (IRL) | Falaises de Moher | Cliffs of Moher | nature | 44 | site naturel | rien de complet trouvé (18/11) |
| 53 | Bhoutan (BTN) | Monastère de Taktsang (nid du Tigre) | Paro Taktsang | ouvrage | 43 | libre | rien de complet trouvé (18/11) |
| 54 | Guinée (GIN) | Mont Nimba | Mount Nimba | nature | 43 | site naturel | rien de complet trouvé (18/11) |
| 55 | Pays-Bas (NLD) | Moulins de Kinderdijk | Kinderdijk | ouvrage | 43 | libre | rien de complet trouvé (18/11) |
| 56 | Fidji (FJI) | Levuka | Levuka | ouvrage | 42 | à vérifier | rien de complet trouvé (18/11) |
| 57 | Honduras (HND) | Copán | Copán | ouvrage | 42 | libre | seulement des stèles (copies de musée) |
| 58 | Lettonie (LVA) | Monument de la Liberté (Riga) | Freedom Monument | ouvrage | 42 | protégé | hors sujet : un mémorial polonais, pas le monument de la Liberté |
| 59 | Thaïlande (THA) | Wat Arun | Wat Arun | ouvrage | 42 | libre | hors sujet (statuettes) |
| 60 | Islande (ISL) | Hallgrímskirkja | Hallgrímskirkja | ouvrage | 41 | libre | rien de complet trouvé (18/11) |
| 61 | Maroc (MAR) | Koutoubia | Koutoubia Mosque | ouvrage | 41 | libre | rien de complet trouvé (18/11) |
| 62 | Philippines (PHL) | Collines de chocolat | Chocolate Hills | nature | 41 | site naturel | rien de complet trouvé (18/11) |
| 63 | Rwanda (RWA) | Mont Karisimbi | Mount Karisimbi | nature | 41 | site naturel | rien de complet trouvé (18/11) |
| 64 | Liechtenstein (LIE) | Château de Vaduz | Vaduz Castle | ouvrage | 40 | libre | rien de complet trouvé (18/11) |
| 65 | Tunisie (TUN) | Amphithéâtre d'El Jem | Amphitheatre of El Jem | ouvrage | 40 | libre | rien de complet trouvé (18/11) |
| 66 | Argentine (ARG) | Glacier Perito Moreno | Perito Moreno Glacier | nature | 39 | site naturel | diorama d'élèves illisible |
| 67 | Arménie (ARM) | Monastère de Khor Virap | Khor Virap | ouvrage | 39 | libre | rien de complet trouvé (18/11) |
| 68 | Brunei (BRN) | Mosquée Omar Ali Saifuddien | Omar Ali Saifuddien Mosque | ouvrage | 39 | à vérifier | rien de complet trouvé (18/11) |
| 69 | Bénin (BEN) | Palais royaux d'Abomey | Royal Palaces of Abomey | ouvrage | 38 | libre | rien de complet trouvé (18/11) |
| 70 | Laos (LAO) | Pha That Luang | Pha That Luang | ouvrage | 38 | libre | rien de complet trouvé (18/11) |
| 71 | Saint-Vincent-et-les-Grenadines (VCT) | La Soufrière (Saint-Vincent) | La Soufrière (volcano) | nature | 38 | site naturel | rien de complet trouvé (18/11) |
| 72 | Suède (SWE) | Hôtel de ville de Stockholm | Stockholm City Hall | ouvrage | 38 | libre | seulement une inscription |
| 73 | Guyana (GUY) | Chutes de Kaieteur | Kaieteur Falls | nature | 37 | site naturel | rien de complet trouvé (18/11) |
| 74 | Malawi (MWI) | Lac Malawi | Lake Malawi National Park | nature | 37 | site naturel | rien de complet trouvé (18/11) |
| 75 | Seychelles (SYC) | Vallée de Mai | Vallée de Mai | nature | 37 | site naturel | rien de complet trouvé (18/11) |
| 76 | Kirghizistan (KGZ) | Tour de Burana | Burana Tower | ouvrage | 36 | libre | une pierre balbal, pas la tour |
| 77 | Lituanie (LTU) | Château de Trakai | Trakai Island Castle | ouvrage | 36 | libre | rien de complet trouvé (18/11) |
| 78 | Saint-Christophe-et-Niévès (KNA) | Forteresse de Brimstone Hill | Brimstone Hill Fortress | ouvrage | 36 | libre | pas encore cherché |
| 79 | Togo (TGO) | Koutammakou (takienta) | Koutammakou | ouvrage | 36 | libre | pas encore cherché |
| 80 | Canada (CAN) | Château Frontenac | Château Frontenac | ouvrage | 35 | libre | pas encore cherché |
| 81 | Comores (COM) | Karthala | Mount Karthala | nature | 35 | site naturel | pas encore cherché |
| 82 | Koweït (KWT) | Tours du Koweït | Kuwait Towers | ouvrage | 35 | protégé | pas encore cherché |
| 83 | Ouganda (UGA) | Chutes Murchison | Murchison Falls | nature | 35 | site naturel | pas encore cherché |
| 84 | Nicaragua (NIC) | Momotombo | Momotombo | nature | 34 | site naturel | pas encore cherché |
| 85 | Norvège (NOR) | Église en bois debout de Borgund | Borgund Stave Church | ouvrage | 34 | libre | pas encore cherché |
| 86 | Éthiopie (ETH) | Église Saint-Georges de Lalibela | Church of Saint George, Lalibela | ouvrage | 33 | libre | pas encore cherché |
| 87 | Île Maurice (MUS) | Le Morne Brabant | Le Morne Brabant | nature | 33 | site naturel | pas encore cherché |
| 88 | Colombie (COL) | Sanctuaire de Las Lajas | Las Lajas Sanctuary | ouvrage | 32 | libre | pas encore cherché |
| 89 | Serbie (SRB) | Forteresse de Belgrade | Belgrade Fortress | ouvrage | 32 | libre | pas encore cherché |
| 90 | Soudan du Sud (SSD) | Mont Kinyeti | Mount Kinyeti | nature | 32 | site naturel | pas encore cherché |
| 91 | Timor oriental (TLS) | Mont Ramelau | Mount Ramelau | nature | 32 | site naturel | pas encore cherché |
| 92 | Haïti (HTI) | Citadelle Laferrière | Citadelle Laferrière | ouvrage | 31 | libre | pas encore cherché |
| 93 | Pologne (POL) | Château du Wawel | Wawel Castle | ouvrage | 31 | libre | pas encore cherché |
| 94 | Géorgie (GEO) | Église de la Trinité de Guerguéti | Gergeti Trinity Church | ouvrage | 30 | libre | pas encore cherché |
| 95 | Malte (MLT) | Temple de Ħaġar Qim | Ħaġar Qim | ouvrage | 29 | libre | pas encore cherché |
| 96 | Salvador (SLV) | Volcan Izalco | Izalco (volcano) | nature | 29 | site naturel | pas encore cherché |
| 97 | Croatie (HRV) | Remparts de Dubrovnik | Walls of Dubrovnik | ouvrage | 28 | libre | pas encore cherché |
| 98 | Estonie (EST) | Hôtel de ville de Tallinn | Tallinn Town Hall | ouvrage | 28 | libre | pas encore cherché |
| 99 | Jordanie (JOR) | Khazneh de Pétra | Al-Khazneh | ouvrage | 28 | libre | pas encore cherché |
| 100 | Vanuatu (VUT) | Mont Yasur | Mount Yasur | nature | 28 | site naturel | pas encore cherché |
| 101 | Congo (COG) | Parc national d'Odzala-Kokoua | Odzala-Kokoua National Park | nature | 27 | site naturel | pas encore cherché |
| 102 | Guinée équatoriale (GNQ) | Pico Basilé | Pico Basilé | nature | 27 | site naturel | pas encore cherché |
| 103 | Monaco (MCO) | Casino de Monte-Carlo | Monte Carlo Casino | ouvrage | 27 | libre | pas encore cherché |
| 104 | Nauru (NRU) | Lagune de Buada | Buada Lagoon | nature | 27 | site naturel | pas encore cherché |
| 105 | Mongolie (MNG) | Monastère d'Erdene Zuu | Erdene Zuu Monastery | ouvrage | 26 | libre | pas encore cherché |
| 106 | Monténégro (MNE) | Notre-Dame-du-Rocher (Perast) | Our Lady of the Rocks | ouvrage | 26 | libre | pas encore cherché |
| 107 | Nigéria (NGA) | Zuma Rock | Zuma Rock | nature | 26 | site naturel | pas encore cherché |
| 108 | Qatar (QAT) | Musée d'art islamique de Doha | Museum of Islamic Art, Doha | ouvrage | 26 | protégé | pas encore cherché |
| 109 | Singapour (SGP) | Hôtel Raffles | Raffles Hotel | ouvrage | 26 | libre | pas encore cherché |
| 110 | Gabon (GAB) | Parc national de la Lopé | Lopé National Park | nature | 25 | site naturel | pas encore cherché |
| 111 | Namibie (NAM) | Dunes de Sossusvlei | Sossusvlei | nature | 25 | site naturel | pas encore cherché |
| 112 | Dominique (DMA) | Boiling Lake | Boiling Lake | nature | 24 | site naturel | pas encore cherché |
| 113 | Lesotho (LSO) | Chutes de Maletsunyane | Maletsunyane Falls | nature | 24 | site naturel | pas encore cherché |
| 114 | Macédoine du Nord (MKD) | Église Saint-Jean de Kaneo (Ohrid) | Church of St. John at Kaneo | ouvrage | 24 | libre | pas encore cherché |
| 115 | Tadjikistan (TJK) | Lac Iskanderkoul | Iskanderkul | nature | 24 | site naturel | pas encore cherché |
| 116 | Antigua-et-Barbuda (ATG) | Nelson's Dockyard | Nelson's Dockyard | ouvrage | 23 | libre | pas encore cherché |
| 117 | Bangladesh (BGD) | Mosquée aux soixante dômes | Sixty Dome Mosque | ouvrage | 23 | libre | pas encore cherché |
| 118 | Madagascar (MDG) | Allée des baobabs | Avenue of the Baobabs | nature | 23 | site naturel | pas encore cherché |
| 119 | Belize (BLZ) | Xunantunich | Xunantunich | ouvrage | 22 | libre | pas encore cherché |
| 120 | Chypre (CYP) | Rocher d'Aphrodite | Petra tou Romiou | nature | 22 | site naturel | pas encore cherché |
| 121 | Somalie (SOM) | Laas Geel | Laas Geel | ouvrage | 22 | libre | pas encore cherché |
| 122 | Andorre (AND) | Casa de la Vall | Casa de la Vall | ouvrage | 21 | libre | pas encore cherché |
| 123 | Ghana (GHA) | Château de Cape Coast | Cape Coast Castle | ouvrage | 20 | libre | pas encore cherché |
| 124 | Saint-Marin (SMR) | Tour Guaita | Guaita | ouvrage | 20 | libre | pas encore cherché |
| 125 | São Tomé et Príncipe (STP) | Pico Cão Grande | Pico Cão Grande | nature | 20 | site naturel | pas encore cherché |
| 126 | Malaisie (MYS) | Bâtiment Sultan Abdul Samad | Sultan Abdul Samad Building | ouvrage | 19 | libre | pas encore cherché |
| 127 | Niger (NER) | Grande mosquée d'Agadez | Grand Mosque of Agadez | ouvrage | 19 | libre | pas encore cherché |
| 128 | Chili (CHL) | Moaï d'Ahu Tongariki (île de Pâques) | Ahu Tongariki | ouvrage | 18 | libre | pas encore cherché |
| 129 | Liberia (LBR) | Parc national de Sapo | Sapo National Park | nature | 18 | site naturel | pas encore cherché |
| 130 | Luxembourg (LUX) | Pont Adolphe | Adolphe Bridge | ouvrage | 18 | libre | pas encore cherché |
| 131 | République dominicaine (DOM) | Alcázar de Colón | Alcázar de Colón | ouvrage | 18 | libre | pas encore cherché |
| 132 | Maldives (MDV) | Mosquée du Vendredi de Malé | Hukuru Miskiy | ouvrage | 16 | libre | pas encore cherché |
| 133 | Sierra Leone (SLE) | Île de Bunce | Bunce Island | ouvrage | 16 | libre | pas encore cherché |
| 134 | Bolivie (BOL) | Porte du Soleil (Tiwanaku) | Gate of the Sun | ouvrage | 15 | libre | pas encore cherché |
| 135 | Jamaïque (JAM) | Chutes de Dunn's River | Dunn's River Falls | nature | 15 | site naturel | pas encore cherché |
| 136 | Kosovo (UNK) | Forteresse de Prizren | Prizren Fortress | ouvrage | 15 | libre | pas encore cherché |
| 137 | Cuba (CUB) | Château du Morro (La Havane) | Morro Castle (Havana) | ouvrage | 14 | libre | pas encore cherché |
| 138 | Liban (LBN) | Temple de Bacchus (Baalbek) | Temple of Bacchus | ouvrage | 14 | libre | pas encore cherché |
| 139 | Mauritanie (MRT) | Mosquée de Chinguetti | Mosque of Chinguetti | ouvrage | 14 | libre | pas encore cherché |
| 140 | Sénégal (SEN) | Maison des Esclaves (Gorée) | House of Slaves | ouvrage | 14 | libre | pas encore cherché |
| 141 | Surinam (SUR) | Cathédrale Saints-Pierre-et-Paul de Paramaribo | Cathedral Basilica of Saints Peter and Paul, Paramaribo | ouvrage | 14 | à vérifier | pas encore cherché |
| 142 | Moldavie (MDA) | Orheiul Vechi | Orheiul Vechi | ouvrage | 13 | libre | pas encore cherché |
| 143 | Burundi (BDI) | Chutes de la Kagera (Karera) | Karera Falls | nature | 12 | site naturel | pas encore cherché |
| 144 | Guatemala (GTM) | Temple I de Tikal | Tikal Temple I | ouvrage | 12 | libre | pas encore cherché |
| 145 | Sainte-Lucie (LCA) | Gros Piton | Pitons (Saint Lucia) | nature | 12 | site naturel | pas encore cherché |
| 146 | Angola (AGO) | Forteresse São Miguel de Luanda | Fortress of São Miguel | ouvrage | 11 | libre | pas encore cherché |
| 147 | Îles Salomon (SLB) | Lagon de Marovo | Marovo Lagoon | nature | 11 | site naturel | pas encore cherché |
| 148 | Oman (OMN) | Fort de Nizwa | Nizwa Fort | ouvrage | 11 | libre | pas encore cherché |
| 149 | Indonésie (IDN) | Borobudur | Borobudur | ouvrage | 9 | libre | pas encore cherché |
| 150 | Tonga (TON) | Trilithe Haʻamonga ʻa Maui | Haʻamonga ʻa Maui | ouvrage | 9 | libre | pas encore cherché |
| 151 | Érythrée (ERI) | Qohaito | Qohaito | ouvrage | 8 | libre | pas encore cherché |
| 152 | Paraguay (PRY) | Mission jésuite de Trinidad | Jesuit Missions of La Santísima Trinidad de Paraná | ouvrage | 8 | libre | pas encore cherché |
| 153 | Trinité-et-Tobago (TTO) | Red House (Port-d'Espagne) | Red House (Trinidad and Tobago) | ouvrage | 8 | à vérifier | pas encore cherché |
| 154 | Burkina Faso (BFA) | Grande mosquée de Bobo-Dioulasso | Grand Mosque of Bobo-Dioulasso | ouvrage | 7 | libre | pas encore cherché |
| 155 | Mozambique (MOZ) | Forteresse São Sebastião (île de Mozambique) | Fortress of São Sebastião | ouvrage | 7 | libre | pas encore cherché |
| 156 | Slovénie (SVN) | Île de Bled | Bled Island | ouvrage | 7 | libre | pas encore cherché |
| 157 | Soudan (SDN) | Pyramides de Méroé | Pyramids of Meroë | ouvrage | 7 | libre | pas encore cherché |
| 158 | Eswatini (SWZ) | Rocher de Sibebe | Sibebe | nature | 6 | site naturel | pas encore cherché |
| 159 | République centrafricaine (CAF) | Chutes de Boali | Boali Falls | nature | 6 | site naturel | pas encore cherché |
| 160 | Arabie Saoudite (SAU) | Qasr al-Farid (Hégra) | Qasr al-Farid | ouvrage | 5 | libre | pas encore cherché |
| 161 | Émirats arabes unis (ARE) | Fort Al Fahidi | Al Fahidi Fort | ouvrage | 5 | libre | pas encore cherché |
| 162 | Tchad (TCD) | Arche d'Aloba (Ennedi) | Aloba Arch | nature | 5 | site naturel | pas encore cherché |
| 163 | Barbade (BRB) | Moulin de Morgan Lewis | Morgan Lewis Windmill | ouvrage | 4 | libre | pas encore cherché |
| 164 | Suisse (CHE) | Cervin | Matterhorn | nature | 4 | site naturel | pas encore cherché |
| 165 | Palaos (Palau) (PLW) | Rock Islands | Rock Islands Southern Lagoon | nature | 3 | site naturel | pas encore cherché |
| 166 | Panama (PAN) | Écluses de Miraflores (canal de Panama) | Miraflores Locks | ouvrage | 3 | à vérifier | pas encore cherché |
| 167 | Papouasie-Nouvelle-Guinée (PNG) | Parlement de Port Moresby | Parliament House, Port Moresby | ouvrage | 3 | à vérifier | pas encore cherché |
| 168 | Bahamas (BHS) | Queen's Staircase | Queen's Staircase | ouvrage | 2 | libre | pas encore cherché |
| 169 | Grenade (GRD) | Fort George (Saint-Georges) | Fort George, Grenada | ouvrage | 2 | libre | pas encore cherché |
| 170 | Samoa (WSM) | To Sua Ocean Trench | To Sua Ocean Trench | nature | 2 | site naturel | pas encore cherché |
| 171 | Uruguay (URY) | Colonia del Sacramento | Historic Quarter of the City of Colonia del Sacramento | ouvrage | 2 | libre | pas encore cherché |
| 172 | Taïwan (TWN) | Gorges de Taroko | Taroko Gorge | nature | 1 | site naturel | pas encore cherché |
| 173 | Guinée-Bissau (GNB) | Archipel des Bijagos | Bijagós Archipelago | nature | 0 | site naturel | pas encore cherché |
