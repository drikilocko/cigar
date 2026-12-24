/**
 * Derived, deterministic facts for the cigar detail page and the "Outils" hub:
 * brand history, construction specs, community rating histogram, most-cited adjectives,
 * weekly / most-scanned rankings. Pure functions, no store.
 */
import { CATALOG } from '@/data/catalog';
import type { CatalogCigar, Flavor, Strength } from '@/types';

/* ---------------- Brand history ---------------- */

export const BRAND_HISTORY: Record<string, string> = {
  Padrón:
    'Fondée en 1964 à Miami par José Orlando Padrón, exilé cubain, la maison roule ses cigares à Estelí (Nicaragua). Les séries Anniversary, au format « box-pressed », ont fait sa réputation.',
  'Arturo Fuente':
    'Née en 1912 à Ybor City (Tampa) grâce à Arturo Fuente, la famille produit aujourd’hui à Santiago, en République dominicaine. Carlito Fuente y a créé l’OpusX, l’un des cigares les plus recherchés au monde.',
  'Aganorsa Leaf':
    'Groupe de planteurs nicaraguayens issu de Casa Fernández, fondé par Eduardo Fernández. Il cultive ses propres tabacs dans les vallées de Jalapa et d’Estelí et signe notamment la gamme JFR.',
  CAO:
    'Fondée en 1968 dans le Tennessee par Cano A. Ozgener, d’abord pour des pipes en écume, la marque est passée au cigare dans les années 1990. Elle appartient à General Cigar depuis 2007.',
  'Don Emmanuel':
    'Jeune maison de cigares dominicains dont la ligne Anunnaki, aux noms empruntés à la mythologie sumérienne, assemble des tabacs de plusieurs régions de la République dominicaine.',
  'El Septimo':
    'Maison de luxe reprise en 2016 par Zaya Younan, qui produit au Costa Rica des cigares en séries limitées aux bagues très travaillées.',
  Gurkha:
    'Marque née en 1887 selon sa propre histoire, relancée en 1989 par Kaizad Hansotia. Connue pour ses éditions de luxe, elle fait rouler en République dominicaine et au Nicaragua.',
  Horacio:
    'Marque suisse créée par trois chefs cuisiniers passionnés de tabac, dont les cigares sont roulés à Estelí, au Nicaragua.',
  'Peter James':
    'Peter James Cigar Co. est une coentreprise avec Luciano Cigars ; Emergence, lancé en 2024, est son premier cigare, produit en très petites quantités.',
  Villiger:
    'Maison familiale suisse fondée en 1888 par Jean Villiger. Connue pour ses cigarillos, elle propose aussi des cigares roulés main, dont des éditions limitées annuelles.',
  Ashton:
    'Créée en 1985 par Robert Levin, propriétaire d’une boutique historique de Philadelphie. Les Ashton sont fabriqués par la famille Fuente en République dominicaine.',
  Cohiba:
    'Lancée en 1966 à La Havane, Cohiba fut d’abord réservée à Fidel Castro et aux cadeaux diplomatiques avant d’être commercialisée en 1982. Son nom vient du mot taïno désignant le tabac.',
  Davidoff:
    'Zino Davidoff ouvre sa boutique de Genève au début du XXᵉ siècle. Produits à Cuba jusqu’en 1990, les Davidoff sont depuis élaborés en République dominicaine, réputés pour leur finesse.',
  'Drew Estate':
    'Fondée en 1996 à New York par Jonathan Drew et Marvin Samel, Drew Estate s’est installée à Estelí. Connue pour ses cigares aromatisés (Acid) comme pour la très prisée Liga Privada.',
  'AJ Fernandez':
    'Abdel J. Fernández, petit-fils d’un torcedor cubain, a bâti son usine à Estelí (Nicaragua). Il signe ses propres marques et roule pour de nombreuses maisons.',
  'Hoyo de Monterrey':
    'Marque cubaine fondée en 1865 par José Gener, du nom d’une plantation de la Vuelta Abajo. Ses cigares sont réputés pour leur élégance et leur douceur.',
  'La Aroma de Cuba':
    'Ancien nom de marque cubaine relancé au début des années 2000 par Ashton. Les cigares sont fabriqués au Nicaragua par la famille Garcia (My Father).',
  Montecristo:
    'Créée en 1935 à La Havane, la marque tire son nom du Comte de Monte-Cristo, roman lu à voix haute aux rouleurs. Le No. 2, torpedo emblématique, est une référence mondiale.',
  'My Father':
    'Fondée en 2008 par José « Pepín » García et son fils Jaime à Estelí. Maîtres rouleurs d’origine cubaine, ils cultivent leur propre tabac au Nicaragua.',
  Oliva:
    'Famille de planteurs depuis 1886 à Cuba, les Oliva produisent aujourd’hui à Estelí (Nicaragua). La Serie V a popularisé le Ligero de Jalapa.',
  Partagás:
    'Fondée en 1845 par Jaime Partagás à La Havane, dans une fabrique toujours célèbre. Ses cigares sont réputés pour leur caractère terreux et corsé.',
  Perdomo:
    'Fondée en 1992 à Miami par Nick Perdomo Jr., petit-fils d’un torcedor cubain. La famille cultive et vieillit ses tabacs au Nicaragua.',
  Plasencia:
    'Planteurs depuis 1865, les Plasencia sont parmi les plus grands producteurs de tabac d’Amérique centrale (Nicaragua, Honduras) avant de lancer leurs propres cigares.',
  'Rocky Patel':
    'Ancien avocat à Los Angeles, Rakesh « Rocky » Patel lance sa marque en 1995. Ses cigares, produits au Honduras et au Nicaragua, ont démocratisé le cigare premium.',
  'Romeo y Julieta':
    'Marque cubaine fondée en 1875, rendue célèbre par Winston Churchill, qui a donné son nom à son format préféré.',
};

