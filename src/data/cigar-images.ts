/**
 * Real photos of catalog cigars — ONLY openly licensed images (Wikimedia Commons /
 * Flickr CC0 / CC BY / CC BY-SA / public domain), stored in assets/cigars/. Each entry keeps
 * its licence + author for attribution (shown on the cigar page).
 * `kind: 'exact'` = the photo shows this exact reference; `'brand'` = same brand / line,
 * not necessarily the same vitola.
 * `gallery` = up to 2 secondary photos (same rules, same credit fields).
 * Photos are cigar-only (no hands). Cigars without a licensed photo use a lifestyle fallback.
 */
import { CIGAR_IMAGE_LINKS } from './cigar-image-links';

export type CigarImageCredit = {
  kind: 'exact' | 'brand';
  license: string;
  author: string;
  sourceUrl: string;
};

/** Local asset (require) or a link to a real photo (Wikimedia Commons). */
export type CigarImageSource = number | { uri: string };

export type CigarGalleryImage = CigarImageCredit & { src: CigarImageSource };

export type CigarImage = CigarImageCredit & {
  src: CigarImageSource;
  /** Secondary photos (max 2), shown after the main one. */
  gallery?: CigarGalleryImage[];
};

const DAVIDOFF_WP = 'Black plague (Wikipedia)';

