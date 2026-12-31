// Catalogue de lieux et modèles de voyage.
// Un lieu : id: [nom, lat, lon, une ligne]. Les modèles ne servent qu'au premier démarrage ou au bouton "Modèles".
window.PLACES = {   // id: [nom, lat, lon, ce qu'on y trouve, spécialité à goûter]
  tokyo: ["Tokyo", 35.7030, 139.7905, "Kuramae et Asakusa, le côté calme de la ville", "monjayaki et sushi"],
  enoshima: ["Enoshima", 35.3060, 139.4800, "Île, surf et vue sur le Fuji par temps clair", "shirasu, minuscules poissons blancs sur du riz"],
  kamakura: ["Kamakura", 35.3190, 139.5505, "Grand Bouddha et temples en forêt", "shirasu, minuscules poissons blancs sur du riz"],
  hakone: ["Hakone", 35.2015, 139.0320, "Lac Ashi, onsens et routes panoramiques", "œufs noirs d'Owakudani, cuits dans la source"],
  kawaguchiko: ["Kawaguchiko", 35.5000, 138.7640, "Le lac du Fuji le plus animé", "hoto, grosses nouilles au miso et au potiron"],
  motosu: ["Lac Motosu", 35.4700, 138.6010, "Le lac du Fuji le plus calme, pour camper"],
  venus: ["Venus Line", 36.1035, 138.1960, "Route de crête entre Kirigamine et Utsukushigahara"],
  matsumoto: ["Matsumoto", 36.2370, 137.9695, "Château noir et vieux quartiers au pied des Alpes", "soba, et sanzoku-yaki, un grand poulet frit"],
  narai: ["Narai-juku", 35.9665, 137.8125, "Longue rue de relais en bois sur le Nakasendo", "soba et gohei-mochi, riz grillé au miso"],
  tsumago: ["Tsumago", 35.5776, 137.5955, "Village-étape préservé, sentier vers Magome", "gohei-mochi, riz grillé au miso"],
  okuhida: ["Shin-Hotaka", 36.2840, 137.5750, "Okuhida : bains en plein air et téléphérique", "hoba miso, grillé sur une feuille de magnolia"],
  takayama: ["Takayama", 36.1408, 137.2580, "Vieille ville, marchés du matin, bœuf de Hida", "bœuf de Hida et ramen de Takayama"],
  shirakawago: ["Shirakawa-go", 36.2560, 136.9065, "Maisons à grands toits de chaume", "gohei-mochi, riz grillé au miso"],
  gujo: ["Gujo Hachiman", 35.7486, 136.9600, "Petite ville d'eau, château sur la colline", "keichan, poulet mariné au miso"],
  kanazawa: ["Kanazawa", 36.5700, 136.6560, "Jardin Kenroku-en, marché Omicho", "bol de poisson cru au marché Omicho"],
  hikone: ["Hikone", 35.2740, 136.2560, "Château d'origine au bord du lac Biwa", "bœuf d'Omi"],
  kyoto: ["Kyoto", 35.0040, 135.7705, "Temples à l'aube, ruelles le soir", "obanzai, petits plats de saison"],
  miyama: ["Miyama", 35.3110, 135.6210, "Hameau de chaume habité, belle route 162", "soba, et glace au lait de Miyama"],
  amano: ["Amanohashidate", 35.5580, 135.1830, "Langue de sable plantée de pins", "asari-don, riz aux palourdes"],
  ine: ["Ine", 35.6740, 135.2870, "Maisons-bateaux au ras de l'eau", "sériole en sashimi"],
  nara: ["Nara", 34.6830, 135.8330, "Todai-ji et daims en liberté", "kakinoha-zushi, sushi en feuille de kaki"],
  yoshino: ["Yoshino", 34.3680, 135.8600, "Montagne aux cerisiers, temples", "kakinoha-zushi, sushi en feuille de kaki"],
  koyasan: ["Koyasan", 34.2130, 135.5850, "Dormir dans un temple, cimetière Okunoin", "cuisine des moines et tofu de sésame"],
  osaka: ["Osaka", 34.6660, 135.5010, "Street food, bars, Shinsekai", "takoyaki, okonomiyaki et kushikatsu"],
  himeji: ["Himeji", 34.8330, 134.6930, "Le plus grand château d'origine du pays", "oden à la sauce soja et au gingembre"],
  hongu: ["Kumano Hongu", 33.8390, 135.7730, "Sanctuaire, onsens de Yunomine et Kawayu", "mehari-zushi, riz en feuille de moutarde"],
  nachi: ["Nachi", 33.6720, 135.8890, "Cascade de 133 m et pagode rouge", "thon de Katsuura"],
  shirahama: ["Shirahama", 33.6800, 135.3500, "Plage blanche et bains face à l'océan", "poisson du marché Toretore"],
  ise: ["Ise", 34.4590, 136.7230, "Le sanctuaire le plus sacré du Japon", "Ise udon, puis un akafuku"],
  toba: ["Toba", 34.4870, 136.8440, "Embarquement du ferry pour Irago", "huîtres et coquillages grillés"],
  irago: ["Cap Irago", 34.5850, 137.0190, "Phare et plage au bout de la péninsule", "o-asari, grosses palourdes grillées"],
  hamamatsu: ["Hamamatsu", 34.7060, 137.7340, "Berceau de Suzuki, Yamaha et Honda ; anguille", "anguille et gyoza"],
  dogashima: ["Dogashima", 34.7820, 138.7670, "Côte ouest d'Izu, coucher de soleil"],
  shimoda: ["Shimoda", 34.6760, 138.9450, "Plages et petit port au sud d'Izu", "kinmedai mijoté au soja"],
  shuzenji: ["Shuzenji", 34.9710, 138.9280, "Village d'onsen, bambous et rivière", "soba au wasabi d'Izu"],
  kusatsu: ["Kusatsu", 36.6220, 138.5960, "Grande source chaude au centre du village", "manju tout chauds"],
  shibu: ["Shibu Onsen", 36.7340, 138.4330, "Ruelles et bains publics en bois", "soba de Shinshu"],
  nikko: ["Nikko", 36.7560, 139.6000, "Sanctuaires et lacets d'Irohazaka", "yuba, peau de tofu"]
};

