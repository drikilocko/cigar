import type { IconName } from '@/components/ui';
import type { Vitola, WrapperShade } from '@/types';

/**
 * Educational content (original French text). Static for the MVP; could move
 * to a Supabase `guides` table later without changing the screen contract.
 */

export type GuideSlug = 'cigare-101' | 'formats' | 'couleurs-de-cape' | 'ring-gauge';

export interface GuideSection {
  heading: string;
  icon: IconName;
  body?: string;
  bullets?: string[];
  /** Optional highlighted key figure, e.g. "65–70 % HR". */
  keyFact?: { value: string; label: string };
}

export interface Guide {
  slug: GuideSlug;
  title: string;
  subtitle: string;
  icon: IconName;
  readMin: number;
  intro: string;
  sections: GuideSection[];
}

/* ---------------- Formats (vitolas) ---------------- */

export interface VitolaInfo {
  name: Vitola;
  lengthMm: number;
  ring: number;
  minutes: number;
  note: string;
}

/** Typical dimensions & smoking time. Also used by the recommender to estimate duration. */
export const VITOLA_GUIDE: VitolaInfo[] = [
  { name: 'Petit Corona', lengthMm: 114, ring: 42, minutes: 30, note: 'Court et intense, parfait pour une pause.' },
  { name: 'Perfecto', lengthMm: 127, ring: 48, minutes: 40, note: 'Effilé aux deux bouts, arômes qui évoluent vite.' },
  { name: 'Panatela', lengthMm: 152, ring: 34, minutes: 45, note: 'Fin et élégant, la cape domine le goût.' },
  { name: 'Corona', lengthMm: 140, ring: 42, minutes: 45, note: 'Le format classique, équilibre cape / tripe.' },
  { name: 'Robusto', lengthMm: 127, ring: 50, minutes: 50, note: 'Court mais généreux : le format le plus populaire.' },
  { name: 'Belicoso', lengthMm: 140, ring: 52, minutes: 55, note: 'Tête conique courte qui concentre la fumée.' },
  { name: 'Lonsdale', lengthMm: 165, ring: 42, minutes: 60, note: 'Une corona allongée, raffinée et aérienne.' },
  { name: 'Toro', lengthMm: 152, ring: 52, minutes: 65, note: 'Un robusto prolongé, combustion fraîche.' },
  { name: 'Lancero', lengthMm: 191, ring: 38, minutes: 70, note: 'Très fin et long, exigeant mais saisissant.' },
  { name: 'Torpedo', lengthMm: 156, ring: 52, minutes: 70, note: 'Tête pointue, la fumée se concentre en bouche.' },
  { name: 'Gordo', lengthMm: 152, ring: 60, minutes: 80, note: 'Gros module, fumée ample et plus douce.' },
  { name: 'Churchill', lengthMm: 178, ring: 48, minutes: 90, note: 'Le grand classique des longues soirées.' },
];

export const vitolaInfo = (v: Vitola) => VITOLA_GUIDE.find((x) => x.name === v);

/* ---------------- Wrapper shades ---------------- */

export interface ShadeInfo {
  shade: WrapperShade;
  taste: string;
  example: string;
}

export const SHADE_GUIDE: ShadeInfo[] = [
  { shade: 'Double Claro', taste: 'Teinte verdâtre (Candela), séchage rapide. Herbacé, très doux, presque végétal.', example: 'Rare aujourd’hui, prisé des amateurs de curiosités.' },
  { shade: 'Claro', taste: 'Blond pâle, souvent cultivé sous ombrière (Connecticut Shade). Crème, noisette fraîche, notes florales.', example: 'Idéal le matin ou pour débuter.' },
  { shade: 'Natural', taste: 'Brun clair doré. Bois clair, pain grillé, légère douceur.', example: 'Polyvalent, s’accorde avec presque tout.' },
  { shade: 'Colorado Claro', taste: 'Brun moyen aux reflets orangés. Épices douces, cèdre, noisette grillée.', example: 'Très répandu sur les ligues équilibrées.' },
  { shade: 'Colorado', taste: 'Brun-rouge, huileux. Arômes riches : cèdre, épices, cuir naissant.', example: 'Les capes Cameroun et Habano s’y retrouvent souvent.' },
  { shade: 'Colorado Maduro', taste: 'Brun foncé. Cacao, café, fruits secs, belle rondeur.', example: 'Le meilleur des deux mondes : richesse et finesse.' },
  { shade: 'Maduro', taste: 'Très foncé, fermentation prolongée. Sucrosité naturelle, chocolat noir, café, mélasse.', example: 'Plus sucré qu’il n’y paraît, pas forcément plus fort.' },
  { shade: 'Oscuro', taste: 'Presque noir, laissé longtemps sur la plante. Terre, poivre noir, cacao amer, intensité.', example: 'Pour les palais habitués aux saveurs profondes.' },
];

