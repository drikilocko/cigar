import type { CatalogCigar } from '@/types';

/**
 * Local seed catalog (MVP). Will be replaced by the Supabase `cigars` table.
 * Prices are indicative per-cigar retail values.
 *
 * Contenu : exactement les références visibles dans les 5 vidéos de référence (Cigar Scanner
 * « KLARO HUMIDOR » + collection Cedar). Les prix montrés dans les vidéos (U.S. MSRP ou prix payé,
 * en USD) sont repris tels quels ; les autres prix viennent de MSRP relevés chez les détaillants US.
 * Les notes (rating / ratingCount) ne sont renseignées que lorsque la vidéo les affiche ; sinon
 * valeur neutre 4.0 / 0 avis.
 */
export const CATALOG: CatalogCigar[] = [
  /* ---------------- Cigar Scanner — « KLARO HUMIDOR » ---------------- */
  // Prix et note : vidéo (Cigar Scanner) — $11.63 / boîte $418.42 de 36, 3.85 (194 avis).
  {
    id: 'oliva-serie-v-lancero', brand: 'Oliva', line: 'Serie V Lancero', vitola: 'Lancero',
    lengthIn: 7, ringGauge: 38, country: 'Nicaragua', wrapper: 'Équateur Habano Sun Grown', wrapperShade: 'Colorado Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua (ligero de Jalapa)', strength: 'Corsée',
    flavors: ['Poivre', 'Café', 'Cacao', 'Cuir'], priceSingle: 11.63, priceBox: 418.42, boxCount: 36,
    rating: 3.85, ratingCount: 194,
    description: 'Format long et fin qui concentre la cape Habano équatorienne autour d\'un cœur de ligero nicaraguayen. Intense, il joue sur le poivre, le café serré et le cuir.',
    pairings: ['Whisky tourbé'],
    currency: 'USD',
    // Sources: https://neptunecigar.com/cigars/oliva-serie-v-lancero · https://mikescigars.com/oliva-serie-v-lancero · https://www.cigarsinternational.com/product/oliva-serie-v/1OB-PM.html
  },
  // Prix et note : vidéo (Cigar Scanner) — $27.20 / boîte $544 de 20, 3.99 (136 avis).
  {
    id: 'davidoff-winston-churchill-late-hour', brand: 'Davidoff', line: 'Winston Churchill The Late Hour', vitola: 'Robusto',
    lengthIn: 5, ringGauge: 52, country: 'République dominicaine', wrapper: 'Équateur Habano', wrapperShade: 'Maduro',
    binder: 'Mexique (San Andrés)', filler: 'Rép. dom. / Nicaragua (Condega Visus affiné en fûts de scotch)', strength: 'Moyenne-Corsée',
    flavors: ['Cuir', 'Cacao', 'Café', 'Épices'], priceSingle: 27.2, priceBox: 544, boxCount: 20,
    rating: 3.99, ratingCount: 136,
    description: 'Robusto du soir dont une partie du tabac nicaraguayen repose en fûts ayant contenu du whisky du Speyside. Sombre et velouté, il associe cuir, cacao et café avec une finale épicée.',
    pairings: ['Scotch single malt'],
    currency: 'USD',
    // Sources: https://www.neptunecigar.com/cigars/davidoff-winston-churchill-late-hour-robusto · https://atlanticcigar.com/davidoff-winston-churchill-the-late-hour-robusto · https://us.davidoffgeneva.com/davidoff-cigars/davidoff-winston-churchill-late-hour/
  },
  // Prix et note : vidéo (Cigar Scanner) — $62 / boîte $1240 de 20, 4.87 (3 avis).
  {
    id: 'peter-james-emergence-toro-elegance', brand: 'Peter James', line: 'Emergence Toro Elegance', vitola: 'Toro',
    lengthIn: 6.5, ringGauge: 50, country: 'République dominicaine', wrapper: 'Équateur Corojo hybride (Loja)', wrapperShade: 'Colorado',
    binder: 'Brésil (Mata Fina)', filler: 'Rép. dom. (Piloto Cubano) / Nicaragua / États-Unis', strength: 'Moyenne-Corsée',
    flavors: ['Boisé', 'Cèdre', 'Épices', 'Cacao'], priceSingle: 62, priceBox: 1240, boxCount: 20,
    rating: 4.87, ratingCount: 3,
    description: 'Premier cigare de Peter James Cigar Co., roulé en très petites quantités par un seul binôme de rouleurs. Sa cape Corojo de Loja, longuement fermentée, apporte une douceur terreuse que la sous-cape brésilienne relève d\'une touche cacaotée.',
    currency: 'USD',
    // Sources: https://halfwheel.com/peter-james-cigar-co-announces-emergence-as-first-cigar-release/436535 · https://cigarinspector.com/?p=83133 · https://luxurycigarclub.com/products/peter-james-emergence
  },
  // Prix et note : vidéo (Cigar Scanner) — $14 / boîte $140 de 10, 4.07 (3 avis). Aussi visible dans Cedar sous « Anunnaki Robusto ».
  {
    id: 'don-emmanuel-anunnaki-ki', brand: 'Don Emmanuel', line: 'Anunnaki Ki', vitola: 'Robusto',
    lengthIn: 5, ringGauge: 50, country: 'République dominicaine', wrapper: 'République dominicaine', wrapperShade: 'Colorado',
    binder: 'Mexique (San Andrés Negro)', filler: 'République dominicaine (cinq régions)', strength: 'Moyenne-Corsée',
    flavors: ['Cuir', 'Crème', 'Terre', 'Épices'], priceSingle: 14, priceBox: 140, boxCount: 10,
    rating: 4.07, ratingCount: 3,
    description: 'Robusto de la ligne Anunnaki, assemblage dominicain de cinq terroirs sous une sous-cape mexicaine San Andrés. Texture crémeuse, cœur de cuir et progression régulière vers une intensité soutenue.',
    currency: 'USD',
    // Sources: https://halfwheel.com/don-emmanuel-ships-annunaki-enki/480738/ · https://stogiepress.com/cigar_review/cigar-review-don-emmanuel-cigars-anunnaki-anu-toro-rated-91/ · https://luxurycigarclub.com/products/don-emmanuel-anunnaki
  },
  // Prix et note : vidéo (Cigar Scanner) — $15 / boîte $150 de 10, 4.16 (9 avis). Aussi visible dans Cedar sous « Anunnaki Toro ».
  {
    id: 'don-emmanuel-anunnaki-anu', brand: 'Don Emmanuel', line: 'Anunnaki Anu', vitola: 'Toro',
    lengthIn: 6, ringGauge: 52, country: 'République dominicaine', wrapper: 'République dominicaine', wrapperShade: 'Colorado',
    binder: 'Mexique (San Andrés Negro)', filler: 'République dominicaine (cinq régions)', strength: 'Moyenne-Corsée',
    flavors: ['Cuir', 'Crème', 'Boisé', 'Épices'], priceSingle: 15, priceBox: 150, boxCount: 10,
    rating: 4.16, ratingCount: 9,
    description: 'Le toro de la gamme Anunnaki : même mélange dominicain, plus de longueur pour laisser la sous-cape San Andrés installer ses notes terreuses. Fumée ronde, cuir et bois sur fond crémeux.',
    currency: 'USD',
    // Sources: https://stogiepress.com/cigar_review/cigar-review-don-emmanuel-cigars-anunnaki-anu-toro-rated-91/ · https://halfwheel.com/don-emmanuel-ships-annunaki-enki/480738/
  },
  // Prix et note : vidéo (fil social Cigar Scanner) — $26 / boîte $255 (10 tubes), 4.14 (76 avis).
  {
    id: 'padron-1926-no-90-tubo-maduro', brand: 'Padrón', line: '1926 Serie No. 90 Tubo Maduro', vitola: 'Robusto',
    lengthIn: 5.5, ringGauge: 52, country: 'Nicaragua', wrapper: 'Nicaragua Maduro', wrapperShade: 'Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Corsée',
    flavors: ['Cacao', 'Café', 'Terre', 'Poivre'], priceSingle: 26, priceBox: 255, boxCount: 10,
    rating: 4.14, ratingCount: 76,
    description: 'Seul module rond de la Serie 1926, présenté dans un tube rouge pour sa version maduro. Tabacs nicaraguayens longuement vieillis : cacao amer, café et terre, avec une pointe poivrée.',
    currency: 'USD',
    // Sources: https://atlanticcigar.com/padron-1926-series-no-90-tubo-maduro · https://halfwheel.com/padron-1926-serie-no-90-maduro · https://cigarking.com/padron-1926-no-90-tubo-maduro-5-5x52-box-10
  },

  /* ---------------- Cedar — collection (34 cigares) ---------------- */
  {
    id: 'horacio-premium-petit-gordo', brand: 'Horacio', line: 'Premium Cigar', vitola: 'Gordo',
    lengthIn: 4.5, ringGauge: 56, country: 'Nicaragua', wrapper: 'Équateur', wrapperShade: 'Colorado Maduro',
    binder: 'Costa Rica', filler: 'Nicaragua', strength: 'Corsée',
    flavors: ['Cuir', 'Café', 'Cacao', 'Cèdre'], priceSingle: 15,
    rating: 3, ratingCount: 1,
    description: 'Petit format épais de la maison suisse Horacio, roulé à Estelí. Cape équatorienne colorado maduro et sous-cape du Costa Rica pour une fumée riche, entre cuir, café et cacao.',
    currency: 'USD',
    // Format exact et prix non vérifiés. Sources: https://www.neptunecigar.com/cigar/horacio · https://www.cigarworld.de/en/horacio
  },
  {
    id: 'villiger-year-of-the-snake-perfecto', brand: 'Villiger', line: 'Year of the Snake 2025', vitola: 'Perfecto',
    lengthIn: 6, ringGauge: 58, country: 'Nicaragua', wrapper: 'Équateur Maduro', wrapperShade: 'Maduro',
    binder: 'Mexique', filler: 'Nicaragua', strength: 'Moyenne',
    flavors: ['Cacao', 'Caramel', 'Café', 'Cèdre'], priceSingle: 12,
    rating: 4, ratingCount: 0,
    description: 'Perfecto en édition limitée célébrant l\'année du Serpent. La cape maduro équatorienne apporte une douceur cacaotée et caramélisée, soutenue par une fumée de corps moyen aux accents de cèdre.',
    currency: 'USD',
    // Prix non vérifié. Sources: https://cigartrader.com/brand/villiger-year-of-the-snake · https://itscigar30.com/products/villiger-year-of-the-snake-2025 · https://mycigarpack.com/products/villiger-year-of-the-snake
  },
  // Prix : vidéo (Cedar, prix payé) — $15.80 ; boîte de 24 : MSRP détaillant.
  {
    id: 'oliva-serie-v-double-toro', brand: 'Oliva', line: 'Serie V Double Toro', vitola: 'Gordo',
    lengthIn: 6, ringGauge: 60, country: 'Nicaragua', wrapper: 'Équateur Habano Sun Grown', wrapperShade: 'Colorado Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua (ligero de Jalapa)', strength: 'Corsée',
    flavors: ['Poivre', 'Café', 'Cacao', 'Cuir'], priceSingle: 15.8, priceBox: 361.2, boxCount: 24,
    rating: 4, ratingCount: 0,
    description: 'Le gros module de la Serie V : 60 de cepo qui arrondissent l\'intensité du ligero de Jalapa. Fumée dense et généreuse, café noir, cacao et poivre, avec un fond de cuir.',
    currency: 'USD',
    // Sources: https://www.neptunecigar.com/cigars/oliva-serie-v-double-toro · https://www.gothamcigars.com/oliva-serie-v-double-toro
  },
  {
    id: 'aganorsa-jfr-lunatic-880', brand: 'Aganorsa Leaf', line: 'JFR Lunatic Habano 880', vitola: 'Gordo',
    lengthIn: 8, ringGauge: 80, country: 'Nicaragua', wrapper: 'Équateur Habano', wrapperShade: 'Colorado',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Moyenne-Corsée',
    flavors: ['Boisé', 'Épices', 'Cuir', 'Café'], priceSingle: 12.99, priceBox: 311.76, boxCount: 24,
    rating: 4, ratingCount: 0,
    description: 'Format géant de 8 pouces pour 80 de cepo, à réserver aux longues soirées. Tabacs nicaraguayens de la famille Fernández sous cape Habano d\'Équateur : bois, épices et cuir sur plusieurs heures.',
    currency: 'USD',
    // Sources: https://www.cigarsinternational.com/product/aganorsa-jfr-lunatic-habano/CFS-PM.html · https://www.cigarsdirect.com/collections/jfr/products/jfr-lunatic-habano-880
  },
  {
    id: 'el-septimo-rebelde-blue', brand: 'El Septimo', line: 'Luxus Rebelde Blue', vitola: 'Toro',
    lengthIn: 5.5, ringGauge: 56, country: 'Costa Rica', wrapper: 'Non communiqué (millésime 2007)', wrapperShade: 'Maduro',
    binder: 'République dominicaine', filler: 'Rép. dom. / Nicaragua / Honduras / Costa Rica', strength: 'Moyenne-Corsée',
    flavors: ['Cèdre', 'Poivre', 'Boisé', 'Terre'], priceSingle: 30, priceBox: 600, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Cigare de luxe costaricien de la Luxus Collection, sous une cape sombre gardée secrète. Cèdre, poivre, herbes et écorce composent un profil sec et boisé d\'intensité moyenne à soutenue.',
    currency: 'USD',
    // Sources: https://www.coronacigar.com/el-septimo-the-luxus-collection-rebelde-blue · https://oxfordcigarcompany.com/el-septimo-rebelde-blue · https://tobacconistofgreenwich.com/product/el-septimo-luxus-collection-rebelde-blue
  },
  {
    id: 'davidoff-signature-no-2', brand: 'Davidoff', line: 'Signature No. 2', vitola: 'Panatela',
    lengthIn: 6, ringGauge: 38, country: 'République dominicaine', wrapper: 'Équateur Connecticut', wrapperShade: 'Claro',
    binder: 'Équateur', filler: 'République dominicaine', strength: 'Légère-Moyenne',
    flavors: ['Crème', 'Cèdre', 'Noisette', 'Boisé'], priceSingle: 16.5, priceBox: 412.5, boxCount: 25,
    rating: 4, ratingCount: 0,
    description: 'Panetela fine de la ligne Signature, pensée pour une dégustation élégante d\'une quarantaine de minutes. Cape Connecticut claire, notes de crème, de cèdre et de noisette.',
    pairings: ['Champagne'],
    currency: 'USD',
    // Sources: https://us.davidoffgeneva.com/davidoff-signature-no-2/ · https://bespokeunit.com/articles/cigars/davidoff-signature-no-2/ · https://cigarcountry.com/product/davidoff-signature-no-2/
  },
  // Vidéo (Cedar) : « Davidoff Signature — Corona » = Signature 2000 (format corona 5 x 43).
  {
    id: 'davidoff-signature-2000', brand: 'Davidoff', line: 'Signature 2000', vitola: 'Corona',
    lengthIn: 5, ringGauge: 43, country: 'République dominicaine', wrapper: 'Équateur Connecticut', wrapperShade: 'Claro',
    binder: 'République dominicaine', filler: 'République dominicaine', strength: 'Légère-Moyenne',
    flavors: ['Crème', 'Cèdre', 'Café', 'Boisé'], priceSingle: 18.7, priceBox: 467.5, boxCount: 25,
    rating: 4.2, ratingCount: 620,
    description: 'Corona classique à cape Connecticut claire, pensé pour une pause courte. Doux et précis, il reste sur la crème, le cèdre et un léger café.',
    pairings: ['Cappuccino', 'Champagne'],
    currency: 'USD',
    // Sources: https://jamesfox.ie/products/davidoff-signature-2000 · https://www.neptunecigar.com/cigars/davidoff-signature-2000 · https://www.cigarsinternational.com/p/davidoff-signature-series-cigars/1512828/
  },
  // Vidéo (Cedar) : cape Connecticut Shade, pays Rép. dom., prix payé $27.80, note 5/5 (1 dégustation).
  {
    id: 'davidoff-winston-churchill-churchill', brand: 'Davidoff', line: 'Winston Churchill', vitola: 'Churchill',
    lengthIn: 7, ringGauge: 48, country: 'République dominicaine', wrapper: 'Équateur (Connecticut Shade)', wrapperShade: 'Colorado Claro',
    binder: 'Mexique (San Andrés)', filler: 'Rép. dom. / Nicaragua', strength: 'Moyenne',
    flavors: ['Crème', 'Noisette', 'Cèdre', 'Épices'], priceSingle: 27.8,
    rating: 5, ratingCount: 1,
    description: 'Le grand format de la ligne Winston Churchill, hommage au Premier ministre britannique. Long et régulier, il s\'ouvre sur une crème prononcée puis des fruits secs grillés et des épices douces.',
    pairings: ['Cognac'],
    currency: 'USD',
    // Sources: https://us.davidoffgeneva.com/davidoff-winston-churchill-the-original-series-churchill · https://halfwheel.com/davidoff-winston-churchill-churchill/80558/ · https://www.cigaraficionado.com/ratings/23497/name/davidoff-winston-churchill-churchill
  },
  {
    id: 'rocky-patel-vintage-1990-robusto', brand: 'Rocky Patel', line: 'Vintage 1990', vitola: 'Robusto',
    lengthIn: 5.5, ringGauge: 50, country: 'Honduras', wrapper: 'Honduras Broadleaf (vieilli)', wrapperShade: 'Maduro',
    binder: 'Nicaragua', filler: 'Rép. dom. / Nicaragua', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Noisette', 'Caramel'], priceSingle: 11.4, priceBox: 228, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Robusto à cape broadleaf hondurienne longuement vieillie, sombre et légèrement sucrée. Le cacao et le café dominent, adoucis par des touches de noisette et de caramel.',
    currency: 'USD',
    // Sources: https://neptunecigar.com/cigars/rocky-patel-vintage-1990-robusto · https://www.cigarplace.biz/rocky-patel-vintage-1990-robusto.html · https://atlanticcigar.com/rocky-patel-vintage-1990-robusto-1
  },
  // Vidéo : millésime lu « 1999 ? » (chiffres flous) — lecture à confirmer.
  {
    id: 'rocky-patel-vintage-1999-robusto', brand: 'Rocky Patel', line: 'Vintage 1999 Connecticut', vitola: 'Robusto',
    lengthIn: 5.5, ringGauge: 50, country: 'Honduras', wrapper: 'Connecticut Shade (vieillie)', wrapperShade: 'Claro',
    binder: 'Nicaragua', filler: 'Rép. dom. / Nicaragua', strength: 'Légère-Moyenne',
    flavors: ['Crème', 'Noisette', 'Cèdre', 'Miel'], priceSingle: 11.5, priceBox: 230, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Version claire de la famille Vintage : cape Connecticut vieillie plusieurs années sur un mélange dominicain et nicaraguayen. Doux et crémeux, il évoque la noisette, le cèdre et le miel.',
    currency: 'USD',
    // Prix non vérifié. Sources: https://www.cigarsinternational.com/product/rocky-patel-vintage-1999-connecticut/VKC-PM.html · https://cigarcountry.com/brand/vintage-1999-connecticut
  },
  // Prix : vidéo (Cedar, prix payé) — $14 ; boîte : MSRP détaillant.
  {
    id: 'rocky-patel-vintage-2003', brand: 'Rocky Patel', line: 'Vintage 2003 Cameroon', vitola: 'Robusto',
    lengthIn: 5.5, ringGauge: 50, country: 'Honduras', wrapper: 'Cameroun (vieilli)', wrapperShade: 'Colorado',
    binder: 'Nicaragua', filler: 'Rép. dom. / Nicaragua', strength: 'Moyenne',
    flavors: ['Épices', 'Boisé', 'Cuir', 'Crème'], priceSingle: 14, priceBox: 240, boxCount: 20,
    rating: 4.2, ratingCount: 690,
    description: 'Robusto hondurien habillé d\'une cape Cameroun patinée par plusieurs années de repos. Moelleux, il propose des épices douces, du bois et une touche de cuir crémeux.',
    currency: 'USD',
    // Sources: https://www.neptunecigar.com/cigars/rocky-patel-vintage-2003-robusto · https://cigarcountry.com/brand/vintage-2003-cameroon/ · https://www.cigarsinternational.com/product/rocky-patel-vintage-2003-cameroon/VKE-PM.html
  },
  {
    id: 'gurkha-cellar-reserve-kraken-xo', brand: 'Gurkha', line: 'Cellar Reserve 15 ans Kraken XO', vitola: 'Gordo',
    lengthIn: 6, ringGauge: 60, country: 'République dominicaine', wrapper: 'Criollo 98', wrapperShade: 'Colorado Maduro',
    binder: 'Rép. dom. (Olor)', filler: 'Rép. dom. (tabacs vieillis 15 ans)', strength: 'Moyenne-Corsée',
    flavors: ['Boisé', 'Cuir', 'Épices', 'Café'], priceSingle: 13, priceBox: 260, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Gordo de la Cellar Reserve, dont le cœur dominicain a reposé quinze ans avant roulage. Sous la cape Criollo 98, une fumée boisée et cuirée, relevée d\'épices et de café torréfié.',
    currency: 'USD',
    // Sources: https://atlanticcigar.com/gurkha-cellar-reserve-15-year-kraken-xo-gordo · https://www.neptunecigar.com/cigars/gurkha-cellar-reserve-15-years-kraken · https://www.cigaraficionado.com/ratings/15255/name/gurkha-cellar-reserve-15-kraken-xo-toro
  },
  {
    id: 'gurkha-cellar-reserve-edicion-especial-kraken', brand: 'Gurkha', line: 'Cellar Reserve Edición Especial Kraken', vitola: 'Gordo',
    lengthIn: 6, ringGauge: 60, country: 'République dominicaine', wrapper: 'Corojo', wrapperShade: 'Colorado',
    binder: 'République dominicaine', filler: 'Rép. dom. (tabacs vieillis 18 ans)', strength: 'Moyenne-Corsée',
    flavors: ['Boisé', 'Épices', 'Cuir', 'Fruits secs'], priceSingle: 14, priceBox: 280, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Variante Edición Especial de la Cellar Reserve, avec des tabacs dominicains de dix-huit ans sous une cape Corojo. Plus épicée que l\'original, elle garde un fond boisé et des fruits secs.',
    currency: 'USD',
    // Sources: https://elementvape.com/gurkha-cellar-reserve-18-year-edicion-especial-kraken · https://thecigarstore.com/Cigars/Gurkha-Cellar-Reserve-Cigars/Gurkha-Cellar-Reserve-18-Year-Edicion-Especial-Kraken.htm · https://www.cigarsdirect.com/collections/gurkha-cellar-reserve-edicion-especial/products/gurkha-cellar-reserve-edicion-especial-kraken
  },
  {
    id: 'gurkha-cellar-reserve-limitada-kraken', brand: 'Gurkha', line: 'Cellar Reserve Limitada Kraken', vitola: 'Gordo',
    lengthIn: 6, ringGauge: 60, country: 'République dominicaine', wrapper: 'Brésil Arapiraca Maduro', wrapperShade: 'Maduro',
    binder: 'Rép. dom. (Olor)', filler: 'Rép. dom. (tabacs vieillis 15 ans)', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Cuir', 'Épices'], priceSingle: 13.5, priceBox: 270, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Même cœur dominicain de quinze ans que la Cellar Reserve, mais habillé d\'une cape maduro brésilienne d\'Arapiraca. Plus sombre et plus sucrée : cacao, café et cuir.',
    currency: 'USD',
    // Sources: https://www.cigarplace.biz/all-brands/gurkha-cigars/gurkha-cellar-reserve-limitada.html · https://www.gothamcigars.com/gurkha-cellar-reserve-limitada-15-year-kraken · https://halfwheel.com/gurkha-ships-cellar-reserve-limitada/44926/
  },
  {
    id: 'aj-fernandez-amar-toro', brand: 'AJ Fernandez', line: 'Amar', vitola: 'Toro',
    lengthIn: 6, ringGauge: 56, country: 'Nicaragua', wrapper: 'Nicaragua Habano', wrapperShade: 'Colorado Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Poivre', 'Boisé'], priceSingle: 11.2, priceBox: 224, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Puro nicaraguayen roulé à l\'usine San Lotano, sous une cape Habano couleur chocolat. Le toro laisse s\'exprimer cacao et café, ponctués de poivre et de bois.',
    currency: 'USD',
    // Prix non vérifié. Sources: https://www.cigars.com/item/amar-by-aj-fernandez/toro/AJAMT.html · https://cigarcountry.com/product/aj-fernandez-amar-toro/ · https://ajfernandez.cigaraficionado.com/
  },
  {
    id: 'aj-fernandez-amar-robusto', brand: 'AJ Fernandez', line: 'Amar', vitola: 'Robusto',
    lengthIn: 5.5, ringGauge: 54, country: 'Nicaragua', wrapper: 'Nicaragua Habano', wrapperShade: 'Colorado Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Épices', 'Cuir'], priceSingle: 10.4, priceBox: 208, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Version robusto d\'Amar, plus concentrée : la cape Habano nicaraguayenne y livre rapidement cacao et café, avec des épices et une touche de cuir en finale.',
    currency: 'USD',
    // Sources: https://www.holts.com/cigars/new-arrivals/aj-fernandez-amar.html · https://mikescigars.com/amar-by-aj-fernandez-robusto · https://www.cigarsinternational.com/product/amar-by-aj-fernandez/AMR-PM.html
  },
  {
    id: 'oliva-serie-v-melanio-toro', brand: 'Oliva', line: 'Serie V Melanio', vitola: 'Toro',
    lengthIn: 6, ringGauge: 52, country: 'Nicaragua', wrapper: 'Équateur Sumatra', wrapperShade: 'Colorado',
    binder: 'Nicaragua', filler: 'Nicaragua (Jalapa)', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Crème', 'Épices'], priceSingle: 18.52, priceBox: 185.22, boxCount: 10,
    rating: 4, ratingCount: 0,
    description: 'Toro légèrement pressé à cape Sumatra d\'Équateur sur des tabacs de Jalapa. Ample et équilibré, il déroule cacao, café et une texture crémeuse ponctuée d\'épices.',
    pairings: ['Bourbon', 'Chocolat noir'],
    currency: 'USD',
    // Sources: https://www.holts.com/cigars/staff-picks/oliva-serie-v-melanio.html · https://www.cigarsinternational.com/product/oliva-serie-v-melanio/1OD-PM.html
  },
  {
    id: 'oliva-serie-v-melanio-double-toro', brand: 'Oliva', line: 'Serie V Melanio Double Toro', vitola: 'Gordo',
    lengthIn: 6, ringGauge: 60, country: 'Nicaragua', wrapper: 'Équateur Sumatra', wrapperShade: 'Colorado',
    binder: 'Nicaragua', filler: 'Nicaragua (Jalapa)', strength: 'Moyenne-Corsée',
    flavors: ['Cacao', 'Café', 'Crème', 'Boisé'], priceSingle: 19.5, priceBox: 195, boxCount: 10,
    rating: 4, ratingCount: 0,
    description: 'Le grand format pressé de la Melanio, 6 pouces pour 60 de cepo. Plus de fraîcheur et de rondeur que le toro, avec le même registre cacao, café crème et bois.',
    currency: 'USD',
    // Prix non vérifié. Sources: https://neptunecigar.com/cigars/oliva-serie-v-melanio-double-toro · https://tobacconistofgreenwich.com/product/oliva-serie-v-melanio-double-toro/ · https://halfwheel.com/oliva-serie-v-melanio-double-toro-prerelease/47659
  },
  {
    id: 'my-father-la-gran-oferta-robusto', brand: 'My Father', line: 'La Gran Oferta', vitola: 'Robusto',
    lengthIn: 5, ringGauge: 50, country: 'Nicaragua', wrapper: 'Équateur Habano Rosado', wrapperShade: 'Colorado',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Moyenne-Corsée',
    flavors: ['Poivre', 'Noisette', 'Cacao', 'Caramel'], priceSingle: 8.6, priceBox: 172, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Robusto de la famille García à cape Habano Rosado équatorienne. Le poivre noir ouvre, l\'amande et le chocolat suivent, avant une finale qui rappelle le caramel salé.',
    currency: 'USD',
    // Sources: https://www.cigaraficionado.com/ratings/21439/name/my-father-la-gran-oferta-robusto · https://neptunecigar.com/cigars/my-father-la-gran-oferta-robusto · https://www.holts.com/cigars/all-cigar-brands/my-father-la-gran-oferta.html
  },
  {
    id: 'oliva-serie-v-135th-anniversary', brand: 'Oliva', line: 'Serie V 135th Anniversary', vitola: 'Perfecto',
    lengthIn: 5.5, ringGauge: 54, country: 'Nicaragua', wrapper: 'Équateur Habano Sun Grown', wrapperShade: 'Colorado Maduro',
    binder: 'Nicaragua', filler: 'Nicaragua', strength: 'Corsée',
    flavors: ['Cacao', 'Café', 'Épices', 'Cuir'], priceSingle: 10, priceBox: 120, boxCount: 12,
    rating: 4, ratingCount: 0,
    description: 'Édition limitée célébrant 135 ans de la famille Oliva dans le tabac, en perfecto effilé côté pied. Le profil Serie V, puissant et chocolaté, y gagne en concentration dès l\'allumage.',
    currency: 'USD',
    // Sources: https://neptunecigar.com/cigars/oliva-serie-v-135th-anniversary-edicion-limitada · https://halfwheel.com/oliva-serie-v-135th-anniversary-edicion-limitada/403894 · https://www.holts.com/clubhouse/node/1578
  },
  {
    id: 'cao-pilon-robusto', brand: 'CAO', line: 'Pilón', vitola: 'Robusto',
    lengthIn: 5, ringGauge: 52, country: 'Nicaragua', wrapper: 'Équateur Habano', wrapperShade: 'Colorado',
    binder: 'Nicaragua', filler: 'Nicaragua (Estelí, Ometepe)', strength: 'Moyenne-Corsée',
    flavors: ['Épices', 'Boisé', 'Café', 'Caramel'], priceSingle: 6.5, priceBox: 130, boxCount: 20,
    rating: 4, ratingCount: 0,
    description: 'Hommage à la fermentation traditionnelle en pilón, plus lente que les méthodes modernes. Les tabacs d\'Estelí et d\'Ometepe donnent un robusto épicé et boisé, adouci par une note sucrée.',
    currency: 'USD',
    // Prix : MSRP de lancement. Sources: https://halfwheel.com/cao-pilon-robusto · https://www.cigars-connect.com/en/cao-pilon-robusto · https://blindmanspuff.com/?p=44612
  },
];

export const catalogById = (id?: string) => CATALOG.find((c) => c.id === id);