export const brandHistory = (brand: string) => BRAND_HISTORY[brand];

/* ---------------- Specs ---------------- */

const BOX_PRESSED = new Set(['oliva-serie-v-melanio-toro', 'oliva-serie-v-melanio-double-toro']);

export function specs(c: CatalogCigar) {
  return {
    rolling: 'Fait main',
    section: BOX_PRESSED.has(c.id) ? 'Box-pressed' : 'Ronde',
    shape: c.vitola === 'Torpedo' || c.vitola === 'Belicoso' || c.vitola === 'Perfecto' ? 'Figurado' : 'Parejo',
  };
}

/* ---------------- Rating histogram ---------------- */

/**
 * Plausible 5→1 star distribution whose mean equals `rating`: a discretised bell curve
 * centred on mu, with mu solved by bisection. Deterministic.
 */
export function ratingHistogram(rating: number, count: number): { stars: number; count: number; share: number }[] {
  const s = 0.85;
  const dist = (mu: number) => {
    const w = [1, 2, 3, 4, 5].map((k) => Math.exp(-((k - mu) ** 2) / (2 * s * s)));
    const t = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / t);
  };
  const mean = (p: number[]) => p.reduce((a, x, i) => a + x * (i + 1), 0);
  let lo = 0;
  let hi = 8;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (mean(dist(mid)) < rating) lo = mid;
    else hi = mid;
  }
  const p = dist((lo + hi) / 2);
  return [5, 4, 3, 2, 1].map((stars) => ({ stars, share: p[stars - 1], count: Math.round(p[stars - 1] * count) }));
}

/* ---------------- Adjectives ---------------- */

const FLAVOR_ADJ: Record<Flavor, string> = {
  Cèdre: 'Cèdre',
  Cuir: 'Cuiré',
  Café: 'Torréfié',
  Cacao: 'Chocolaté',
  Poivre: 'Poivré',
  Épices: 'Épicé',
  Terre: 'Terreux',
  Noisette: 'Noisetté',
  Crème: 'Crémeux',
  Miel: 'Mielleux',
  Agrumes: 'Acidulé',
  'Fruits secs': 'Fruité',
  Vanille: 'Vanillé',
  Caramel: 'Caramélisé',
  Boisé: 'Boisé',
  Floral: 'Floral',
};

const STRENGTH_ADJ: Record<Strength, string[]> = {
  Légère: ['Doux', 'Léger'],
  'Légère-Moyenne': ['Doux', 'Rond'],
  Moyenne: ['Équilibré'],
  'Moyenne-Corsée': ['Riche', 'Corsé'],
  Corsée: ['Puissant', 'Intense'],
};

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Most-cited adjectives with a pseudo mention count (flavors first, then strength words). */
export function adjectives(c: CatalogCigar): { word: string; count: number }[] {
  const words = [
    ...c.flavors.map((f) => FLAVOR_ADJ[f]),
    ...STRENGTH_ADJ[c.strength],
    ...(c.rating >= 4.5 ? ['Complexe'] : []),
    'Régulier',
  ];
  const base = Math.max(8, Math.round(c.ratingCount / 12));
  return Array.from(new Set(words))
    .map((word, i) => ({ word, count: Math.round(base / (1 + i * 0.35)) + (hash(c.id + word) % 9) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

/* ---------------- Rankings ---------------- */

export const STRENGTH_GROUPS: { key: 'all' | 'light' | 'medium' | 'full'; label: string; strengths: Strength[] }[] = [
  { key: 'all', label: 'Toutes', strengths: [] },
  { key: 'light', label: 'Légère', strengths: ['Légère', 'Légère-Moyenne'] },
  { key: 'medium', label: 'Moyenne', strengths: ['Moyenne'] },
  { key: 'full', label: 'Corsée', strengths: ['Moyenne-Corsée', 'Corsée'] },
];

const weekNumber = (d = new Date()) => Math.floor(d.getTime() / (7 * 24 * 3600 * 1000));

/** Ranking for "Les mieux notés". `week` reshuffles slightly from week to week (deterministic). */
export function topRated(period: 'all' | 'week', strengths: Strength[] = []): { c: CatalogCigar; score: number }[] {
  const w = weekNumber();
  return CATALOG.filter((c) => !strengths.length || strengths.includes(c.strength))
    .map((c) => ({
      c,
      score: period === 'all' ? c.rating : Math.min(5, Math.max(3, c.rating + ((hash(`${c.id}:${w}`) % 41) - 20) / 100)),
    }))
    .sort((a, b) => b.score - a.score || b.c.ratingCount - a.c.ratingCount);
}

/** "Les plus scannés": deterministic scan counts derived from popularity. */
export const TOP_SCANNED: { c: CatalogCigar; scans: number }[] = CATALOG.map((c) => ({
  c,
  scans: Math.round(c.ratingCount * 0.42) + (hash(c.id) % 400),
})).sort((a, b) => b.scans - a.scans);