// Ce qui se dresse sur la carte : [objet, lat, lon, angle]. En vue large, les premiers passent devant.
window.REPERES = [
  ["pagode", 35.5012, 138.8010, 0.4], ["torii", 35.2037, 139.0247, 2.1], ["chateau", 36.2387, 137.9690, 0.3], ["gassho", 36.2572, 136.9060, 0.8], ["tour", 35.6586, 139.7454, 0], ["chateau", 34.6873, 135.5259, 0.2], ["pagode", 34.9805, 135.7477, 0.2], ["temple", 34.2130, 135.5850, 0.5],
  ["pagode", 35.7148, 139.7967, 0.3], ["torii", 35.6764, 139.6993, 0], ["chateau", 35.7530, 136.9614, 0.6], ["chateau", 35.2765, 136.2517, 0.4], ["gassho", 35.3113, 135.6220, 1.3], ["gassho", 36.1316, 137.2350, 1.1], ["tente", 35.4715, 138.5650, 2.2], ["bain", 36.2780, 137.5660, 0.4],
  ["torii", 34.9671, 135.7727, 0.3], ["temple", 34.6890, 135.8398, 0], ["chateau", 34.8394, 134.6939, 0.3], ["pagode", 33.6720, 135.8890, 0.7], ["torii", 33.8366, 135.7746, 1.9], ["torii", 34.4590, 136.7230, 1.5], ["temple", 36.7581, 139.5990, 0.4], ["temple", 34.3683, 135.8586, 0.8], ["temple", 35.3168, 139.5358, 0.2],
  ["phare", 34.5794, 137.0163, 0], ["phare", 34.6604, 138.9740, 0], ["phare", 35.2997, 139.4760, 0], ["tour", 34.6525, 135.5063, 0], ["bain", 36.6228, 138.5966, 0.2], ["bain", 36.7340, 138.4330, 0.9], ["bain", 33.6800, 135.3500, 1.4], ["bain", 34.9710, 138.9280, 0.6]
];