/* ---------------- Ring gauge ---------------- */

export const RING_STEPS = [34, 38, 42, 46, 50, 52, 54, 56, 60] as const;

/** Ring gauge = diameter in 1/64 inch. */
export const ringToMm = (ring: number) => (ring / 64) * 25.4;

export function ringFeel(ring: number): string {
  if (ring <= 38) return 'Très fin : la cape domine, fumée chaude et concentrée. Demande un tirage lent.';
  if (ring <= 44) return 'Fin à moyen : grande élégance, arômes nets et précis.';
  if (ring <= 50) return 'Moyen : le juste milieu, équilibre entre cape et tripe.';
  if (ring <= 54) return 'Généreux : fumée ample et fraîche, plus de tripe dans le mélange.';
  return 'Très épais : fumée volumineuse et douce, combustion longue et tempérée.';
}

/* ---------------- Guides ---------------- */

export const GUIDES: Guide[] = [
  {
    slug: 'cigare-101',
    title: 'Cigare 101',
    subtitle: 'Anatomie, coupe, allumage et conservation',
    icon: 'school',
    readMin: 5,
    intro:
      'Un cigare premium est un produit agricole entièrement roulé à la main. Comprendre ses composants et quelques gestes simples suffit à transformer chaque dégustation.',
    sections: [
      {
        heading: 'Anatomie d’un cigare',
        icon: 'layers',
        body: 'Trois types de feuilles composent un cigare, chacune avec un rôle précis.',
        bullets: [
          'La tête : l’extrémité fermée que l’on coupe et que l’on porte aux lèvres. Elle est scellée par une petite calotte.',
          'Le pied : l’extrémité ouverte que l’on allume, où l’on voit la tripe.',
          'La cape : la feuille extérieure, la plus belle. Elle apporte une grande part des arômes et l’aspect visuel.',
          'La sous-cape : la feuille qui maintient la tripe ensemble, plus robuste, invisible une fois roulée.',
          'La tripe : le cœur du cigare, un assemblage de feuilles (ligero, seco, volado) qui définit la force et la combustion.',
        ],
      },
      {
        heading: 'Bien couper',
        icon: 'cut',
        body: 'L’objectif : ouvrir la tête sans défaire la cape.',
        bullets: [
          'Coupez juste au-dessus de la ligne où la calotte rejoint la cape (environ 2 mm).',
          'Guillotine : coupe nette et franche, la plus polyvalente.',
          'Emporte-pièce (punch) : un petit trou rond, idéal pour les gros modules.',
          'Coupe en V : concentre la fumée, très appréciée sur les torpedos.',
          'Un geste vif et décidé évite d’écraser la tête.',
        ],
      },
      {
        heading: 'Allumer sans brûler',
        icon: 'flame',
        bullets: [
          'Utilisez une flamme sans odeur : briquet jet, allumettes en cèdre ou au butane.',
          'Chauffez d’abord le pied à distance, sans le toucher, en le faisant tourner : on « toaste » le cigare.',
          'Une fois le pied bien rougeoyant, portez le cigare à la bouche et aspirez doucement en tournant.',
          'Soufflez légèrement sur le pied pour vérifier que la braise est uniforme.',
        ],
      },
      {
        heading: 'Déguster à bon rythme',
        icon: 'time',
        body: 'Une bouffée toutes les 30 à 60 secondes suffit. Fumer trop vite fait chauffer le cigare et rend la fumée âcre. On ne recrache pas la fumée dans les poumons : elle se goûte en bouche, et l’on peut en expirer un peu par le nez pour amplifier les arômes.',
        bullets: [
          'Premier tiers : arômes qui s’installent, souvent plus doux.',
          'Deuxième tiers : le cœur du mélange, plus de complexité.',
          'Dernier tiers : intensité et force qui montent.',
          'Laissez la cendre tomber naturellement ; une cendre longue est signe d’une bonne construction.',
          'Ne l’écrasez pas à la fin : posez-le, il s’éteindra seul et sans odeur.',
        ],
      },
      {
        heading: 'Conserver ses cigares',
        icon: 'water',
        keyFact: { value: '65–70 %', label: 'Humidité relative idéale' },
        body: 'Un cigare est vivant : trop sec, il brûle vite et devient amer ; trop humide, il tire mal et risque de moisir. Un humidor stable est la clé.',
        bullets: [
          'Humidité relative : 65 à 70 % (62–65 % pour une combustion plus vive).',
          'Température : 16 à 21 °C, à l’abri du soleil et des sources de chaleur.',
          'Au-delà de 24 °C, le risque de vers du tabac (lasioderma) augmente fortement.',
          'Utilisez de l’eau distillée ou des sachets à double effet (Boveda) pour réguler.',
          'Laissez reposer les cigares fraîchement achetés au moins 2 à 4 semaines avant de les fumer.',
        ],
      },
      {
        heading: 'Combien de temps ?',
        icon: 'hourglass',
        keyFact: { value: '30–120 min', label: 'Selon le format' },
        body: 'La durée dépend surtout de la longueur et du diamètre. Comptez environ 30 minutes pour un petit corona, 45 à 60 minutes pour un robusto et jusqu’à 1 h 30 ou plus pour un churchill. Consultez le guide des formats pour choisir selon le temps dont vous disposez.',
      },
    ],
  },
  {
    slug: 'formats',
    title: 'Les formats',
    subtitle: 'Vitolas, dimensions et durée de fumage',
    icon: 'resize',
    readMin: 3,
    intro:
      'Le format (ou vitola) décrit la longueur et le diamètre d’un cigare. Il influence la durée, la température de la fumée et l’équilibre entre la cape et la tripe.',
    sections: [
      {
        heading: 'Comment lire une taille',
        icon: 'information-circle',
        body: 'On note la longueur (en pouces ou en millimètres) suivie du ring gauge. « 127 mm × 50 » désigne un robusto : 12,7 cm de long pour un diamètre d’environ 20 mm.',
      },
      {
        heading: 'Choisir selon le moment',
        icon: 'compass',
        bullets: [
          'Moins de 45 minutes : petit corona, perfecto, corona.',
          'Une soirée tranquille : robusto, belicoso, toro.',
          'Une longue discussion : churchill, gordo, lancero.',
        ],
      },
    ],
  },
  {
    slug: 'couleurs-de-cape',
    title: 'Couleurs de cape',
    subtitle: 'Du Double Claro à l’Oscuro',
    icon: 'color-palette',
    readMin: 3,
    intro:
      'La couleur de la cape dépend de la variété, de l’exposition au soleil et de la durée de fermentation. Plus elle est sombre, plus elle contient de sucres naturels — mais une cape foncée n’est pas forcément plus forte : la force vient surtout de la tripe.',
    sections: [
      {
        heading: 'À retenir',
        icon: 'bulb',
        bullets: [
          'Les capes claires apportent finesse, crème et notes végétales.',
          'Les capes foncées apportent douceur sucrée, cacao et café.',
          'Une cape huileuse et uniforme est signe d’une bonne fermentation.',
        ],
      },
    ],
  },
  {
    slug: 'ring-gauge',
    title: 'Ring gauge',
    subtitle: 'Comprendre le diamètre d’un cigare',
    icon: 'ellipse-outline',
    readMin: 2,
    intro:
      'Le ring gauge (ou cepo) mesure le diamètre d’un cigare en soixante-quatrièmes de pouce. Un cigare de 64 de ring mesure donc exactement 1 pouce, soit 25,4 mm.',
    sections: [
      {
        heading: 'Le calcul',
        icon: 'calculator',
        keyFact: { value: '1/64"', label: 'Une unité de ring gauge' },
        body: 'Diamètre en mm = ring gauge ÷ 64 × 25,4. Un ring 50 donne environ 19,8 mm, un ring 42 environ 16,7 mm.',
      },
      {
        heading: 'Ce que ça change',
        icon: 'flask',
        bullets: [
          'Fin : plus de cape proportionnellement, goût plus concentré et plus chaud.',
          'Épais : plus de tripe, fumée plus fraîche, plus volumineuse et souvent plus douce.',
          'Les gros modules (56–60) tiennent plus longtemps mais demandent une coupe plus large.',
        ],
      },
    ],
  },
];

export const guideBySlug = (slug?: string) => GUIDES.find((g) => g.slug === slug);
