// Catalogue de lieux et modèles de voyage.
// Un lieu : id: [nom, lat, lon, une ligne]. Les modèles ne servent qu'au premier démarrage ou au bouton "Modèles".
window.PLACES = {
  tokyo: ["Tokyo", 35.7030, 139.7905, "Kuramae et Asakusa, le côté calme de la ville"],
  enoshima: ["Enoshima", 35.3060, 139.4800, "Île, surf et vue sur le Fuji par temps clair"],
  kamakura: ["Kamakura", 35.3190, 139.5505, "Grand Bouddha et temples en forêt"],
  hakone: ["Hakone", 35.2015, 139.0320, "Lac Ashi, onsens et routes panoramiques"],
  kawaguchiko: ["Kawaguchiko", 35.5000, 138.7640, "Le lac du Fuji le plus animé"],
  motosu: ["Lac Motosu", 35.4700, 138.6010, "Le lac du Fuji le plus calme, pour camper"],
  venus: ["Venus Line", 36.1035, 138.1960, "Route de crête entre Kirigamine et Utsukushigahara"],
  matsumoto: ["Matsumoto", 36.2370, 137.9695, "Château noir et vieux quartiers au pied des Alpes"],
  narai: ["Narai-juku", 35.9665, 137.8125, "Longue rue de relais en bois sur le Nakasendo"],
  tsumago: ["Tsumago", 35.5776, 137.5955, "Village-étape préservé, sentier vers Magome"],
  okuhida: ["Shin-Hotaka", 36.2840, 137.5750, "Okuhida : bains en plein air et téléphérique"],
  takayama: ["Takayama", 36.1408, 137.2580, "Vieille ville, marchés du matin, bœuf de Hida"],
  shirakawago: ["Shirakawa-go", 36.2560, 136.9065, "Maisons à grands toits de chaume"],
  gujo: ["Gujo Hachiman", 35.7486, 136.9600, "Petite ville d'eau, château sur la colline"],
  kanazawa: ["Kanazawa", 36.5700, 136.6560, "Jardin Kenroku-en, marché Omicho"],
  hikone: ["Hikone", 35.2740, 136.2560, "Château d'origine au bord du lac Biwa"],
  kyoto: ["Kyoto", 35.0040, 135.7705, "Temples à l'aube, ruelles le soir"],
  miyama: ["Miyama", 35.3110, 135.6210, "Hameau de chaume habité, belle route 162"],
  amano: ["Amanohashidate", 35.5580, 135.1830, "Langue de sable plantée de pins"],
  ine: ["Ine", 35.6740, 135.2870, "Maisons-bateaux au ras de l'eau"],
  nara: ["Nara", 34.6830, 135.8330, "Todai-ji et daims en liberté"],
  yoshino: ["Yoshino", 34.3680, 135.8600, "Montagne aux cerisiers, temples"],
  koyasan: ["Koyasan", 34.2130, 135.5850, "Dormir dans un temple, cimetière Okunoin"],
  osaka: ["Osaka", 34.6660, 135.5010, "Street food, bars, Shinsekai"],
  himeji: ["Himeji", 34.8330, 134.6930, "Le plus grand château d'origine du pays"],
  hongu: ["Kumano Hongu", 33.8390, 135.7730, "Sanctuaire, onsens de Yunomine et Kawayu"],
  nachi: ["Nachi", 33.6720, 135.8890, "Cascade de 133 m et pagode rouge"],
  shirahama: ["Shirahama", 33.6800, 135.3500, "Plage blanche et bains face à l'océan"],
  ise: ["Ise", 34.4590, 136.7230, "Le sanctuaire le plus sacré du Japon"],
  toba: ["Toba", 34.4870, 136.8440, "Embarquement du ferry pour Irago"],
  irago: ["Cap Irago", 34.5850, 137.0190, "Phare et plage au bout de la péninsule"],
  hamamatsu: ["Hamamatsu", 34.7060, 137.7340, "Berceau de Suzuki, Yamaha et Honda ; anguille"],
  dogashima: ["Dogashima", 34.7820, 138.7670, "Côte ouest d'Izu, coucher de soleil"],
  shimoda: ["Shimoda", 34.6760, 138.9450, "Plages et petit port au sud d'Izu"],
  shuzenji: ["Shuzenji", 34.9710, 138.9280, "Village d'onsen, bambous et rivière"],
  kusatsu: ["Kusatsu", 36.6220, 138.5960, "Grande source chaude au centre du village"],
  shibu: ["Shibu Onsen", 36.7340, 138.4330, "Ruelles et bains publics en bois"],
  nikko: ["Nikko", 36.7560, 139.6000, "Sanctuaires et lacets d'Irohazaka"]
};