// Infos pratiques relevées en décembre 2026, une source par ligne ; à revérifier avant de partir.
// t : ce qu'on lit. de, a : première et dernière arrivée possibles, pour prévenir si l'horaire du jour tombe à côté.
window.INFOS = {
  "Meiji-jingu": { t: "Ouvert du lever au coucher du soleil", src: "https://www.mlit.go.jp/tagengo-db/H30-00511.html" },
  "Musée en plein air de Hakone": { de: "9:00", a: "16:30", t: "De 9:00 à 17:00, toute l'année", src: "https://aumo.jp/articles/52696" },
  "Pause à Kirigamine": { t: "Venus Line fermée l'hiver, de mi-novembre à mi-avril environ", src: "https://www.pref.nagano.lg.jp/suwaken/documents/toukiheisa.pdf" },
  "Plateau d'Utsukushigahara": { t: "Musée en plein air de 9:00 à 16:30, fermé de début novembre à fin avril", src: "https://rurubu.jp/andmore/spot/80018853" },
  "Château de Matsumoto": { de: "8:30", a: "16:30", t: "Dernière entrée 16:30, fermé du 29 au 31 décembre", src: "https://www.mlit.go.jp/tagengo-db/R4-00213.html" },
  "Kamikochi en bus": { t: "Ouvert de mi-avril au 15 novembre", src: "https://www.pref.nagano.lg.jp/matsuchi/matsuchi-kankyo/kotsukisei.html" },
  "Téléphérique de Shin-Hotaka": { de: "8:30", a: "15:45", t: "De 8:30 à 16:00 environ, selon la saison", src: "https://www.triptojapan.com/ja/places/shinhotaka-ropeway/DniGHiiFQx2mry7i75uv0A" },
  "Hida no Sato": { de: "8:30", a: "16:30", t: "De 8:30 à 17:00, toute l'année", src: "https://www.mapple.net/spot/21000620/" },
  "Marché du matin de Miyagawa": { de: "7:00", a: "11:30", t: "Tous les jours, jusqu'à midi", src: "https://www.gltjp.com/ja/directory/item/12095/" },
  "Château de Gujo Hachiman": { de: "9:00", a: "16:30", t: "De 9:00 à 17:00, 16:30 en hiver, fermé du 20 décembre au 10 janvier", src: "https://www.kankou-gifu.jp/spot/detail_1155.html" },
  "Château de Hikone": { de: "8:30", a: "16:30", t: "De 8:30 à 17:00, dernière entrée 16:30", src: "https://weathernews.jp/s/sakura/spot/285/" },
  "Canaux d'Omihachiman": { de: "10:00", a: "15:00", t: "Bateaux de 10:00 à 15:00, 16:00 en été", src: "https://www.mlit.go.jp/tagengo-db/R4-00574.html" },
  "Todai-ji": { de: "7:30", a: "17:00", t: "De 7:30 à 17:30, de 8:00 à 17:00 en hiver", src: "https://www.gltjp.com/ja/directory/item/11813/" },
  "Okunoin de nuit": { t: "Visites guidées de nuit sur réservation", src: "https://activityjapan.com/publish/plan/32376" },
  "Château d'Osaka": { de: "9:00", a: "17:30", t: "De 9:00 à 18:00, dernière entrée 17:30", src: "https://watabi.org/articles/osaka-castle-guide" },
  "Garan et temple Kongobu-ji": { de: "8:30", a: "16:30", t: "Temple de 8:30 à 17:00, dernière entrée 16:30", src: "https://www.nap-camp.com/mag/124456" },
  "Ryujin Onsen": { de: "7:00", a: "20:40", t: "De 7:00 à 21:00, dernière entrée 20:40", src: "https://www.yukoyuko.net/onsen/spot/h0001502" },
  "Ferry Toba-Irago": { t: "Une quinzaine de motos par bateau", src: "https://skyticket.jp/ferry/isewan/" },
  "Musée Suzuki ou Yamaha": { de: "9:00", a: "15:30", t: "Musée Suzuki de 9:00 à 16:30, sur réservation, fermé le lundi", src: "https://www.suzuki.co.jp/release/d/2025/1023a/" }
};

