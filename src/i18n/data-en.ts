/**
 * English for catalog data (src/data/catalog.ts), derived facts (src/data/cigar-facts.ts) and
 * guides (src/data/guides.ts), keyed by the French string as stored in the data. The automatic
 * Text translation picks them up when they are rendered. Brand / line names, vitolas and the
 * Spanish shade names (Claro, Colorado, Maduro, Oscuro…) are proper nouns and stay as they are.
 * Merged into the dictionary through en-b.ts.
 */
export const dataEn: Record<string, string> = {
  /* ---------------- Countries ---------------- */
  'République dominicaine': 'Dominican Republic',
  'Rép. dom.': 'Dominican Rep.',
  Équateur: 'Ecuador',
  Mexique: 'Mexico',
  Brésil: 'Brazil',
  Cameroun: 'Cameroon',
  'États-Unis': 'United States',
  Cuba: 'Cuba',

  /* ---------------- Wrapper / binder / filler origins ---------------- */
  'Équateur Habano Sun Grown': 'Ecuador Habano Sun Grown',
  'Nicaragua (ligero de Jalapa)': 'Nicaragua (Jalapa ligero)',
  'Équateur Habano': 'Ecuador Habano',
  'Mexique (San Andrés)': 'Mexico (San Andrés)',
  'Rép. dom. / Nicaragua (Condega Visus affiné en fûts de scotch)': 'Dominican Rep. / Nicaragua (Condega Visus aged in Scotch casks)',
  'Équateur Corojo hybride (Loja)': 'Ecuador Corojo hybrid (Loja)',
  'Brésil (Mata Fina)': 'Brazil (Mata Fina)',
  'Rép. dom. (Piloto Cubano) / Nicaragua / États-Unis': 'Dominican Rep. (Piloto Cubano) / Nicaragua / United States',
  'Mexique (San Andrés Negro)': 'Mexico (San Andrés Negro)',
  'République dominicaine (cinq régions)': 'Dominican Republic (five regions)',
  'Nicaragua Maduro': 'Nicaragua Maduro',
  'Équateur Maduro': 'Ecuador Maduro',
  'Non communiqué (millésime 2007)': 'Undisclosed (2007 vintage)',
  'Rép. dom. / Nicaragua / Honduras / Costa Rica': 'Dominican Rep. / Nicaragua / Honduras / Costa Rica',
  'Équateur Connecticut': 'Ecuador Connecticut',
  'Équateur (Connecticut Shade)': 'Ecuador (Connecticut Shade)',
  'Rép. dom. / Nicaragua': 'Dominican Rep. / Nicaragua',
  'Honduras Broadleaf (vieilli)': 'Honduras Broadleaf (aged)',
  'Connecticut Shade (vieillie)': 'Connecticut Shade (aged)',
  'Cameroun (vieilli)': 'Cameroon (aged)',
  'Rép. dom. (Olor)': 'Dominican Rep. (Olor)',
  'Rép. dom. (tabacs vieillis 15 ans)': 'Dominican Rep. (tobaccos aged 15 years)',
  'Rép. dom. (tabacs vieillis 18 ans)': 'Dominican Rep. (tobaccos aged 18 years)',
  'Brésil Arapiraca Maduro': 'Brazil Arapiraca Maduro',
  'Équateur Sumatra': 'Ecuador Sumatra',
  'Équateur Habano Rosado': 'Ecuador Habano Rosado',
  'Nicaragua (Estelí, Ometepe)': 'Nicaragua (Estelí, Ometepe)',
  'Cellar Reserve 15 ans Kraken XO': 'Cellar Reserve 15 Year Kraken XO',

  /* ---------------- Pairings ---------------- */
  'Whisky tourbé': 'Peated whisky',
  'Scotch single malt': 'Single malt Scotch',
  'Chocolat noir': 'Dark chocolate',

  /* ---------------- Catalog descriptions ---------------- */
  "Format long et fin qui concentre la cape Habano équatorienne autour d'un cœur de ligero nicaraguayen. Intense, il joue sur le poivre, le café serré et le cuir.":
    'A long, slim format that focuses the Ecuadorian Habano wrapper around a core of Nicaraguan ligero. Intense, it plays on pepper, espresso and leather.',
  'Robusto du soir dont une partie du tabac nicaraguayen repose en fûts ayant contenu du whisky du Speyside. Sombre et velouté, il associe cuir, cacao et café avec une finale épicée.':
    'An evening robusto in which part of the Nicaraguan tobacco rests in casks that once held Speyside whisky. Dark and velvety, it combines leather, cocoa and coffee with a spicy finish.',
  "Premier cigare de Peter James Cigar Co., roulé en très petites quantités par un seul binôme de rouleurs. Sa cape Corojo de Loja, longuement fermentée, apporte une douceur terreuse que la sous-cape brésilienne relève d'une touche cacaotée.":
    'The first cigar from Peter James Cigar Co., rolled in very small quantities by a single pair of rollers. Its long-fermented Loja Corojo wrapper brings an earthy sweetness that the Brazilian binder lifts with a hint of cocoa.',
  'Robusto de la ligne Anunnaki, assemblage dominicain de cinq terroirs sous une sous-cape mexicaine San Andrés. Texture crémeuse, cœur de cuir et progression régulière vers une intensité soutenue.':
    'A robusto from the Anunnaki line, a Dominican blend from five growing regions under a Mexican San Andrés binder. Creamy texture, a leathery core and a steady build towards sustained intensity.',
  'Le toro de la gamme Anunnaki : même mélange dominicain, plus de longueur pour laisser la sous-cape San Andrés installer ses notes terreuses. Fumée ronde, cuir et bois sur fond crémeux.':
    'The toro of the Anunnaki range: the same Dominican blend, with extra length that lets the San Andrés binder settle its earthy notes. Round smoke, leather and wood over a creamy base.',
  'Seul module rond de la Serie 1926, présenté dans un tube rouge pour sa version maduro. Tabacs nicaraguayens longuement vieillis : cacao amer, café et terre, avec une pointe poivrée.':
    'The only round vitola of the 1926 Serie, presented in a red tube for its maduro version. Long-aged Nicaraguan tobaccos: bitter cocoa, coffee and earth, with a peppery touch.',
  'Petit format épais de la maison suisse Horacio, roulé à Estelí. Cape équatorienne colorado maduro et sous-cape du Costa Rica pour une fumée riche, entre cuir, café et cacao.':
    'A short, thick format from the Swiss house Horacio, rolled in Estelí. An Ecuadorian colorado maduro wrapper and a Costa Rican binder give a rich smoke of leather, coffee and cocoa.',
  "Perfecto en édition limitée célébrant l'année du Serpent. La cape maduro équatorienne apporte une douceur cacaotée et caramélisée, soutenue par une fumée de corps moyen aux accents de cèdre.":
    'A limited-edition perfecto celebrating the Year of the Snake. The Ecuadorian maduro wrapper brings a cocoa and caramel sweetness, carried by a medium-bodied smoke with cedar accents.',
  "Le gros module de la Serie V : 60 de cepo qui arrondissent l'intensité du ligero de Jalapa. Fumée dense et généreuse, café noir, cacao et poivre, avec un fond de cuir.":
    'The big ring gauge of the Serie V: a 60 ring that rounds out the intensity of the Jalapa ligero. Dense, generous smoke, black coffee, cocoa and pepper, over a leather base.',
  "Format géant de 8 pouces pour 80 de cepo, à réserver aux longues soirées. Tabacs nicaraguayens de la famille Fernández sous cape Habano d'Équateur : bois, épices et cuir sur plusieurs heures.":
    'A giant 8-inch, 80-ring format, best kept for long evenings. Nicaraguan tobaccos from the Fernández family under an Ecuadorian Habano wrapper: wood, spice and leather over several hours.',
  "Cigare de luxe costaricien de la Luxus Collection, sous une cape sombre gardée secrète. Cèdre, poivre, herbes et écorce composent un profil sec et boisé d'intensité moyenne à soutenue.":
    'A Costa Rican luxury cigar from the Luxus Collection, under a dark wrapper kept secret. Cedar, pepper, herbs and bark make up a dry, woody profile of medium to full intensity.',
  "Panetela fine de la ligne Signature, pensée pour une dégustation élégante d'une quarantaine de minutes. Cape Connecticut claire, notes de crème, de cèdre et de noisette.":
    'A slim panetela from the Signature line, designed for an elegant smoke of about forty minutes. Light Connecticut wrapper, notes of cream, cedar and hazelnut.',
  'Corona classique à cape Connecticut claire, pensé pour une pause courte. Doux et précis, il reste sur la crème, le cèdre et un léger café.':
    'A classic corona with a light Connecticut wrapper, made for a short break. Mild and precise, it stays on cream, cedar and a light coffee note.',
  "Le grand format de la ligne Winston Churchill, hommage au Premier ministre britannique. Long et régulier, il s'ouvre sur une crème prononcée puis des fruits secs grillés et des épices douces.":
    'The large format of the Winston Churchill line, a tribute to the British Prime Minister. Long and even, it opens on pronounced cream, then toasted nuts and gentle spice.',
  'Robusto à cape broadleaf hondurienne longuement vieillie, sombre et légèrement sucrée. Le cacao et le café dominent, adoucis par des touches de noisette et de caramel.':
    'A robusto with a long-aged Honduran broadleaf wrapper, dark and slightly sweet. Cocoa and coffee dominate, softened by touches of hazelnut and caramel.',
  'Version claire de la famille Vintage : cape Connecticut vieillie plusieurs années sur un mélange dominicain et nicaraguayen. Doux et crémeux, il évoque la noisette, le cèdre et le miel.':
    'The light version of the Vintage family: a Connecticut wrapper aged several years over a Dominican and Nicaraguan blend. Mild and creamy, it recalls hazelnut, cedar and honey.',
  'Robusto hondurien habillé d’une cape Cameroun patinée par plusieurs années de repos. Moelleux, il propose des épices douces, du bois et une touche de cuir crémeux.':
    'A Honduran robusto dressed in a Cameroon wrapper mellowed by several years of rest. Smooth, it offers gentle spice, wood and a touch of creamy leather.',
  "Robusto hondurien habillé d'une cape Cameroun patinée par plusieurs années de repos. Moelleux, il propose des épices douces, du bois et une touche de cuir crémeux.":
    'A Honduran robusto dressed in a Cameroon wrapper mellowed by several years of rest. Smooth, it offers gentle spice, wood and a touch of creamy leather.',
  'Gordo de la Cellar Reserve, dont le cœur dominicain a reposé quinze ans avant roulage. Sous la cape Criollo 98, une fumée boisée et cuirée, relevée d’épices et de café torréfié.':
    'A gordo from the Cellar Reserve, whose Dominican filler rested fifteen years before rolling. Under the Criollo 98 wrapper, a woody, leathery smoke lifted by spice and roasted coffee.',
  "Gordo de la Cellar Reserve, dont le cœur dominicain a reposé quinze ans avant roulage. Sous la cape Criollo 98, une fumée boisée et cuirée, relevée d'épices et de café torréfié.":
    'A gordo from the Cellar Reserve, whose Dominican filler rested fifteen years before rolling. Under the Criollo 98 wrapper, a woody, leathery smoke lifted by spice and roasted coffee.',
  "Variante Edición Especial de la Cellar Reserve, avec des tabacs dominicains de dix-huit ans sous une cape Corojo. Plus épicée que l'original, elle garde un fond boisé et des fruits secs.":
    'The Edición Especial variant of the Cellar Reserve, with eighteen-year-old Dominican tobaccos under a Corojo wrapper. Spicier than the original, it keeps a woody base and dried fruit.',
  "Même cœur dominicain de quinze ans que la Cellar Reserve, mais habillé d'une cape maduro brésilienne d'Arapiraca. Plus sombre et plus sucrée : cacao, café et cuir.":
    'The same fifteen-year Dominican filler as the Cellar Reserve, dressed in a Brazilian Arapiraca maduro wrapper. Darker and sweeter: cocoa, coffee and leather.',
  "Puro nicaraguayen roulé à l'usine San Lotano, sous une cape Habano couleur chocolat. Le toro laisse s'exprimer cacao et café, ponctués de poivre et de bois.":
    'A Nicaraguan puro rolled at the San Lotano factory, under a chocolate-colored Habano wrapper. The toro lets cocoa and coffee come through, punctuated by pepper and wood.',
  "Version robusto d'Amar, plus concentrée : la cape Habano nicaraguayenne y livre rapidement cacao et café, avec des épices et une touche de cuir en finale.":
    'The robusto version of Amar, more concentrated: the Nicaraguan Habano wrapper quickly delivers cocoa and coffee, with spice and a touch of leather on the finish.',
  "Toro légèrement pressé à cape Sumatra d'Équateur sur des tabacs de Jalapa. Ample et équilibré, il déroule cacao, café et une texture crémeuse ponctuée d'épices.":
    'A lightly pressed toro with an Ecuadorian Sumatra wrapper over Jalapa tobaccos. Full and balanced, it unfolds cocoa, coffee and a creamy texture dotted with spice.',
  'Le grand format pressé de la Melanio, 6 pouces pour 60 de cepo. Plus de fraîcheur et de rondeur que le toro, avec le même registre cacao, café crème et bois.':
    'The large pressed format of the Melanio, 6 inches by 60 ring. Cooler and rounder than the toro, with the same range of cocoa, café crème and wood.',
  "Robusto de la famille García à cape Habano Rosado équatorienne. Le poivre noir ouvre, l'amande et le chocolat suivent, avant une finale qui rappelle le caramel salé.":
    'A robusto from the García family with an Ecuadorian Habano Rosado wrapper. Black pepper opens, almond and chocolate follow, before a finish reminiscent of salted caramel.',
  "Édition limitée célébrant 135 ans de la famille Oliva dans le tabac, en perfecto effilé côté pied. Le profil Serie V, puissant et chocolaté, y gagne en concentration dès l'allumage.":
    'A limited edition celebrating 135 years of the Oliva family in tobacco, as a perfecto tapered at the foot. The powerful, chocolatey Serie V profile gains concentration from the first light.',
  "Hommage à la fermentation traditionnelle en pilón, plus lente que les méthodes modernes. Les tabacs d'Estelí et d'Ometepe donnent un robusto épicé et boisé, adouci par une note sucrée.":
    'A tribute to traditional pilón fermentation, slower than modern methods. Tobaccos from Estelí and Ometepe make a spicy, woody robusto, softened by a sweet note.',

  /* ---------------- Brand histories (src/data/cigar-facts.ts) ---------------- */
  'Fondée en 1964 à Miami par José Orlando Padrón, exilé cubain, la maison roule ses cigares à Estelí (Nicaragua). Les séries Anniversary, au format « box-pressed », ont fait sa réputation.':
    'Founded in 1964 in Miami by José Orlando Padrón, a Cuban exile, the house rolls its cigars in Estelí (Nicaragua). The box-pressed Anniversary series built its reputation.',
  'Née en 1912 à Ybor City (Tampa) grâce à Arturo Fuente, la famille produit aujourd’hui à Santiago, en République dominicaine. Carlito Fuente y a créé l’OpusX, l’un des cigares les plus recherchés au monde.':
    'Born in 1912 in Ybor City (Tampa) thanks to Arturo Fuente, the family now produces in Santiago, Dominican Republic. Carlito Fuente created the OpusX there, one of the most sought-after cigars in the world.',
  'Groupe de planteurs nicaraguayens issu de Casa Fernández, fondé par Eduardo Fernández. Il cultive ses propres tabacs dans les vallées de Jalapa et d’Estelí et signe notamment la gamme JFR.':
    'A group of Nicaraguan growers that grew out of Casa Fernández, founded by Eduardo Fernández. It grows its own tobacco in the Jalapa and Estelí valleys and makes, among others, the JFR line.',
  'Fondée en 1968 dans le Tennessee par Cano A. Ozgener, d’abord pour des pipes en écume, la marque est passée au cigare dans les années 1990. Elle appartient à General Cigar depuis 2007.':
    'Founded in 1968 in Tennessee by Cano A. Ozgener, first for meerschaum pipes, the brand moved to cigars in the 1990s. It has belonged to General Cigar since 2007.',
  'Jeune maison de cigares dominicains dont la ligne Anunnaki, aux noms empruntés à la mythologie sumérienne, assemble des tabacs de plusieurs régions de la République dominicaine.':
    'A young Dominican cigar house whose Anunnaki line, named after Sumerian mythology, blends tobaccos from several regions of the Dominican Republic.',
  'Maison de luxe reprise en 2016 par Zaya Younan, qui produit au Costa Rica des cigares en séries limitées aux bagues très travaillées.':
    'A luxury house taken over in 2016 by Zaya Younan, producing limited-series cigars with elaborate bands in Costa Rica.',
  'Marque née en 1887 selon sa propre histoire, relancée en 1989 par Kaizad Hansotia. Connue pour ses éditions de luxe, elle fait rouler en République dominicaine et au Nicaragua.':
    'A brand born in 1887 according to its own history, relaunched in 1989 by Kaizad Hansotia. Known for its luxury editions, it has its cigars rolled in the Dominican Republic and Nicaragua.',
  'Marque suisse créée par trois chefs cuisiniers passionnés de tabac, dont les cigares sont roulés à Estelí, au Nicaragua.':
    'A Swiss brand created by three chefs passionate about tobacco, whose cigars are rolled in Estelí, Nicaragua.',
  'Peter James Cigar Co. est une coentreprise avec Luciano Cigars ; Emergence, lancé en 2024, est son premier cigare, produit en très petites quantités.':
    'Peter James Cigar Co. is a joint venture with Luciano Cigars; Emergence, launched in 2024, is its first cigar, made in very small quantities.',
  'Maison familiale suisse fondée en 1888 par Jean Villiger. Connue pour ses cigarillos, elle propose aussi des cigares roulés main, dont des éditions limitées annuelles.':
    'A Swiss family house founded in 1888 by Jean Villiger. Known for its cigarillos, it also offers hand-rolled cigars, including annual limited editions.',
  'Créée en 1985 par Robert Levin, propriétaire d’une boutique historique de Philadelphie. Les Ashton sont fabriqués par la famille Fuente en République dominicaine.':
    'Created in 1985 by Robert Levin, owner of a historic Philadelphia tobacco shop. Ashton cigars are made by the Fuente family in the Dominican Republic.',
  'Lancée en 1966 à La Havane, Cohiba fut d’abord réservée à Fidel Castro et aux cadeaux diplomatiques avant d’être commercialisée en 1982. Son nom vient du mot taïno désignant le tabac.':
    'Launched in 1966 in Havana, Cohiba was at first reserved for Fidel Castro and diplomatic gifts before going on sale in 1982. Its name comes from the Taíno word for tobacco.',
  'Zino Davidoff ouvre sa boutique de Genève au début du XXᵉ siècle. Produits à Cuba jusqu’en 1990, les Davidoff sont depuis élaborés en République dominicaine, réputés pour leur finesse.':
    'Zino Davidoff opened his Geneva shop in the early 20th century. Made in Cuba until 1990, Davidoff cigars have since been produced in the Dominican Republic and are known for their finesse.',
  'Fondée en 1996 à New York par Jonathan Drew et Marvin Samel, Drew Estate s’est installée à Estelí. Connue pour ses cigares aromatisés (Acid) comme pour la très prisée Liga Privada.':
    'Founded in 1996 in New York by Jonathan Drew and Marvin Samel, Drew Estate settled in Estelí. It is known both for its infused cigars (Acid) and for the highly prized Liga Privada.',
  'Abdel J. Fernández, petit-fils d’un torcedor cubain, a bâti son usine à Estelí (Nicaragua). Il signe ses propres marques et roule pour de nombreuses maisons.':
    'Abdel J. Fernández, grandson of a Cuban torcedor, built his factory in Estelí (Nicaragua). He makes his own brands and rolls for many other houses.',
  'Marque cubaine fondée en 1865 par José Gener, du nom d’une plantation de la Vuelta Abajo. Ses cigares sont réputés pour leur élégance et leur douceur.':
    'A Cuban brand founded in 1865 by José Gener, named after a plantation in the Vuelta Abajo. Its cigars are known for their elegance and mildness.',
  'Ancien nom de marque cubaine relancé au début des années 2000 par Ashton. Les cigares sont fabriqués au Nicaragua par la famille Garcia (My Father).':
    'An old Cuban brand name revived in the early 2000s by Ashton. The cigars are made in Nicaragua by the Garcia family (My Father).',
  'Créée en 1935 à La Havane, la marque tire son nom du Comte de Monte-Cristo, roman lu à voix haute aux rouleurs. Le No. 2, torpedo emblématique, est une référence mondiale.':
    'Created in 1935 in Havana, the brand takes its name from The Count of Monte Cristo, a novel read aloud to the rollers. The No. 2, its iconic torpedo, is a worldwide benchmark.',
  'Fondée en 2008 par José « Pepín » García et son fils Jaime à Estelí. Maîtres rouleurs d’origine cubaine, ils cultivent leur propre tabac au Nicaragua.':
    'Founded in 2008 by José “Pepín” García and his son Jaime in Estelí. Master rollers of Cuban origin, they grow their own tobacco in Nicaragua.',
  'Famille de planteurs depuis 1886 à Cuba, les Oliva produisent aujourd’hui à Estelí (Nicaragua). La Serie V a popularisé le Ligero de Jalapa.':
    'Tobacco growers in Cuba since 1886, the Oliva family now produces in Estelí (Nicaragua). The Serie V made Jalapa ligero popular.',
  'Fondée en 1845 par Jaime Partagás à La Havane, dans une fabrique toujours célèbre. Ses cigares sont réputés pour leur caractère terreux et corsé.':
    'Founded in 1845 by Jaime Partagás in Havana, in a factory that is still famous. Its cigars are known for their earthy, full-bodied character.',
  'Fondée en 1992 à Miami par Nick Perdomo Jr., petit-fils d’un torcedor cubain. La famille cultive et vieillit ses tabacs au Nicaragua.':
    'Founded in 1992 in Miami by Nick Perdomo Jr., grandson of a Cuban torcedor. The family grows and ages its tobacco in Nicaragua.',
  'Planteurs depuis 1865, les Plasencia sont parmi les plus grands producteurs de tabac d’Amérique centrale (Nicaragua, Honduras) avant de lancer leurs propres cigares.':
    'Growers since 1865, the Plasencias were among the largest tobacco producers in Central America (Nicaragua, Honduras) before launching their own cigars.',
  'Ancien avocat à Los Angeles, Rakesh « Rocky » Patel lance sa marque en 1995. Ses cigares, produits au Honduras et au Nicaragua, ont démocratisé le cigare premium.':
    'A former Los Angeles lawyer, Rakesh “Rocky” Patel launched his brand in 1995. His cigars, made in Honduras and Nicaragua, brought premium cigars to a wide audience.',
  'Marque cubaine fondée en 1875, rendue célèbre par Winston Churchill, qui a donné son nom à son format préféré.':
    'A Cuban brand founded in 1875, made famous by Winston Churchill, who gave his name to his favorite format.',

  /* ---------------- Construction & descriptors (src/data/cigar-facts.ts) ---------------- */
  'Fait main': 'Handmade',
  Ronde: 'Round',
  Cuiré: 'Leathery',
  Torréfié: 'Roasted',
  Chocolaté: 'Chocolatey',
  Poivré: 'Peppery',
  Épicé: 'Spicy',
  Terreux: 'Earthy',
  Noisetté: 'Nutty',
  Crémeux: 'Creamy',
  Mielleux: 'Honeyed',
  Acidulé: 'Tangy',
  Fruité: 'Fruity',
  Vanillé: 'Vanilla',
  Caramélisé: 'Caramelized',
  Léger: 'Light',
  Rond: 'Round',
  Équilibré: 'Balanced',
  Riche: 'Rich',
  Puissant: 'Powerful',
  Intense: 'Intense',
  Complexe: 'Complex',
  Régulier: 'Even',

  /* ---------------- Sea Cave guide notes (src/data/guides.ts) ---------------- */
  'Court et intense, parfait pour une pause.': 'Short and intense, perfect for a break.',
  'Effilé aux deux bouts, arômes qui évoluent vite.': 'Tapered at both ends, with aromas that evolve quickly.',
  'Fin et élégant, la cape domine le goût.': 'Slim and elegant, the wrapper dominates the taste.',
  'Le format classique, équilibre cape / tripe.': 'The classic format, balancing wrapper and filler.',
  'Court mais généreux : le format le plus populaire.': 'Short but generous: the most popular format.',
  'Tête conique courte qui concentre la fumée.': 'A short tapered head that concentrates the smoke.',
  'Une corona allongée, raffinée et aérienne.': 'A lengthened corona, refined and airy.',
  'Un robusto prolongé, combustion fraîche.': 'An extended robusto with a cool burn.',
  'Très fin et long, exigeant mais saisissant.': 'Very slim and long, demanding but striking.',
  'Tête pointue, la fumée se concentre en bouche.': 'A pointed head; the smoke concentrates on the palate.',
  'Gros module, fumée ample et plus douce.': 'A large ring gauge, with full, milder smoke.',
  'Le grand classique des longues soirées.': 'The great classic for long evenings.',

  /* ---------------- Wrapper shade guide ---------------- */
  'Teinte verdâtre (Candela), séchage rapide. Herbacé, très doux, presque végétal.':
    'Greenish shade (Candela), quick-dried. Grassy, very mild, almost vegetal.',
  'Rare aujourd’hui, prisé des amateurs de curiosités.': 'Rare today, prized by lovers of curiosities.',
  'Blond pâle, souvent cultivé sous ombrière (Connecticut Shade). Crème, noisette fraîche, notes florales.':
    'Pale blond, often shade-grown (Connecticut Shade). Cream, fresh hazelnut, floral notes.',
  'Idéal le matin ou pour débuter.': 'Ideal in the morning or for beginners.',
  'Brun clair doré. Bois clair, pain grillé, légère douceur.': 'Light golden brown. Light wood, toast, a gentle sweetness.',
  'Polyvalent, s’accorde avec presque tout.': 'Versatile, pairs with almost anything.',
  'Brun moyen aux reflets orangés. Épices douces, cèdre, noisette grillée.':
    'Medium brown with orange glints. Gentle spice, cedar, toasted hazelnut.',
  'Très répandu sur les ligues équilibrées.': 'Very common on balanced blends.',
  'Brun-rouge, huileux. Arômes riches : cèdre, épices, cuir naissant.': 'Reddish brown, oily. Rich aromas: cedar, spice, a hint of leather.',
  'Les capes Cameroun et Habano s’y retrouvent souvent.': 'Cameroon and Habano wrappers often fall here.',
  'Brun foncé. Cacao, café, fruits secs, belle rondeur.': 'Dark brown. Cocoa, coffee, dried fruit, a lovely roundness.',
  'Le meilleur des deux mondes : richesse et finesse.': 'The best of both worlds: richness and finesse.',
  'Très foncé, fermentation prolongée. Sucrosité naturelle, chocolat noir, café, mélasse.':
    'Very dark, long fermentation. Natural sweetness, dark chocolate, coffee, molasses.',
  'Plus sucré qu’il n’y paraît, pas forcément plus fort.': 'Sweeter than it looks, not necessarily stronger.',
  'Presque noir, laissé longtemps sur la plante. Terre, poivre noir, cacao amer, intensité.':
    'Almost black, left long on the plant. Earth, black pepper, bitter cocoa, intensity.',
  'Pour les palais habitués aux saveurs profondes.': 'For palates used to deep flavors.',

  /* ---------------- Ring gauge guide ---------------- */
  'Très fin : la cape domine, fumée chaude et concentrée. Demande un tirage lent.':
    'Very slim: the wrapper dominates, with warm, concentrated smoke. Needs a slow draw.',
  'Fin à moyen : grande élégance, arômes nets et précis.': 'Slim to medium: great elegance, clean and precise aromas.',
  'Moyen : le juste milieu, équilibre entre cape et tripe.': 'Medium: the happy medium, balancing wrapper and filler.',
  'Généreux : fumée ample et fraîche, plus de tripe dans le mélange.': 'Generous: full, cool smoke, more filler in the blend.',
  'Très épais : fumée volumineuse et douce, combustion longue et tempérée.': 'Very thick: voluminous, mild smoke, a long and even burn.',

  /* ---------------- Guides ---------------- */
  'Cigare 101': 'Cigars 101',
  'Anatomie, coupe, allumage et conservation': 'Anatomy, cutting, lighting and storage',
  'Un cigare premium est un produit agricole entièrement roulé à la main. Comprendre ses composants et quelques gestes simples suffit à transformer chaque dégustation.':
    'A premium cigar is an agricultural product rolled entirely by hand. Understanding its components and a few simple habits is enough to transform every smoke.',
  'Anatomie d’un cigare': 'Anatomy of a cigar',
  'Trois types de feuilles composent un cigare, chacune avec un rôle précis.': 'Three kinds of leaves make up a cigar, each with a specific role.',
  'La tête : l’extrémité fermée que l’on coupe et que l’on porte aux lèvres. Elle est scellée par une petite calotte.':
    'The head: the closed end that you cut and bring to your lips. It is sealed by a small cap.',
  'Le pied : l’extrémité ouverte que l’on allume, où l’on voit la tripe.': 'The foot: the open end that you light, where the filler shows.',
  'La cape : la feuille extérieure, la plus belle. Elle apporte une grande part des arômes et l’aspect visuel.':
    'The wrapper: the outer leaf, the finest one. It brings a large share of the aromas and the looks.',
  'La sous-cape : la feuille qui maintient la tripe ensemble, plus robuste, invisible une fois roulée.':
    'The binder: the leaf that holds the filler together, sturdier, invisible once rolled.',
  'La tripe : le cœur du cigare, un assemblage de feuilles (ligero, seco, volado) qui définit la force et la combustion.':
    'The filler: the heart of the cigar, a blend of leaves (ligero, seco, volado) that sets the strength and the burn.',
  'Bien couper': 'Cutting properly',
  'L’objectif : ouvrir la tête sans défaire la cape.': 'The goal: open the head without unravelling the wrapper.',
  'Coupez juste au-dessus de la ligne où la calotte rejoint la cape (environ 2 mm).': 'Cut just above the line where the cap meets the wrapper (about 2 mm).',
  'Guillotine : coupe nette et franche, la plus polyvalente.': 'Guillotine: a clean, straight cut, the most versatile.',
  'Emporte-pièce (punch) : un petit trou rond, idéal pour les gros modules.': 'Punch: a small round hole, ideal for large ring gauges.',
  'Coupe en V : concentre la fumée, très appréciée sur les torpedos.': 'V-cut: concentrates the smoke, popular on torpedos.',
  'Un geste vif et décidé évite d’écraser la tête.': 'A quick, decisive motion avoids crushing the head.',
  'Allumer sans brûler': 'Lighting without scorching',
  'Utilisez une flamme sans odeur : briquet jet, allumettes en cèdre ou au butane.': 'Use an odorless flame: a torch lighter, cedar matches or butane.',
  'Chauffez d’abord le pied à distance, sans le toucher, en le faisant tourner : on « toaste » le cigare.':
    'First warm the foot from a distance, without touching it, while rotating: you “toast” the cigar.',
  'Une fois le pied bien rougeoyant, portez le cigare à la bouche et aspirez doucement en tournant.':
    'Once the foot is glowing evenly, bring the cigar to your mouth and draw gently while turning it.',
  'Soufflez légèrement sur le pied pour vérifier que la braise est uniforme.': 'Blow lightly on the foot to check that the ember is even.',
  'Déguster à bon rythme': 'Smoking at the right pace',
  'Une bouffée toutes les 30 à 60 secondes suffit. Fumer trop vite fait chauffer le cigare et rend la fumée âcre. On ne recrache pas la fumée dans les poumons : elle se goûte en bouche, et l’on peut en expirer un peu par le nez pour amplifier les arômes.':
    'One puff every 30 to 60 seconds is enough. Smoking too fast overheats the cigar and makes the smoke harsh. You don’t inhale the smoke into your lungs: you taste it in your mouth, and you can exhale a little through your nose to amplify the aromas.',
  'Premier tiers : arômes qui s’installent, souvent plus doux.': 'First third: the aromas settle in, often milder.',
  'Deuxième tiers : le cœur du mélange, plus de complexité.': 'Second third: the heart of the blend, more complexity.',
  'Dernier tiers : intensité et force qui montent.': 'Final third: intensity and strength build.',
  'Laissez la cendre tomber naturellement ; une cendre longue est signe d’une bonne construction.': 'Let the ash fall naturally; a long ash is a sign of good construction.',
  'Ne l’écrasez pas à la fin : posez-le, il s’éteindra seul et sans odeur.': 'Don’t stub it out at the end: set it down and it will go out on its own, without odor.',
  'Conserver ses cigares': 'Storing your cigars',
  'Humidité relative idéale': 'Ideal relative humidity',
  'Un cigare est vivant : trop sec, il brûle vite et devient amer ; trop humide, il tire mal et risque de moisir. Un humidor stable est la clé.':
    'A cigar is alive: too dry, it burns fast and turns bitter; too humid, it draws poorly and may mold. A stable humidor is the key.',
  'Humidité relative : 65 à 70 % (62–65 % pour une combustion plus vive).': 'Relative humidity: 65 to 70 % (62–65 % for a livelier burn).',
  'Température : 16 à 21 °C, à l’abri du soleil et des sources de chaleur.': 'Temperature: 16 to 21 °C (61–70 °F), away from sunlight and heat sources.',
  'Au-delà de 24 °C, le risque de vers du tabac (lasioderma) augmente fortement.': 'Above 24 °C (75 °F), the risk of tobacco beetles (lasioderma) rises sharply.',
  'Utilisez de l’eau distillée ou des sachets à double effet (Boveda) pour réguler.': 'Use distilled water or two-way humidity packs (Boveda) to regulate.',
  'Laissez reposer les cigares fraîchement achetés au moins 2 à 4 semaines avant de les fumer.': 'Let freshly bought cigars rest at least 2 to 4 weeks before smoking them.',
  'Selon le format': 'Depending on the format',
  'La durée dépend surtout de la longueur et du diamètre. Comptez environ 30 minutes pour un petit corona, 45 à 60 minutes pour un robusto et jusqu’à 1 h 30 ou plus pour un churchill. Consultez le guide des formats pour choisir selon le temps dont vous disposez.':
    'The time depends mostly on length and diameter. Allow about 30 minutes for a petit corona, 45 to 60 minutes for a robusto and up to 1 h 30 or more for a churchill. See the formats guide to choose according to the time you have.',
  'Les formats': 'Formats',
  'Vitolas, dimensions et durée de fumage': 'Vitolas, dimensions and smoking time',
  'Le format (ou vitola) décrit la longueur et le diamètre d’un cigare. Il influence la durée, la température de la fumée et l’équilibre entre la cape et la tripe.':
    'The format (or vitola) describes a cigar’s length and diameter. It affects the smoking time, the temperature of the smoke and the balance between wrapper and filler.',
  'Comment lire une taille': 'How to read a size',
  'On note la longueur (en pouces ou en millimètres) suivie du ring gauge. « 127 mm × 50 » désigne un robusto : 12,7 cm de long pour un diamètre d’environ 20 mm.':
    'The length (in inches or millimeters) is written first, followed by the ring gauge. “127 mm × 50” is a robusto: 12.7 cm (5 in) long with a diameter of about 20 mm.',
  'Choisir selon le moment': 'Choosing for the moment',
  'Moins de 45 minutes : petit corona, perfecto, corona.': 'Under 45 minutes: petit corona, perfecto, corona.',
  'Une soirée tranquille : robusto, belicoso, toro.': 'A quiet evening: robusto, belicoso, toro.',
  'Une longue discussion : churchill, gordo, lancero.': 'A long conversation: churchill, gordo, lancero.',
  'Couleurs de cape': 'Wrapper colors',
  'Du Double Claro à l’Oscuro': 'From Double Claro to Oscuro',
  'La couleur de la cape dépend de la variété, de l’exposition au soleil et de la durée de fermentation. Plus elle est sombre, plus elle contient de sucres naturels — mais une cape foncée n’est pas forcément plus forte : la force vient surtout de la tripe.':
    'A wrapper’s color depends on the variety, sun exposure and fermentation time. The darker it is, the more natural sugars it contains — but a dark wrapper is not necessarily stronger: strength comes mostly from the filler.',
  'À retenir': 'Key takeaways',
  'Les capes claires apportent finesse, crème et notes végétales.': 'Light wrappers bring finesse, cream and vegetal notes.',
  'Les capes foncées apportent douceur sucrée, cacao et café.': 'Dark wrappers bring sweetness, cocoa and coffee.',
  'Une cape huileuse et uniforme est signe d’une bonne fermentation.': 'An oily, even wrapper is a sign of good fermentation.',
  'Ring gauge': 'Ring gauge',
  'Comprendre le diamètre d’un cigare': 'Understanding a cigar’s diameter',
  'Le ring gauge (ou cepo) mesure le diamètre d’un cigare en soixante-quatrièmes de pouce. Un cigare de 64 de ring mesure donc exactement 1 pouce, soit 25,4 mm.':
    'The ring gauge (or cepo) measures a cigar’s diameter in sixty-fourths of an inch. A 64-ring cigar is therefore exactly 1 inch, or 25.4 mm.',
  'Le calcul': 'The math',
  'Une unité de ring gauge': 'One ring gauge unit',
  'Diamètre en mm = ring gauge ÷ 64 × 25,4. Un ring 50 donne environ 19,8 mm, un ring 42 environ 16,7 mm.':
    'Diameter in mm = ring gauge ÷ 64 × 25.4. A 50 ring is about 19.8 mm, a 42 ring about 16.7 mm.',
  'Ce que ça change': 'What it changes',
  'Fin : plus de cape proportionnellement, goût plus concentré et plus chaud.': 'Slim: proportionally more wrapper, a more concentrated and warmer taste.',
  'Épais : plus de tripe, fumée plus fraîche, plus volumineuse et souvent plus douce.': 'Thick: more filler, cooler, fuller and often milder smoke.',
  'Les gros modules (56–60) tiennent plus longtemps mais demandent une coupe plus large.': 'Large ring gauges (56–60) last longer but call for a wider cut.',
};