// Le nom de chaque lieu, comme sur les panneaux japonais. Venus Line : le plateau qu'elle traverse.
window.KANJI = {
  tokyo: "東京", enoshima: "江の島", kamakura: "鎌倉", hakone: "箱根", kawaguchiko: "河口湖", motosu: "本栖湖", venus: "霧ヶ峰", matsumoto: "松本", narai: "奈良井", tsumago: "妻籠", okuhida: "新穂高", takayama: "高山", shirakawago: "白川郷", gujo: "郡上八幡", kanazawa: "金沢", hikone: "彦根", kyoto: "京都", miyama: "美山", amano: "天橋立",
  ine: "伊根", nara: "奈良", yoshino: "吉野", koyasan: "高野山", osaka: "大阪", himeji: "姫路", hongu: "熊野本宮", nachi: "那智", shirahama: "白浜", ise: "伊勢", toba: "鳥羽", irago: "伊良湖", hamamatsu: "浜松", dogashima: "堂ヶ島", shimoda: "下田", shuzenji: "修善寺", kusatsu: "草津", shibu: "渋温泉", nikko: "日光"
};
// Ce qui se dresse sur la carte : [objet, lat, lon, angle]. En vue large, les premiers passent devant.
window.REPERES = [
  ["pagode", 35.5012, 138.8010, 0.4], ["torii", 35.2037, 139.0247, 2.1], ["chateau", 36.2387, 137.9690, 0.3], ["gassho", 36.2572, 136.9060, 0.8], ["tour", 35.6586, 139.7454, 0], ["chateau", 34.6873, 135.5259, 0.2], ["pagode", 34.9805, 135.7477, 0.2], ["temple", 34.2130, 135.5850, 0.5],
  ["pagode", 35.7148, 139.7967, 0.3], ["torii", 35.6764, 139.6993, 0], ["chateau", 35.7530, 136.9614, 0.6], ["chateau", 35.2765, 136.2517, 0.4], ["gassho", 35.3113, 135.6220, 1.3], ["gassho", 36.1316, 137.2350, 1.1], ["tente", 35.4715, 138.5650, 2.2], ["bain", 36.2780, 137.5660, 0.4],
  ["torii", 34.9671, 135.7727, 0.3], ["temple", 34.6890, 135.8398, 0], ["chateau", 34.8394, 134.6939, 0.3], ["pagode", 33.6720, 135.8890, 0.7], ["torii", 33.8366, 135.7746, 1.9], ["torii", 34.4590, 136.7230, 1.5], ["temple", 36.7581, 139.5990, 0.4], ["temple", 34.3683, 135.8586, 0.8], ["temple", 35.3168, 139.5358, 0.2],
  ["phare", 34.5794, 137.0163, 0], ["phare", 34.6604, 138.9740, 0], ["phare", 35.2997, 139.4760, 0], ["tour", 34.6525, 135.5063, 0], ["bain", 36.6228, 138.5966, 0.2], ["bain", 36.7340, 138.4330, 0.9], ["bain", 33.6800, 135.3500, 1.4], ["bain", 34.9710, 138.9280, 0.6]
];