{
  // a("texte", "détail", lat, lon) : une activité ; la position est facultative
  // $(…, { min, h, ou, fort }) : durée en minutes, heure fixe, étape où elle se passe, temps fort du jour (grande image).
  // Le temps fort reste un conseil du site, rangé à part : un jour ne contient que ce qui est sauvegardé
  const forts = window.FORTS = [];
  const a = (t, d = "", lat, lon) => lat ? { t, d, lat, lon, ok: false } : { t, d, ok: false }, $ = (a, { fort, ...o }) => { if (fort && !forts.includes(a.t)) forts.push(a.t); return { ...a, ...o }; };
  // go : heure de départ. Durées et heures sont des propositions, tout se modifie sur la page
  const day = (go, title, stops, night, acts, note = "") => ({ title, stops, night, acts, note, go });

  const debut = [
    day("15:00", "Atterrir en douceur", ["tokyo"], "Kuramae, petit hôtel ou auberge", [
      $(a("Senso-ji", "Plus beau à la tombée de la nuit, quand la foule est partie", 35.7148, 139.7967), { min: 60, h: "18:30", fort: true }),
      $(a("Cafés de Kuramae", "Quartier d'ateliers au bord de la Sumida", 35.7030, 139.7905), { min: 60 }),
      $(a("Yanaka Ginza", "Rue commerçante à l'ancienne", 35.7276, 139.7650), { min: 75 })
    ], "Journée sans moto, le temps d'encaisser le décalage horaire."),
    day("8:00", "Tokyo à pied", ["tokyo"], "Kuramae, petit hôtel ou auberge", [
      $(a("Meiji-jingu", "Forêt et sanctuaire, tôt le matin", 35.6764, 139.6993), { min: 90, fort: true }),
      $(a("Shimokitazawa", "Fripes, disquaires, cafés", 35.6615, 139.6680), { min: 180, h: "11:30" }),
      $(a("Golden Gai", "Bars minuscules, faciles à fréquenter en solo", 35.6938, 139.7046), { min: 120, h: "20:30" }),
      $(a("Confirmer l'heure de retrait de la moto", "Permis, traduction officielle, passeport, carte ETC"), { min: 15 })
    ]),
    day("10:00", "Sortir par l'océan", ["enoshima", "hakone"], "Ryokan avec onsen près du lac Ashi", [
      $(a("Récupérer la moto", "Viser l'ouverture pour sortir de Tokyo avant la chaleur"), { min: 45 }),
      $(a("Route 134 le long de la mer", "Pause à Enoshima", 35.3000, 139.4810), { min: 45 }),
      $(a("Musée en plein air de Hakone", "Sculptures face aux montagnes", 35.2446, 139.0513), { min: 120 }),
      $(a("Torii dans le lac Ashi", "File d'attente en journée, calme au petit matin", 35.2037, 139.0247), { min: 30, fort: true })
    ], "Première journée de conduite à gauche : prendre son temps."),
    day("8:30", "Tourner autour du Fuji", ["kawaguchiko", "motosu"], "Camping ou cabane au bord du lac Motosu", [
      $(a("Route de crête au-dessus du lac Ashi", "Ashinoko Skyline, route à péage", 35.2100, 138.9850), { min: 30 }),
      $(a("Pagode Chureito", "Environ 400 marches, vue sur le Fuji", 35.5012, 138.8010), { min: 75, fort: true }),
      $(a("Rive nord-ouest du lac Motosu", "La vue dessinée sur l'ancien billet de 1 000 yens", 35.4715, 138.5650), { min: 45 })
    ], "Le Fuji se dégage surtout tôt le matin. Il fait frais la nuit à 900 m."),
    day("8:00", "La grande route de crête", ["venus", "matsumoto"], "Centre de Matsumoto", [
      $(a("Pause à Kirigamine", "Prairies d'altitude, vue sur les Alpes", 36.1035, 138.1480), { min: 30 }),
      $(a("Plateau d'Utsukushigahara", "Le bout de la Venus Line, vers 2 000 m", 36.2230, 138.1300), { min: 60 }),
      $(a("Château de Matsumoto", "Donjon noir d'origine, au milieu de ses douves", 36.2387, 137.9690), { min: 75, fort: true }),
      $(a("Rue Nakamachi", "Entrepôts anciens, bars et soba", 36.2335, 137.9720), { min: 60 })
    ], "La plus longue journée de la première semaine : partir tôt et faire le plein avant la Venus Line."),
    day("8:00", "Bains au pied des 3 000 m", ["okuhida"], "Auberge avec bain en plein air, Okuhida", [
      $(a("Kamikochi en bus", "Fermé aux véhicules privés : laisser la moto à Sawando et prendre la navette", 36.2490, 137.6380), { min: 240, fort: true }),
      $(a("Téléphérique de Shin-Hotaka", "Terrasse à plus de 2 100 m", 36.2875, 137.5720), { min: 90 }),
      $(a("Bain en plein air au bord de la rivière", "Avoir une petite serviette sur soi", 36.2780, 137.5660), { min: 60 })
    ], "Kamikochi prend facilement une demi-journée. À choisir avec le téléphérique si la météo est moyenne."),
    day("9:30", "Pause à Takayama", ["takayama"], "Vieille ville de Takayama", [
      $(a("Quartier de Sanmachi", "Maisons de marchands et brasseries de saké", 36.1405, 137.2595), { min: 90 }),
      $(a("Hida no Sato", "Maisons rurales en plein air", 36.1316, 137.2350), { min: 90, fort: true }),
      $(a("Bœuf de Hida", "En sushi dans la rue ou grillé le soir", 36.1425, 137.2585), { min: 75, h: "18:30" })
    ], "Étape courte exprès : lessive, sieste, bière."),
    day("9:00", "Toits de chaume et rivières", ["shirakawago", "gujo"], "Auberge à Gujo Hachiman", [
      $(a("Marché du matin de Miyagawa", "Avant de prendre la route", 36.1440, 137.2590), { min: 60 }),
      $(a("Belvédère d'Ogimachi", "La vue classique sur Shirakawa-go", 36.2627, 136.9082), { min: 90, fort: true }),
      $(a("Château de Gujo Hachiman", "Montée courte, vue sur la ville", 35.7530, 136.9613), { min: 60 }),
      $(a("Ruelles d'eau de Gujo", "Canaux, sources et baignade en rivière l'été", 35.7487, 136.9590), { min: 75 })
    ]),
    day("8:30", "Le lac Biwa, puis Kyoto", ["hikone", "kyoto"], "Machiya ou guesthouse à Kyoto", [
      $(a("Château de Hikone", "Donjon d'origine, jardin Genkyu-en", 35.2764, 136.2518), { min: 105, fort: true }),
      $(a("Canaux d'Omihachiman", "Pause goûter au bord de l'eau", 35.1400, 136.0890), { min: 60 }),
      $(a("Pontocho", "Ruelle de restaurants le long de la Kamo", 35.0048, 135.7708), { min: 90, h: "19:00" })
    ], "Garer la moto pour la nuit : demander un parking au logement avant de réserver."),
    day("9:30", "Kyoto à l'aube, Miyama l'après-midi", ["miyama", "kyoto"], "Machiya ou guesthouse à Kyoto", [
      $(a("Fushimi Inari", "Avant 7 h, les allées sont presque vides", 34.9671, 135.7727), { min: 120, h: "6:00", fort: true }),
      $(a("Route 162", "Cèdres et virages au nord de Kyoto", 35.1530, 135.6330), { min: 20 }),
      $(a("Hameau de Kayabuki no Sato", "Toits de chaume, encore habité", 35.3117, 135.6217), { min: 75 })
    ])
  ];

  const alpes = [
    ...debut,
    day("8:30", "Des daims aux moines", ["nara", "koyasan"], "Shukubo : une chambre dans un temple", [
      $(a("Todai-ji", "Le grand Bouddha de bronze", 34.6890, 135.8398), { min: 105, fort: true }),
      $(a("Montée vers Koyasan", "Lacets en forêt", 34.2600, 135.5700), { min: 15 }),
      $(a("Okunoin de nuit", "Cimetière sous les cèdres, lanternes allumées", 34.2190, 135.6050), { min: 90, h: "19:30" })
    ], "Les temples servent le dîner tôt : arriver en fin d'après-midi."),
    day("9:00", "Descendre sur Osaka", ["osaka"], "Namba ou Tenma", [
      $(a("Cérémonie du matin au temple", "Souvent vers 6 h, ouverte aux hôtes"), { min: 45, h: "6:00" }),
      $(a("Rendre la moto", "Aller simple Tokyo-Osaka à confirmer avec le loueur"), { min: 45, ou: "osaka" }),
      $(a("Dotonbori", "Néons, takoyaki, monde", 34.6687, 135.5013), { min: 120, h: "19:00", fort: true })
    ]),
    day("9:00", "Kiffer Osaka", ["osaka"], "Namba ou Tenma", [
      $(a("Marché Kuromon", "Petit-déjeuner debout", 34.6654, 135.5063), { min: 60 }),
      $(a("Shinsekai", "Kushikatsu et ambiance rétro", 34.6525, 135.5063), { min: 90, fort: true }),
      $(a("Château d'Osaka", "Surtout pour le parc", 34.6873, 135.5259), { min: 75 }),
      $(a("Bars de Tenma", "Izakayas serrés, parfait seul au comptoir", 34.7050, 135.5120), { min: 150, h: "19:00" })
    ])
  ];

  const boucle = [
    ...debut,
    day("9:00", "Nara, puis Osaka", ["nara", "osaka"], "Namba ou Tenma", [
      $(a("Todai-ji", "Le grand Bouddha de bronze", 34.6890, 135.8398), { min: 105, fort: true }),
      $(a("Dotonbori", "Néons, takoyaki, monde", 34.6687, 135.5013), { min: 120, h: "19:00", fort: true })
    ]),
    day("9:00", "Kiffer Osaka", ["osaka"], "Namba ou Tenma", [
      $(a("Marché Kuromon", "Petit-déjeuner debout", 34.6654, 135.5063), { min: 60 }),
      $(a("Shinsekai", "Kushikatsu et ambiance rétro", 34.6525, 135.5063), { min: 90, fort: true }),
      $(a("Bars de Tenma", "Izakayas serrés, parfait seul au comptoir", 34.7050, 135.5120), { min: 150, h: "19:00" })
    ], "Journée sans moto."),
    day("10:00", "Dormir chez les moines", ["koyasan"], "Shukubo : une chambre dans un temple", [
      $(a("Garan et temple Kongobu-ji", "Le cœur du site", 34.2135, 135.5805), { min: 90, fort: true }),
      $(a("Okunoin de nuit", "Cimetière sous les cèdres, lanternes allumées", 34.2190, 135.6050), { min: 90, h: "19:30" })
    ]),
    day("8:30", "Les crêtes de Kii", ["hongu"], "Onsen à Yunomine ou Kawayu", [
      $(a("Koya-Ryujin Skyline", "Une des belles routes de moto du Kansai", 34.1300, 135.6000), { min: 20 }),
      $(a("Ryujin Onsen", "Pause bain à mi-chemin", 33.9400, 135.5600), { min: 75 }),
      $(a("Grand torii d'Oyunohara", "À côté du sanctuaire de Hongu", 33.8360, 135.7740), { min: 45, fort: true })
    ], "Peu de stations-service en montagne : plein à Koyasan."),
    day("7:30", "Cascade et côte de Kumano", ["nachi", "ise"], "Ise", [
      $(a("Cascade de Nachi", "133 m, avec la pagode rouge devant", 33.6753, 135.8877), { min: 75, fort: true }),
      $(a("Sanctuaire intérieur d'Ise", "Naiku, au milieu des cèdres", 34.4550, 136.7258), { min: 75 }),
      $(a("Rue Oharai-machi", "Commerces en bois, à voir avant la fermeture en fin d'après-midi", 34.4620, 136.7230), { min: 60 })
    ], "Longue journée : dormir en route vers Owase si la fatigue se fait sentir."),
    day("8:30", "Traverser la baie", ["toba", "irago", "hamamatsu"], "Hamamatsu", [
      $(a("Ferry Toba-Irago", "Environ 55 minutes, motos acceptées", 34.4870, 136.8440), { min: 40 }),
      $(a("Phare du cap Irago", "Courte marche au bord de l'eau", 34.5795, 137.0160), { min: 40, fort: true }),
      $(a("Dunes de Nakatajima", "Au coucher du soleil", 34.6640, 137.7340), { min: 60, h: "17:45" }),
      $(a("Musée Suzuki ou Yamaha", "Réservation et jours d'ouverture à vérifier"), { min: 90, ou: "hamamatsu" })
    ]),
    day("8:00", "La côte ouest d'Izu", ["dogashima"], "Minshuku face à la mer", [
      $(a("Shuzenji", "Bambous et bain de pieds", 34.9710, 138.9280), { min: 75 }),
      $(a("Coucher de soleil à Dogashima", "Îlots rocheux juste devant", 34.7810, 138.7660), { min: 60, h: "18:00", fort: true })
    ]),
    day("8:00", "Retour à Tokyo", ["shimoda", "tokyo"], "Tokyo", [
      $(a("Plage de Shirahama, à Shimoda", "Dernier bain", 34.6940, 138.9730), { min: 60, fort: true }),
      $(a("Rendre la moto à Tokyo", "Pas de supplément d'aller simple"), { min: 45, ou: "tokyo" })
    ], "Rentrer avant l'heure de pointe, ou rendre la moto le lendemain matin.")
  ];

  window.TEMPLATES = {
    alpes: { name: "Alpes japonaises, aller simple", info: "13 jours, de Tokyo à Osaka", title: "Tokyo Osaka par les Alpes", days: alpes },
    boucle: { name: "Grande boucle, retour par le Pacifique", info: "18 jours, moto rendue à Tokyo", title: "Tokyo Osaka, la grande boucle", days: boucle }
  };
}
