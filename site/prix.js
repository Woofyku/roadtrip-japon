// Prix en yens, relevés en décembre 2026. src = page d'où vient le prix ; sans src, c'est une estimation. À revérifier avant de réserver.
window.PRIX = {
  taux: 173,       // yens pour 1 €, fin décembre 2026
  essence: 175,    // le litre de sans-plomb ordinaire
  peage: 20,       // par km d'autoroute à moto, télépéage compris
  autoroute: {"tokyo>enoshima": 25, "hakone>kawaguchiko": 23, "matsumoto>okuhida": 6, "gujo>hikone": 23, "nara>osaka": 10, "hongu>nachi": 8, "matsumoto>narai": 14, "shirakawago>kanazawa": 16, "kanazawa>hikone": 162, "gujo>kyoto": 88, "amano>kyoto": 63, "amano>himeji": 41, "osaka>ise": 8, "hakone>shuzenji": 3, "shuzenji>shimoda": 3, "hamamatsu>motosu": 94, "hakone>shimoda": 6, "motosu>matsumoto": 93, "shibu>matsumoto": 77, "nikko>tokyo": 88, "enoshima>hakone": 16, "kyoto>nara": 15, "nachi>ise": 106, "hamamatsu>dogashima": 114, "shimoda>tokyo": 59, "tokyo>kamakura": 4, "kamakura>hakone": 16, "matsumoto>takayama": 6, "kanazawa>gujo": 15, "miyama>amano": 32, "miyama>ine": 37, "himeji>osaka": 70, "osaka>shirahama": 81, "shirahama>nachi": 8, "kyoto>ise": 28, "hamamatsu>shuzenji": 114, "hamamatsu>hakone": 121, "hakone>tokyo": 64, "kawaguchiko>tokyo": 84, "kusatsu>tokyo": 133},   // km d'autoroute par tronçon, écrits par tools/peages.py
  imprevus: .1,
  // jour1 puis jour : prix par jour. remise : [à partir de n jours, part]. aller : supplément pour rendre la moto ailleurs, null si le loueur refuse.
  motos: {
    cb250r: { nom: "Honda CB250R", loueur: "RIDE-TOURISM, à Fujisawa", jour1: 10000, jour: 10000, remise: [7, .1], aller: 99000, l100: 3.4, plein: 10, permis: "Permis A2", dit: "Rendue à Osaka ou Kyoto. Casque, valises, assurance et carte de péage compris.", src: "https://ride-tourism.bike/en/1147-2/" },
    nc750l: { nom: "Honda NC750L", loueur: "RIDE-TOURISM, à Fujisawa", jour1: 15000, jour: 15000, remise: [7, .1], aller: 99000, l100: 4, plein: 14, permis: "Permis à confirmer", dit: "Même formule, plus de couple et de confort dans les Alpes.", src: "https://ride-tourism.bike/en/one-way-rental/" },
    rebel: { nom: "Honda Rebel 250 ou GB350", loueur: "Rental819, à Tokyo", jour1: 14520 + 2530 + 1100 + 220, jour: 9680 + 1320 + 220 + 220, aller: null, l100: 3.6, plein: 11, permis: "Permis A2", dit: "La moins chère, à rendre au même magasin. Assurance, casque et carte de péage comptés.", src: "https://rental819.com/price/" }
  },
  retour: { km: 510, peage: 9000 },   // Osaka-Tokyo par l'autoroute, pour une moto à rendre au départ
  niveaux: { malin: "Malin", equilibre: "Équilibré", confort: "Confort" },
  repas: { malin: 3000, equilibre: 6000, confort: 10000 },
  // [malin, équilibré, confort] par nuit pour une personne ; un prix suivi de « d » comprend le dîner et le petit-déjeuner
  nuits: {
    defaut: [4500, 11000, 20000], tokyo: [4500, 14000, 24000], hakone: [6000, "18000d", "35000d"], motosu: [3800, 5850, 16000], matsumoto: [4000, 10000, 18000], okuhida: ["8000d", "16000d", "31000d"], takayama: [4000, 10000, 20000], gujo: [6000, 10000, 16000],
    kyoto: [4200, 13500, 26000], koyasan: ["15000d", "20000d", "30000d"], osaka: [3500, 9000, 18500], hongu: [6000, "16000d", "28000d"], ise: [4500, 10000, 20000], hamamatsu: [4500, 9000, 16000], dogashima: [6000, "15000d", "28000d"]
  },
  // Entrées, navettes et petites dépenses propres à une activité du programme
  visites: {
    "Musée en plein air de Hakone": { y: 2000, src: "https://isitvisible.com/blog/hakone-open-air-museum" }, "Route de crête au-dessus du lac Ashi": { y: 400, src: "https://tourism-road.or.jp/drive_guide_en/ashinoko-skyline" }, "Château de Matsumoto": { y: 1300, src: "https://hontojapan.com/matsumoto-castle/" },
    "Kamikochi en bus": { y: 3000, src: "https://visit-nagano.alpico.co.jp/timetable/kamikochi-sawando" }, "Téléphérique de Shin-Hotaka": { y: 3800, src: "https://shinhotaka-ropeway.jp/en/price/" }, "Bain en plein air au bord de la rivière": { y: 500 }, "Hida no Sato": { y: 700, src: "https://www.japan-guide.com/e/e5901.html" },
    "Château de Gujo Hachiman": { y: 400, src: "https://www.japan-guide.com/e/e5934.html" }, "Château de Hikone": { y: 1000, src: "https://kyoudokoiku.com/spot/castle-admission-fee-free-age/" }, "Todai-ji": { y: 800, src: "https://watabi.org/articles/nara-park-todaiji-guide" }, "Château d'Osaka": { y: 1200, src: "https://osaka-castle.jp/osakajo/admission-fee-opening-hours.html" },
    "Golden Gai": { y: 3000 }, "Bœuf de Hida": { y: 4000 }, "Bars de Tenma": { y: 3000 }, "Garan et temple Kongobu-ji": { y: 1500 }, "Ryujin Onsen": { y: 800 }, "Cascade de Nachi": { y: 300 }, "Ferry Toba-Irago": { y: 4000 }, "Musée Suzuki ou Yamaha": { y: 0 }
  }
};
