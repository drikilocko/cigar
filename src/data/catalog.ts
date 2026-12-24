import type { CatalogCigar } from '@/types';

/**
 * Local seed catalog (MVP). Will be replaced by the Supabase `cigars` table.
 * Prices are indicative per-cigar retail values.
 */
export const CATALOG: CatalogCigar[] = [
  {
    id: 'padron-1964-exclusivo', brand: 'Padrón', line: '1964 Anniversary Exclusivo', vitola: 'Robusto',
    lengthIn: 5.5, ringGauge: 50, country: 'Nicaragua', wrapper: 'Nicaragua (Natural, box-pressed)', wrapperShade: 'Colorado Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Poivre', 'Boisé'], priceSingle: 16.4, priceBox: 410, boxCount: 25,
    rating: 4.7, ratingCount: 1820,
    description: 'Robusto pressé carré issu de tabacs nicaraguayens vieillis quatre ans. La fumée, dense et régulière, mêle cacao, café et une pointe poivrée sur fond boisé.',
    pairings: ['Rhum vieux', 'Espresso'],
    currency: 'USD',
    // Sources: https://www.neptunecigar.com/cigars/padron-1964-anniversary-exclusivo · https://www.cigarsinternational.com/product/padron-1964-anniversary-series/K9E-PM-1009.html · https://www.holts.com/cigars/staff-picks/padron-1964-anniversary.html
  },
  {
    id: 'arturo-fuente-hemingway', brand: 'Arturo Fuente', line: 'Hemingway Short Story', vitola: 'Perfecto',
    lengthIn: 4, ringGauge: 49, country: 'République dominicaine', wrapper: 'Cameroun', wrapperShade: 'Colorado',
    binder: 'République dominicaine', filler: 'République dominicaine', strength: 'Moyenne',
    flavors: ['Cèdre', 'Crème', 'Café', 'Épices'], priceSingle: 7.79, priceBox: 194.78, boxCount: 25,
    rating: 4.5, ratingCount: 1430,
    description: 'Petit figurado à tête pointue roulé dans une cape Cameroun. Il offre en une demi-heure une fumée crémeuse, des notes de cèdre et de café relevées d\'épices douces.',
    pairings: ['Café', 'Porto tawny'],
    currency: 'USD',
    // Sources: https://www.neptunecigar.com/cigars/arturo-fuente-hemingway-short-story · https://www.cigarsinternational.com/product/arturo-fuente-hemingway/AMA-PM.html · https://www.holts.com/cigars/staff-picks/arturo-fuente-hemingway.html
  },
  {
    id: 'oliva-serie-v-melanio', brand: 'Oliva', line: 'Serie V Melanio', vitola: 'Robusto',
    lengthIn: 5, ringGauge: 52, country: 'Nicaragua', wrapper: 'Équateur Sumatra', wrapperShade: 'Colorado',
    binder: 'Nicaragua', filler: 'Nicaragua (Jalapa)', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Crème', 'Épices'], priceSingle: 15.14, priceBox: 151.36, boxCount: 10,
    rating: 4.6, ratingCount: 980,
    description: 'Robusto légèrement pressé à cape Sumatra d\'Équateur sur des tabacs de Jalapa. Ample et équilibré, il déroule cacao, café et une texture crémeuse ponctuée d\'épices.',
    pairings: ['Bourbon', 'Chocolat noir'],
    currency: 'USD',
    // Sources: https://neptunecigar.com/cigars/oliva-serie-v-melanio-robusto · https://www.cigarsinternational.com/product/oliva-serie-v-melanio/1OD-PM.html · https://www.holts.com/specials/weekend-roast/oliva-serie-v-melanio.html
  },
  // Prix : U.S. MSRP relevés dans la vidéo de référence (WhatsApp 2026-12-23 15.38.24) — $11.63 / boîte $418.42 de 36.
  {
    id: 'oliva-serie-v-lancero', brand: 'Oliva', line: 'Serie V Lancero', vitola: 'Lancero',
    lengthIn: 7, ringGauge: 38, country: 'Nicaragua', wrapper: 'Équateur Habano Sun Grown', wrapperShade: 'Colorado Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua (ligero de Jalapa)', strength: 'Corsée',
    flavors: ['Poivre', 'Café', 'Cacao', 'Cuir'], priceSingle: 11.63, priceBox: 418.42, boxCount: 36,
    rating: 4.3, ratingCount: 744,
    description: 'Format long et fin qui concentre la cape Habano équatorienne autour d\'un cœur de ligero nicaraguayen. Intense, il joue sur le poivre, le café serré et le cuir.',
    pairings: ['Whisky tourbé'],
    currency: 'USD',
    // Sources: https://neptunecigar.com/cigars/oliva-serie-v-lancero · https://mikescigars.com/oliva-serie-v-lancero · https://www.cigarsinternational.com/product/oliva-serie-v/1OB-PM.html
  },
  // Prix : U.S. MSRP relevés dans la vidéo de référence (WhatsApp 2026-12-23 15.33.49) — $27.20 / boîte $544 de 20.
  {
    id: 'davidoff-winston-churchill-late-hour', brand: 'Davidoff', line: 'Winston Churchill The Late Hour', vitola: 'Robusto',
    lengthIn: 5, ringGauge: 52, country: 'République dominicaine', wrapper: 'Équateur Habano', wrapperShade: 'Maduro',
    binder: 'Mexique (San Andrés)', filler: 'Rép. dom. / Nicaragua (Condega Visus affiné en fûts de scotch)', strength: 'Moyenne-Corsée',
    flavors: ['Cuir', 'Cacao', 'Café', 'Épices'], priceSingle: 27.2, priceBox: 544, boxCount: 20,
    rating: 4.3, ratingCount: 512,
    description: 'Robusto du soir dont une partie du tabac nicaraguayen repose en fûts ayant contenu du whisky du Speyside. Sombre et velouté, il associe cuir, cacao et café avec une finale épicée.',
    pairings: ['Scotch single malt'],
    currency: 'USD',
    // Sources: https://www.neptunecigar.com/cigars/davidoff-winston-churchill-late-hour-robusto · https://atlanticcigar.com/davidoff-winston-churchill-the-late-hour-robusto · https://us.davidoffgeneva.com/davidoff-cigars/davidoff-winston-churchill-late-hour/
  },
  {
    id: 'davidoff-signature-2000', brand: 'Davidoff', line: 'Signature 2000', vitola: 'Petit Corona',
    lengthIn: 5, ringGauge: 43, country: 'République dominicaine', wrapper: 'Équateur Connecticut', wrapperShade: 'Claro',
    binder: 'Équateur', filler: 'République dominicaine', strength: 'Légère-Moyenne',
    flavors: ['Crème', 'Cèdre', 'Café', 'Boisé'], priceSingle: 18.7, priceBox: 467.5, boxCount: 25,
    rating: 4.2, ratingCount: 620,
    description: 'Petit corona classique à cape Connecticut claire, pensé pour une pause courte. Doux et précis, il reste sur la crème, le cèdre et un léger café.',
    pairings: ['Cappuccino', 'Champagne'],
    currency: 'USD',
    // Sources: https://www.neptunecigar.com/cigars/davidoff-signature-2000 · https://www.holts.com/cigars/staff-picks/davidoff-signature.html · https://www.cigarsinternational.com/p/davidoff-signature-series-cigars/1512828/
  },
  {
    id: 'my-father-le-bijou', brand: 'My Father', line: 'Le Bijou 1922 Torpedo', vitola: 'Torpedo',
    lengthIn: 6.125, ringGauge: 52, country: 'Nicaragua', wrapper: 'Nicaragua Habano Oscuro', wrapperShade: 'Oscuro',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Corsée',
    flavors: ['Poivre', 'Cacao', 'Cuir', 'Terre'], priceSingle: 12.7, priceBox: 292.1, boxCount: 23,
    rating: 4.6, ratingCount: 870,
    description: 'Torpedo pressé à cape Habano très sombre et huileuse, entièrement nicaraguayen. Corsé mais bien construit, il libère poivre noir, cacao, cuir et terre.',
    pairings: ['Rhum agricole vieux'],
    currency: 'USD',
    // Sources: https://neptunecigar.com/cigars/my-father-le-bijou-1922-torpedo · https://holts.com/cigars/staff-picks/my-father-le-bijou-1922.html · https://jrcigars.com/item/my-father-le-bijou-1922/torpedo/MFLBTO.html
  },
  {
    id: 'rocky-patel-vintage-2003', brand: 'Rocky Patel', line: 'Vintage 2003 Cameroon', vitola: 'Robusto',
    lengthIn: 5.5, ringGauge: 50, country: 'Honduras', wrapper: 'Cameroun (vieilli)', wrapperShade: 'Colorado',
    binder: 'Nicaragua', filler: 'Rép. dom. / Nicaragua', strength: 'Moyenne',
    flavors: ['Épices', 'Boisé', 'Cuir', 'Crème'], priceSingle: 12, priceBox: 240, boxCount: 20,
    rating: 4.2, ratingCount: 690,
    description: 'Robusto hondurien habillé d\'une cape Cameroun patinée par plusieurs années de repos. Moelleux, il propose des épices douces, du bois et une touche de cuir crémeux.',
    currency: 'USD',
    // Sources: https://www.neptunecigar.com/cigars/rocky-patel-vintage-2003-robusto · https://cigarcountry.com/brand/vintage-2003-cameroon/ · https://www.cigarsinternational.com/product/rocky-patel-vintage-2003-cameroon/VKE-PM.html
  },
  {
    id: 'cohiba-siglo-vi', brand: 'Cohiba', line: 'Siglo VI', vitola: 'Toro',
    lengthIn: 5.9, ringGauge: 52, country: 'Cuba', wrapper: 'Cuba', wrapperShade: 'Colorado',
    binder: 'Cuba', filler: 'Cuba', strength: 'Moyenne-Corsée',
    flavors: ['Miel', 'Cèdre', 'Épices', 'Crème'], priceSingle: 118, priceBox: 2950, boxCount: 25,
    rating: 4.6, ratingCount: 1210,
    description: 'Le plus grand module de la Línea 1492, au format Cañonazo de 150 mm. Rond et généreux, il évolue du miel et du cèdre vers des épices chaudes sur une texture crémeuse.',
    pairings: ['Cognac XO'],
    currency: 'EUR',
    // Sources: https://www.dominiquelondon.be/shop/8114-cohiba-siglo-vi-box-of-25-cigars-8114 · https://www.evi.gv.at/b/pi/bmh-dnb · https://www.cgarsltd.co.uk/cohiba-siglo-cigar-box-p-78.html
  },
  {
    id: 'montecristo-no2', brand: 'Montecristo', line: 'No. 2', vitola: 'Torpedo',
    lengthIn: 6.1, ringGauge: 52, country: 'Cuba', wrapper: 'Cuba', wrapperShade: 'Colorado Claro',
    binder: 'Cuba', filler: 'Cuba', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Cèdre', 'Épices'], priceSingle: 31, priceBox: 775, boxCount: 25,
    rating: 4.5, ratingCount: 2100,
    description: 'La pirámide de référence de La Havane, 156 mm pour 52 de cepo. Sa pointe concentre les arômes : cacao, café et cèdre, avec des épices qui montent au dernier tiers.',
    pairings: ['Rhum cubain 7 ans'],
    currency: 'EUR',
    // Sources: https://findok.bmf.gv.at/findok/iwg/84/84622/84622.1.pdf · https://www.evi.gv.at/b/pi/bmh-dnb · https://www.dominiquelondon.be/shop/18766-montecristo-no-2-aged-2019-box-of-25-cigars-18766
  },
  {
    id: 'romeo-julieta-churchill', brand: 'Romeo y Julieta', line: 'Churchill', vitola: 'Churchill',
    lengthIn: 7, ringGauge: 47, country: 'Cuba', wrapper: 'Cuba', wrapperShade: 'Colorado Claro',
    binder: 'Cuba', filler: 'Cuba (Vuelta Abajo)', strength: 'Moyenne',
    flavors: ['Cèdre', 'Floral', 'Miel', 'Terre'], priceSingle: 34.5, priceBox: 862.5, boxCount: 25,
    rating: 4.4, ratingCount: 1340,
    description: 'Le grand classique de Romeo y Julieta : un Churchill long et élégant, aux notes de cèdre, de miel et de fleurs, avec un fond légèrement terreux. Idéal pour une longue dégustation.',
    currency: 'EUR',
    // Sources: https://www.douane.gouv.fr/sites/default/files/2026-12/04/Maquette%20JORF%201er%20janvier%202027.pdf · https://www.cigaraficionado.com/ratings/19757/name/romeo-y-julieta-churchill · https://www.havanahouse.co.uk/?p=64259
  },
  {
    id: 'hoyo-epicure-2', brand: 'Hoyo de Monterrey', line: 'Epicure No. 2', vitola: 'Robusto',
    lengthIn: 4.9, ringGauge: 50, country: 'Cuba', wrapper: 'Cuba', wrapperShade: 'Claro',
    binder: 'Cuba', filler: 'Cuba (Vuelta Abajo)', strength: 'Légère-Moyenne',
    flavors: ['Crème', 'Floral', 'Noisette', 'Miel'], priceSingle: 22, priceBox: 550, boxCount: 25,
    rating: 4.4, ratingCount: 960,
    description: 'Un robusto cubain tout en douceur : crème, noisette et touches florales, avec une fumée soyeuse. Une excellente porte d\'entrée vers les Habanos.',
    currency: 'EUR',
    // Sources: https://www.douane.gouv.fr/sites/default/files/2026-12/04/Maquette%20JORF%201er%20janvier%202027.pdf · https://spades.com.mt/products/hoyo-de-monterrey-epicure-no-2-cigar-box-of-25 · https://www.havanahouse.co.uk/?p=63823
  },
  {
    id: 'liga-privada-no9', brand: 'Drew Estate', line: 'Liga Privada No. 9', vitola: 'Robusto',
    lengthIn: 5, ringGauge: 54, country: 'Nicaragua', wrapper: 'Connecticut River Valley Broadleaf', wrapperShade: 'Oscuro',
    binder: 'Brésil (Mata Fina)', filler: 'Nicaragua / Honduras', strength: 'Corsée',
    flavors: ['Café', 'Cacao', 'Terre', 'Cuir'], priceSingle: 17.5, priceBox: 420, boxCount: 24,
    rating: 4.6, ratingCount: 1150,
    description: 'Sous sa cape broadleaf très sombre, le No. 9 dégage une fumée épaisse et grasse, entre café torréfié, chocolat noir et terre. Un cigare intense pour amateurs confirmés.',
    pairings: ['Stout', 'Espresso'],
    currency: 'USD',
    // Sources: https://drewestate.com/products/liga-privada/liga-privada-no-9/ · https://www.holts.com/specials/top-shelf-showcase/liga-privada-9-by-drew-estate.html · https://www.cigarplace.biz/all-brands/liga-privada-cigars/liga-privada-no-9.html
  },
  {
    id: 'acid-kuba-kuba', brand: 'Drew Estate', line: 'Acid Kuba Kuba', vitola: 'Robusto',
    lengthIn: 5, ringGauge: 54, country: 'Nicaragua', wrapper: 'Sumatra', wrapperShade: 'Colorado',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Légère-Moyenne',
    flavors: ['Floral', 'Vanille', 'Miel', 'Épices'], priceSingle: 11.8, priceBox: 283.2, boxCount: 24,
    rating: 3.9, ratingCount: 820,
    description: 'Cigare infusé d\'huiles botaniques et d\'herbes, au parfum sucré très marqué et à la fumée crémeuse. Une expérience aromatique à part, loin des cigares classiques.',
    currency: 'USD',
    // Sources: https://www.holts.com/cigars/all-cigar-brands/acid-kuba-kuba.html · https://atlanticcigar.com/acid-kuba-kuba-10-pack · https://www.cigarsinternational.com/product/acid-cigars-by-drew-estate/AIA-PM.html
  },
  {
    id: 'ajf-new-world', brand: 'AJ Fernandez', line: 'New World Oscuro', vitola: 'Toro',
    lengthIn: 6.5, ringGauge: 55, country: 'Nicaragua', wrapper: 'Nicaragua Oscuro', wrapperShade: 'Oscuro',
    binder: 'Nicaragua (Jalapa)', filler: 'Nicaragua (Estelí, Condega, Ometepe)', strength: 'Moyenne-Corsée',
    flavors: ['Café', 'Cacao', 'Poivre', 'Terre'], priceSingle: 8.7, priceBox: 182.7, boxCount: 21,
    rating: 4.3, ratingCount: 540,
    description: 'Un toro légèrement pressé, 100 % nicaraguayen, qui mêle café, cacao et poivre noir sur un fond terreux. Beaucoup de caractère pour un prix très raisonnable.',
    currency: 'USD',
    // Sources: https://www.cigarsinternational.com/product/new-world-by-aj-fernandez/CI-W6-NWB-PM.html · https://www.gothamcigars.com/aj-fernandez-new-world-toro/ · https://atlanticcigar.com/new-world-oscuro-by-aj-fernandez-gobernador-toro
  },
  {
    id: 'perdomo-champagne', brand: 'Perdomo', line: 'Reserve 10th Champagne', vitola: 'Robusto',
    lengthIn: 5, ringGauge: 54, country: 'Nicaragua', wrapper: 'Équateur Connecticut', wrapperShade: 'Claro',
    binder: 'Nicaragua (graine cubaine)', filler: 'Nicaragua (graine cubaine)', strength: 'Légère-Moyenne',
    flavors: ['Crème', 'Café', 'Noisette', 'Caramel'], priceSingle: 11.25, priceBox: 281.25, boxCount: 25,
    rating: 4.3, ratingCount: 760,
    description: 'Cape Connecticut dorée reposée en fûts de bourbon et tabacs vieillis six ans : un robusto onctueux aux notes de café au lait, de noisette et de caramel.',
    currency: 'USD',
    // Sources: https://perdomocigars.com/10th-anniversary-champagne · https://www.cigarsinternational.com/product/perdomo-reserve-10th-anniv.-champagne/WGB-PM.html · https://www.holts.com/cigars/staff-picks/perdomo-10th-anniversary-champagne.html
  },
  {
    id: 'plasencia-alma-fuerte', brand: 'Plasencia', line: 'Alma Fuerte Robustus', vitola: 'Robusto',
    lengthIn: 5.25, ringGauge: 52, country: 'Nicaragua', wrapper: 'Nicaragua (Jalapa)', wrapperShade: 'Colorado Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua (Jalapa, Estelí, Condega, Ometepe)', strength: 'Moyenne-Corsée',
    flavors: ['Fruits secs', 'Cuir', 'Terre', 'Poivre'], priceSingle: 22.99, priceBox: 229.9, boxCount: 10,
    rating: 4.5, ratingCount: 410,
    description: 'Puro nicaraguayen pressé assemblant quatre régions du pays : raisins secs, cuir et bois, puis une finale de poivre noir. Riche et ample sans être brutal.',
    currency: 'USD',
    // Sources: https://www.cigarsinternational.com/product/plasencia-1865-alma-fuerte/PF1-PM.html · https://www.cigaraficionado.com/ratings/26108/name/plasencia-alma-fuerte-robustus-i · https://halfwheel.com/plasencia-adding-robusto-to-alma-fuerte-line
  },
  {
    id: 'la-aroma-de-cuba-mi-amor', brand: 'La Aroma de Cuba', line: 'Mi Amor Belicoso', vitola: 'Belicoso',
    lengthIn: 5.5, ringGauge: 54, country: 'Nicaragua', wrapper: 'Mexique San Andrés', wrapperShade: 'Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Caramel', 'Épices'], priceSingle: 9.75, priceBox: 243.75, boxCount: 25,
    rating: 4.3, ratingCount: 390,
    description: 'Un belicoso à cape maduro mexicaine aux reflets rougeâtres, gourmand et épicé : cacao, café et sucre caramélisé dans une fumée dense.',
    currency: 'USD',
    // Sources: https://www.cigarsinternational.com/product/la-aroma-de-cuba-mi-amor/6BD-PM.html · https://www.jrcigars.com/item/la-aroma-de-cuba-mi-amor/belicoso/lacmb · https://www.holts.com/cigars/staff-picks/la-aroma-de-cuba-mi-amor.html
  },
  {
    id: 'partagas-serie-d4', brand: 'Partagás', line: 'Serie D No. 4', vitola: 'Robusto',
    lengthIn: 4.9, ringGauge: 50, country: 'Cuba', wrapper: 'Cuba', wrapperShade: 'Colorado',
    binder: 'Cuba', filler: 'Cuba (Vuelta Abajo)', strength: 'Corsée',
    flavors: ['Terre', 'Cuir', 'Poivre', 'Café'], priceSingle: 23.8, priceBox: 595, boxCount: 25,
    rating: 4.6, ratingCount: 1900,
    description: 'Référence absolue du robusto cubain : puissant et terreux, il développe cuir, café torréfié et poivre, avec une longue finale boisée.',
    pairings: ['Rhum ambré'],
    currency: 'EUR',
    // Sources: https://www.douane.gouv.fr/sites/default/files/2026-12/04/Maquette%20JORF%201er%20janvier%202027.pdf · https://www.cigars-connect.com/en/cuban-cigar-prices-in-france-will-increase-on-february-1-2026/ · https://jamesfox.ie/products/partagas-serie-d-no-4
  },
  {
    id: 'ashton-vsg', brand: 'Ashton', line: 'VSG Robusto', vitola: 'Robusto',
    lengthIn: 5.5, ringGauge: 50, country: 'République dominicaine', wrapper: 'Équateur Sumatra Sun Grown', wrapperShade: 'Colorado Maduro',
    binder: 'République dominicaine', filler: 'République dominicaine', strength: 'Moyenne-Corsée',
    flavors: ['Boisé', 'Épices', 'Cuir', 'Fruits secs'], priceSingle: 16, priceBox: 384, boxCount: 24,
    rating: 4.4, ratingCount: 480,
    description: 'Cape Sumatra équatorienne cultivée au soleil sur un cœur dominicain vieilli : bois, épices douces, cuir et fruits secs, avec une construction irréprochable.',
    currency: 'USD',
    // Sources: https://www.cigarsinternational.com/product/ashton-vsg/A4A-PM.html · https://www.neptunecigar.com/cigars/ashton-vsg-robusto · https://www.jrcigars.com/item/ashton-vsg/robusto/ASVR.html
  },
];

export const catalogById = (id?: string) => CATALOG.find((c) => c.id === id);
