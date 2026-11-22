# Direction artistique des monuments (21/11) : face, coupe des sols et socles, recadrage, palette de quatre tons.
# az : azimut de la caméra (Blender, degrés) ; z : part de la hauteur coupée en bas ; boite : part gardée en x et y
# (x0, x1, y0, y1, de 0 à 1 sur l'emprise) ; pal : ombre, moyen, clair, lumière (posée sur les parties grises,
# les parties colorées gardent leur teinte poussée) ; sans pal : couleurs d'origine poussées et éclaircies.
EXCLUS = {  # paysages (déjà décidé) puis illisibles en petit, à remplacer
    'AUS', 'BOL-Q61750', 'BRA-Q2844', 'CHN', 'CPV-Q464913', 'CRI', 'JPN', 'MEX-Q172613', 'MMR-Q29317', 'NZL',
    'KEN-Q379080', 'PAK', 'PAK-Q5725',
}
R = {
    'ARE-Q12495': dict(az=225, pal=('#22324a', '#5a7896', '#a9c4dc', '#eef6ff')),
    'ARE-Q695604': dict(az=270, z=0.04),   # peint d'après photo (Sheikh Zayed Mosque view.jpg, Wikiemirati, CC BY-SA 4.0), sans palette
    'ARM-Q684072': dict(az=315, pal=('#3e3a36', '#7d7468', '#b9ad9b', '#e8dfcf')),
    'AUS-Q45178': dict(az=315, z=0.06, boite=(0.12, 0.88, 0.1, 0.9), pal=('#5b3d2a', '#a77b56', '#e9dcc6', '#fffaf0')),
    'BEL-Q180901': dict(az=0, boite=(0, 1, 0, 0.82)),   # peint d'après photo (Zairon, CC BY-SA 4.0),   # acier foncé au rendu (ACIER='#b4bac2' ACIER_RUG=0.08 ACIER_ENV=photo du Taj Mahal : reflets d'un ciel nuageux), modèle d'origine
    'BIH': dict(az=90, z=0.04),   # Thingiverse 1072899, peint d'après photo
    'BGD-Q799893': dict(az=315, z=0.06),
    'BGR': dict(az=45, pal=('#4a4a48', '#9a958a', '#dcd6c8', '#fbf8f0')),
    'BGR-Q193241': dict(az=45, z=0.15),
    'BRA': dict(az=270, pal=('#5d5a52', '#a8a395', '#e2ded2', '#fbfaf5')),
    'BRA-Q2844': dict(az=300, sans_vert=1, pal=('#3c4250', '#8a93a3', '#d8dde5', '#ffffff')),
    'CAN-Q134883': dict(az=0, pal=('#3f3a35', '#8a8070', '#cfc5b3', '#f6f0e4')),
    'CHL-Q20350': dict(az=300),
    'CHN-Q125445': dict(az=45, z=0.2, boite=(0.28, 0.72, 0.28, 0.72)),
    'CHN-Q80290': dict(az=315),
    'DEU': dict(az=270, boite=(0.3, 0.7, 0, 1)),
    'DEU-Q4152': dict(az=315, z=0.55),   # peint d'après photo (Wilfredor, CC0), sans palette
    'DEU-Q4176': dict(az=315, pal=('#3a3430', '#7a6e62', '#b9ab98', '#e6dccb')),
    'EGY': dict(az=90),
    'EGY-Q130958': dict(az=225),
    'EGY-Q134140': dict(az=270),
    'ESP-Q48435': dict(az=315, pal=('#4a3828', '#94765a', '#cfb48e', '#f2e2c2')),
    'ETH': dict(az=315, pal=('#4a2418', '#94503a', '#cf8a66', '#f2c6a2')),
    'ETH-Q5832': dict(az=0),
    'FIN': dict(az=45, pal=('#4d5866', '#9aa6b4', '#e4eaf0', '#ffffff')),
    'FJI-Q853256': dict(az=135),
    'FRA': dict(az=300, pal=('#4a3520', '#8f6c3e', '#c9a05e', '#f0d9a0')),   # jaune-brun de 1907, repris en 2024 (paris.fr)
    'GBR': dict(az=315),
    'GBR-Q39671': dict(az=0, z=0.12, el=0.9, pal=('#3e3a34', '#7f776a', '#bdb3a0', '#e9e2d2')),
    'GEO-Q1152972': dict(az=315, pal=('#4a3d30', '#9a8466', '#d8c4a0', '#f7ecd6')),
    'GEO-Q1262226': dict(az=225, z=0.1),
    'GRD-Q23831971': dict(az=45, pal=('#3e3c3a', '#878079', '#c8c0b4', '#efe9df')),
    'GRC': dict(az=60, el=0.15, pal=('#5b4a35', '#a68f6a', '#dccaa2', '#f7eedb')),   # Thingiverse 3222773 (Shadowcraft_Designs, CC BY), peint d'après photo, marbre doré
    'HRV-Q391973': dict(az=315, pal=('#4f4434', '#a39276', '#e3d5b8', '#fffaee')),
    'HUN': dict(az=270, boite=(0.25, 0.75, 0, 1)),
    'IDN-Q42798': dict(az=0),   # stupa seul : Thingiverse 1014473, peint d'après photo
    'IDN-Q47721': dict(az=0, pal=('#3a2a33', '#7e5a4f', '#c09272', '#f0d3a8')),
    'IND': dict(az=0),   # peint d'après photo (Taj Mahal (Edited).jpeg, Yann / Jim Carter, CC BY-SA 4.0), sans palette
    'IRN': dict(az=90, tout=1, pal=('#3e3a34', '#7f776a', '#bdb3a0', '#e9e2d2')),   # colonne au chapiteau à double taureau : Sketchfab 07fc9264 (MohammadRajabloo, CC BY), teintes de pierre
    'IRQ': dict(az=240, pal=('#5a3420', '#b0703a', '#e8b064', '#fbe2a6')),
    'IRQ-Q170047': dict(az=0),
    'ITA': dict(az=0, pal=('#5a3e24', '#a87e4c', '#dcb47c', '#f8e4b8')),
    'ITA-Q179900': dict(az=225, pal=('#5e5850', '#aaa294', '#e8e2d6', '#fffcf6')),
    'JOR-Q5788': dict(az=270),
    'JPN-Q183536': dict(az=0),
    'JPN-Q188754': dict(az=270),   # remplaçant : Thingiverse 3742939, peint d'après photo
    'MAR': dict(az=0),
    'MAR-Q3551': dict(az=45),
    'MAR-Q41346': dict(az=225),
    'MEX': dict(az=45, pal=('#4e4030', '#9c8566', '#d6c29c', '#f5ead2')),
    'MMR': dict(az=0),   # Shwedagon : Sketchfab ffca3e04 (kaungkaung159, CC BY), or saturé au rendu (OR='#e7bf61', RETIRER=Object_4 : signature)
    'MYS-Q83063': dict(az=270, z=0.12, pal=('#1f2d52', '#5f7fb0', '#b9d0ef', '#f4f9ff')),
    'NPL': dict(az=0, z=0.1, boite=(0.2, 0.8, 0.2, 0.8), pal=('#5a5448', '#aaa190', '#eae4d6', '#fffcf4')),
    'PAK-Q500983': dict(az=45, z=0.05),   # peint d'après photo (Ali Mujtaba, CC BY-SA 4.0), sans palette
    'PRT': dict(az=300, pal=('#4b4258', '#a8977f', '#e8d6b2', '#fff6e0')),
    'ROU': dict(az=315, z=0.42),
    'PSE': dict(az=292, el=0.15),   # Dôme du Rocher reconstruit dans Blender (outils/dome_rocher.py), peint d'après photo ; toit de l'octogone grisé au rendu (TOIT_OCT='#8d97a1:0.8')
    'RUS': dict(az=315),
    'SAU-Q486080': dict(az=45),
    'SVK-Q593311': dict(az=45, z=0.15, pal=('#505660', '#a5abb4', '#e8ebef', '#ffffff')),
    'SYR-Q5747': dict(az=315),
    'TUR': dict(az=90),   # remplaçant : Thingiverse 1459005, peint d'après photo
    'TWN-Q83101': dict(az=315, pal=('#173a3c', '#3f8a86', '#8fd0c4', '#e2fbf4')),
    'USA': dict(az=315),
    'USA-Q29294': dict(az=315, tout=1, pal=('#1c2638', '#46597a', '#8ea4c4', '#d8e4f4')),
    'BLR': dict(az=300, z=0.18, boite=(0.28, 0.84, 0.22, 0.81), sans_vert=1),   # château de Mir : Sketchfab 11b6286f (omegian, CC BY), photogrammétrie, terrain coupé
    'BOL': dict(az=195, el=0.2),   # remplaçant : porte du Soleil seule, face à la frise de Viracocha, Sketchfab d577a51c (AlbertGregl, CC BY)
    'KHM': dict(az=300),   # remplaçant : Angkor Vat stylisé, Sketchfab 08965fc0 (pangalvlogs, CC BY)
    'KWT': dict(az=270, el=0.2),   # tours du Koweït : Sketchfab f10f1407 (ASRADesigning, CC BY)
    'ISL': dict(az=270, el=0.2),   # de face : cache la coupole de l'abside, trop bulbeuse ;   # Hallgrímskirkja : Sketchfab 0ccdf642 (OMpPot, CC BY-NC), bloc parasite retiré, peint d'après photo (Steinninn, CC BY 4.0)
    'NOR': dict(az=315),   # Borgund : Thingiverse 1816873 (Snorri, CC BY-NC), peint d'après photo (mendhak, CC BY-SA 2.0)
    'ESP-Q47476': dict(az=45, el=0.35, tout=1, pal=('#5e5850', '#aaa294', '#e8e2d6', '#fffcf6')),   # second monument : fontaine des Lions de l'Alhambra, Sketchfab b7bdacc4 (EternalEchoesVR, CC BY), marbre blanc
}