export const CIGAR_IMAGES: Record<string, CigarImage> = {
  'oliva-serie-v-lancero': {
    src: require('../../assets/cigars/oliva-serie-v-lancero.jpg'), kind: 'exact', license: 'CC BY 2.0', author: 'Stefan Johansson (Flickr: stefan-json)', sourceUrl: 'https://www.flickr.com/photos/stefan-json/11889877083/',
    gallery: [
      { src: require('../../assets/cigars/oliva-serie-v-double-toro.jpg'), kind: 'brand', license: 'CC BY-SA 2.0', author: 'Juu (Flickr: ritzlej)', sourceUrl: 'https://www.flickr.com/photos/ritzlej/6701204313/' },
    ],
  },
  'oliva-serie-v-double-toro': {
    src: require('../../assets/cigars/oliva-serie-v-double-toro.jpg'), kind: 'brand', license: 'CC BY-SA 2.0', author: 'Juu (Flickr: ritzlej)', sourceUrl: 'https://www.flickr.com/photos/ritzlej/6701204313/',
  },
  'oliva-serie-v-melanio-toro': {
    src: require('../../assets/cigars/oliva-serie-v-melanio-toro.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/23620931608/',
    gallery: [
      { src: require('../../assets/cigars/oliva-serie-v-melanio-toro-2.jpg'), kind: 'brand', license: 'CC BY-SA 2.0', author: 'lordwixx (Flickr)', sourceUrl: 'https://www.flickr.com/photos/37622026@N06/21930709901/' },
    ],
  },
  'oliva-serie-v-melanio-double-toro': {
    src: require('../../assets/cigars/oliva-serie-v-melanio-double-toro.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/37425407346/',
    gallery: [
      { src: require('../../assets/cigars/oliva-serie-v-melanio-double-toro-2.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/23620936288/' },
    ],
  },
  'davidoff-signature-2000': {
    src: require('../../assets/cigars/davidoff-signature-2000.jpg'), kind: 'brand', license: 'CC BY-SA 3.0', author: 'Geographer', sourceUrl: 'https://commons.wikimedia.org/wiki/File:A_Dominican-made_Davidoff_Ambassadrice_cigar.jpg',
    gallery: [
      { src: require('../../assets/cigars/davidoff-signature-2000-2.jpg'), kind: 'brand', license: 'CC BY-SA 3.0', author: DAVIDOFF_WP, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Davidoff2000.jpg' },
      { src: require('../../assets/cigars/davidoff-signature-2000-3.jpg'), kind: 'brand', license: 'CC BY-SA 3.0', author: DAVIDOFF_WP, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Davidoff1000.jpg' },
    ],
  },
  'davidoff-signature-no-2': {
    src: require('../../assets/cigars/davidoff-signature-no-2.jpg'), kind: 'brand', license: 'CC BY-SA 3.0', author: DAVIDOFF_WP, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Davidoff1.jpg',
    gallery: [
      { src: require('../../assets/cigars/davidoff-signature-no-2-2.jpg'), kind: 'brand', license: 'CC BY-SA 3.0', author: DAVIDOFF_WP, sourceUrl: 'https://commons.wikimedia.org/wiki/File:DavidoffTubos.jpg' },
    ],
  },
  'davidoff-winston-churchill-late-hour': {
    src: require('../../assets/cigars/davidoff-winston-churchill-late-hour.jpg'), kind: 'brand', license: 'CC BY-SA 4.0', author: 'Wortulo', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Davidoff_Cigar_Gran_Cru_No.2.jpg',
    gallery: [
      { src: require('../../assets/cigars/davidoff-winston-churchill-late-hour-2.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'Accidental Nomad (Flickr: paintballphotos)', sourceUrl: 'https://www.flickr.com/photos/paintballphotos/49733567367/' },
    ],
  },
  'davidoff-winston-churchill-churchill': {
    src: require('../../assets/cigars/davidoff-winston-churchill-churchill.jpg'), kind: 'brand', license: 'CC BY-SA 3.0', author: DAVIDOFF_WP, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Davidoff80Ani.jpg',
    gallery: [
      { src: require('../../assets/cigars/davidoff-winston-churchill-churchill-2.jpg'), kind: 'brand', license: 'CC BY-SA 3.0', author: DAVIDOFF_WP, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Davidoff3000.jpg' },
    ],
  },
  'padron-1926-no-90-tubo-maduro': {
    src: require('../../assets/cigars/padron-1926-no-90-tubo-maduro.jpg'), kind: 'brand', license: 'Public domain', author: 'Magnetic Rag', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Padroncigars.jpg',
    gallery: [
      { src: require('../../assets/cigars/padron-1926-no-90-tubo-maduro-2.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'Stephan Ridgway (Flickr: sridgway)', sourceUrl: 'https://www.flickr.com/photos/sridgway/8170740013/' },
    ],
  },
  'my-father-la-gran-oferta-robusto': {
    src: require('../../assets/cigars/my-father-la-gran-oferta-robusto.jpg'), kind: 'brand', license: 'CC BY-SA 4.0', author: 'Frank Schulenburg', sourceUrl: 'https://commons.wikimedia.org/wiki/File:My_Father_Cigars_(2025)-104A4031.jpg',
  },
  'cao-pilon-robusto': {
    src: require('../../assets/cigars/cao-pilon-robusto.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/37364049696/',
    gallery: [
      { src: require('../../assets/cigars/cao-pilon-robusto-2.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/37364044236/' },
      { src: require('../../assets/cigars/cao-pilon-robusto-3.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/37364039036/' },
    ],
  },
  'rocky-patel-vintage-1990-robusto': {
    src: require('../../assets/cigars/rocky-patel-vintage-1990-robusto.jpg'), kind: 'brand', license: 'CC BY-SA 2.0', author: 'cigardig (Flickr)', sourceUrl: 'https://www.flickr.com/photos/cigardig/5788066868/',
  },
  'aj-fernandez-amar-robusto': {
    src: require('../../assets/cigars/aj-fernandez-amar-robusto.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/36726733093/',
  },
  'aj-fernandez-amar-toro': {
    src: require('../../assets/cigars/aj-fernandez-amar-toro.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/36726739423/',
  },
};

export const cigarImage = (catalogId?: string): CigarImage | undefined => {
  if (!catalogId) return undefined;
  const local = CIGAR_IMAGES[catalogId];
  if (local) return local;
  const link = CIGAR_IMAGE_LINKS[catalogId];
  return link ? { src: { uri: link.url }, kind: 'exact', license: link.license, author: link.author, sourceUrl: link.sourceUrl } : undefined;
};

/** Main photo followed by its secondary photos (gallery), in display order. */
export const cigarImages = (catalogId?: string): CigarGalleryImage[] => {
  const img = cigarImage(catalogId);
  if (!img) return [];
  const { gallery = [], ...main } = img;
  return [main, ...gallery];
};