{
  // a("texte", "détail", lat, lon) : une activité ; le détail et la position sont facultatifs
  const a = (t, d = "", lat, lon) => lat ? { t, d, lat, lon, ok: false } : { t, d, ok: false };
  const day = (title, stops, night, acts, note = "") => ({ title, stops, night, acts, note });

  const debut = [
    day("Atterrir en douceur", ["tokyo"], "Kuramae, petit hôtel ou auberge", [
      a("Senso-ji", "Plus beau à la tombée de la nuit, quand la foule est partie", 35.7148, 139.7967),
      a("Cafés de Kuramae", "Quartier d'ateliers au bord de la Sumida", 35.7030, 139.7905),
      a("Yanaka Ginza", "Rue commerçante à l'ancienne", 35.7276, 139.7650)
    ], "Journée sans moto, le temps d'encaisser le décalage horaire."),
    day("Tokyo à pied", ["tokyo"], "Kuramae, petit hôtel ou auberge", [
      a("Meiji-jingu", "Forêt et sanctuaire, tôt le matin", 35.6764, 139.6993),
      a("Shimokitazawa", "Fripes, disquaires, cafés", 35.6615, 139.6680),
      a("Golden Gai", "Bars minuscules, faciles à fréquenter en solo", 35.6938, 139.7046),
      a("Confirmer l'heure de retrait de la moto", "Permis, traduction officielle, passeport, carte ETC")
    ]),
    day("Sortir par l'océan", ["enoshima", "hakone"], "Ryokan avec onsen près du lac Ashi", [
      a("Récupérer la moto", "Viser l'ouverture pour sortir de Tokyo avant la chaleur"),
      a("Route 134 le long de la mer", "Pause à Enoshima", 35.3000, 139.4810),
      a("Musée en plein air de Hakone", "Sculptures face aux montagnes", 35.2446, 139.0513),
      a("Torii dans le lac Ashi", "File d'attente en journée, calme au petit matin", 35.2037, 139.0247)
    ], "Première journée de conduite à gauche : prendre son temps."),
    day("Tourner autour du Fuji", ["kawaguchiko", "motosu"], "Camping ou cabane au bord du lac Motosu", [
      a("Route de crête au-dessus du lac Ashi", "Ashinoko Skyline, route à péage", 35.2100, 138.9850),
      a("Pagode Chureito", "Environ 400 marches, vue sur le Fuji", 35.5012, 138.8010),
      a("Rive nord-ouest du lac Motosu", "La vue dessinée sur l'ancien billet de 1 000 yens", 35.4715, 138.5650)
    ], "Le Fuji se dégage surtout tôt le matin. Il fait frais la nuit à 900 m."),
    day("La grande route de crête", ["venus", "matsumoto"], "Centre de Matsumoto", [
      a("Pause à Kirigamine", "Prairies d'altitude, vue sur les Alpes", 36.1035, 138.1480),
      a("Plateau d'Utsukushigahara", "Le bout de la Venus Line, vers 2 000 m", 36.2230, 138.1300),
      a("Château de Matsumoto", "Vérifier l'heure de dernière entrée", 36.2387, 137.9690),
      a("Rue Nakamachi", "Entrepôts anciens, bars et soba", 36.2335, 137.9720)
    ], "La plus longue journée de la première semaine : partir tôt et faire le plein avant la Venus Line."),
    day("Bains au pied des 3 000 m", ["okuhida"], "Auberge avec bain en plein air, Okuhida", [
      a("Kamikochi en bus", "Fermé aux véhicules privés : laisser la moto à Sawando et prendre la navette", 36.2490, 137.6380),
      a("Téléphérique de Shin-Hotaka", "Terrasse à plus de 2 100 m", 36.2875, 137.5720),
      a("Bain en plein air au bord de la rivière", "Avoir une petite serviette sur soi", 36.2780, 137.5660)
    ], "Kamikochi prend facilement une demi-journée. À choisir avec le téléphérique si la météo est moyenne."),
    day("Pause à Takayama", ["takayama"], "Vieille ville de Takayama", [
      a("Quartier de Sanmachi", "Maisons de marchands et brasseries de saké", 36.1405, 137.2595),
      a("Hida no Sato", "Maisons rurales en plein air", 36.1316, 137.2350),
      a("Bœuf de Hida", "En sushi dans la rue ou grillé le soir", 36.1425, 137.2585)
    ], "Étape courte exprès : lessive, sieste, bière."),
    day("Toits de chaume et rivières", ["shirakawago", "gujo"], "Auberge à Gujo Hachiman", [
      a("Marché du matin de Miyagawa", "Avant de prendre la route", 36.1440, 137.2590),
      a("Belvédère d'Ogimachi", "La vue classique sur Shirakawa-go", 36.2627, 136.9082),
      a("Château de Gujo Hachiman", "Montée courte, vue sur la ville", 35.7530, 136.9613),
      a("Ruelles d'eau de Gujo", "Canaux, sources et baignade en rivière l'été", 35.7487, 136.9590)
    ]),
    day("Le lac Biwa, puis Kyoto", ["hikone", "kyoto"], "Machiya ou guesthouse à Kyoto", [
      a("Château de Hikone", "Donjon d'origine, jardin Genkyu-en", 35.2764, 136.2518),
      a("Canaux d'Omihachiman", "Pause goûter au bord de l'eau", 35.1400, 136.0890),
      a("Pontocho", "Ruelle de restaurants le long de la Kamo", 35.0048, 135.7708)
    ], "Garer la moto pour la nuit : demander un parking au logement avant de réserver."),
    day("Kyoto à l'aube, Miyama l'après-midi", ["miyama", "kyoto"], "Machiya ou guesthouse à Kyoto", [
      a("Fushimi Inari", "Avant 7 h, les allées sont presque vides", 34.9671, 135.7727),
      a("Route 162", "Cèdres et virages au nord de Kyoto", 35.1530, 135.6330),
      a("Hameau de Kayabuki no Sato", "Toits de chaume, encore habité", 35.3117, 135.6217)
    ])
  ];

  const alpes = [
    ...debut,
    day("Des daims aux moines", ["nara", "koyasan"], "Shukubo : une chambre dans un temple", [
      a("Todai-ji", "Le grand Bouddha de bronze", 34.6890, 135.8398),
      a("Montée vers Koyasan", "Lacets en forêt", 34.2600, 135.5700),
      a("Okunoin de nuit", "Cimetière sous les cèdres, lanternes allumées", 34.2190, 135.6050)
    ], "Les temples servent le dîner tôt : arriver en fin d'après-midi."),
    day("Descendre sur Osaka", ["osaka"], "Namba ou Tenma", [
      a("Cérémonie du matin au temple", "Souvent vers 6 h, ouverte aux hôtes"),
      a("Rendre la moto", "Aller simple Tokyo-Osaka à confirmer avec le loueur"),
      a("Dotonbori", "Néons, takoyaki, monde", 34.6687, 135.5013)
    ]),
    day("Kiffer Osaka", ["osaka"], "Namba ou Tenma", [
      a("Marché Kuromon", "Petit-déjeuner debout", 34.6654, 135.5063),
      a("Shinsekai", "Kushikatsu et ambiance rétro", 34.6525, 135.5063),
      a("Château d'Osaka", "Surtout pour le parc", 34.6873, 135.5259),
      a("Bars de Tenma", "Izakayas serrés, parfait seul au comptoir", 34.7050, 135.5120)
    ])
  ];

  const boucle = [
    ...debut,
    day("Nara, puis Osaka", ["nara", "osaka"], "Namba ou Tenma", [
      a("Todai-ji", "Le grand Bouddha de bronze", 34.6890, 135.8398),
      a("Dotonbori", "Néons, takoyaki, monde", 34.6687, 135.5013)
    ]),
    day("Kiffer Osaka", ["osaka"], "Namba ou Tenma", [
      a("Marché Kuromon", "Petit-déjeuner debout", 34.6654, 135.5063),
      a("Shinsekai", "Kushikatsu et ambiance rétro", 34.6525, 135.5063),
      a("Bars de Tenma", "Izakayas serrés, parfait seul au comptoir", 34.7050, 135.5120)
    ], "Journée sans moto."),
    day("Dormir chez les moines", ["koyasan"], "Shukubo : une chambre dans un temple", [
      a("Garan et temple Kongobu-ji", "Le cœur du site", 34.2135, 135.5805),
      a("Okunoin de nuit", "Cimetière sous les cèdres, lanternes allumées", 34.2190, 135.6050)
    ]),
    day("Les crêtes de Kii", ["hongu"], "Onsen à Yunomine ou Kawayu", [
      a("Koya-Ryujin Skyline", "Une des belles routes de moto du Kansai", 34.1300, 135.6000),
      a("Ryujin Onsen", "Pause bain à mi-chemin", 33.9400, 135.5600),
      a("Grand torii d'Oyunohara", "À côté du sanctuaire de Hongu", 33.8360, 135.7740)
    ], "Peu de stations-service en montagne : plein à Koyasan."),
    day("Cascade et côte de Kumano", ["nachi", "ise"], "Ise", [
      a("Cascade de Nachi", "133 m, avec la pagode rouge devant", 33.6753, 135.8877),
      a("Sanctuaire intérieur d'Ise", "Naiku, au milieu des cèdres", 34.4550, 136.7258),
      a("Rue Oharai-machi", "Commerces en bois, à voir avant la fermeture en fin d'après-midi", 34.4620, 136.7230)
    ], "Longue journée : dormir en route vers Owase si la fatigue se fait sentir."),
    day("Traverser la baie", ["toba", "irago", "hamamatsu"], "Hamamatsu", [
      a("Ferry Toba-Irago", "Environ 55 minutes, motos acceptées", 34.4870, 136.8440),
      a("Phare du cap Irago", "Courte marche au bord de l'eau", 34.5795, 137.0160),
      a("Dunes de Nakatajima", "Au coucher du soleil", 34.6640, 137.7340),
      a("Musée Suzuki ou Yamaha", "Réservation et jours d'ouverture à vérifier")
    ]),
    day("La côte ouest d'Izu", ["dogashima"], "Minshuku face à la mer", [
      a("Shuzenji", "Bambous et bain de pieds", 34.9710, 138.9280),
      a("Coucher de soleil à Dogashima", "Îlots rocheux juste devant", 34.7810, 138.7660)
    ]),
    day("Retour à Tokyo", ["shimoda", "tokyo"], "Tokyo", [
      a("Plage de Shirahama, à Shimoda", "Dernier bain", 34.6940, 138.9730),
      a("Rendre la moto à Tokyo", "Pas de supplément d'aller simple")
    ], "Rentrer avant l'heure de pointe, ou rendre la moto le lendemain matin.")
  ];

  window.TEMPLATES = {
    alpes: { name: "Alpes japonaises, aller simple", info: "13 jours, de Tokyo à Osaka", title: "Tokyo Osaka par les Alpes", days: alpes },
    boucle: { name: "Grande boucle, retour par le Pacifique", info: "18 jours, moto rendue à Tokyo", title: "Tokyo Osaka, la grande boucle", days: boucle }
  };
}
