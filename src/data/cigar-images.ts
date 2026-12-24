/**
 * Real photos of catalog cigars — ONLY openly licensed images (Wikimedia Commons /
 * CC0 / CC BY / CC BY-SA …), stored in assets/cigars/. Each entry keeps its
 * licence + author for attribution (shown on the cigar page).
 * Cigars without a licensed photo fall back to the illustration.
 */
export type CigarImage = {
  src: number;
  kind: 'exact' | 'brand';
  license: string;
  author: string;
  sourceUrl: string;
};

export const CIGAR_IMAGES: Record<string, CigarImage> = {
  'padron-1964-exclusivo': { src: require('../../assets/cigars/padron-1964-exclusivo.jpg'), kind: 'brand', license: 'Public domain', author: 'Magnetic Rag', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Padroncigars.jpg' },
  'davidoff-signature-2000': { src: require('../../assets/cigars/davidoff-signature-2000.jpg'), kind: 'brand', license: 'CC BY-SA 3.0', author: 'Geographer', sourceUrl: 'https://commons.wikimedia.org/wiki/File:A_Dominican-made_Davidoff_Ambassadrice_cigar.jpg' },
  'my-father-le-bijou': { src: require('../../assets/cigars/my-father-le-bijou.jpg'), kind: 'brand', license: 'CC BY-SA 4.0', author: 'Frank Schulenburg', sourceUrl: 'https://commons.wikimedia.org/wiki/File:My_Father_Cigars_(2025)-104A4031.jpg' },
  'cohiba-siglo-vi': { src: require('../../assets/cigars/cohiba-siglo-vi.jpg'), kind: 'brand', license: 'CC BY-SA 4.0', author: 'Erspert', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Cohiba_Siglo_II_y_Cohiba_BNK_52.jpg' },
  'montecristo-no2': { src: require('../../assets/cigars/montecristo-no2.jpg'), kind: 'brand', license: 'CC BY-SA 4.0', author: 'Thermos', sourceUrl: 'https://commons.wikimedia.org/wiki/File:MonteCristo_Cigar.jpg' },
  'romeo-julieta-churchill': { src: require('../../assets/cigars/romeo-julieta-churchill.jpg'), kind: 'exact', license: 'CC BY-SA 3.0', author: 'M Turner', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Romeo_y_julieta_churchills_2.jpg' },
  'hoyo-epicure-2': { src: require('../../assets/cigars/hoyo-epicure-2.jpg'), kind: 'exact', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/37177686610/' },
  'liga-privada-no9': { src: require('../../assets/cigars/liga-privada-no9.jpg'), kind: 'exact', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/37401914122/' },
  'acid-kuba-kuba': { src: require('../../assets/cigars/acid-kuba-kuba.jpg'), kind: 'brand', license: 'CC BY-SA 2.0', author: 'Cigar Poet (cigarpoet.net)', sourceUrl: 'https://www.flickr.com/photos/cigarpoet/6394912739/' },
  'ajf-new-world': { src: require('../../assets/cigars/ajf-new-world.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/37396852681/' },
  'perdomo-champagne': { src: require('../../assets/cigars/perdomo-champagne.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'Stefan Johansson', sourceUrl: 'https://www.flickr.com/photos/stefan-json/8314151294/' },
  'la-aroma-de-cuba-mi-amor': { src: require('../../assets/cigars/la-aroma-de-cuba-mi-amor.jpg'), kind: 'brand', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/37405653866/' },
  'partagas-serie-d4': { src: require('../../assets/cigars/partagas-serie-d4.jpg'), kind: 'exact', license: 'CC BY-SA 3.0', author: 'Geographer', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Partag%C3%A1s_Serie_D_No._4.jpg' },
  'ashton-vsg': { src: require('../../assets/cigars/ashton-vsg.jpg'), kind: 'exact', license: 'CC BY 2.0', author: 'durdaneta (Flickr: diego440)', sourceUrl: 'https://www.flickr.com/photos/diego440/23549027238/' },
};

export const cigarImage = (catalogId?: string) => (catalogId ? CIGAR_IMAGES[catalogId] : undefined);
