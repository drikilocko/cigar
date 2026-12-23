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
  // filled from research (scratchpad/research/*.json)
};

export const cigarImage = (catalogId?: string) => (catalogId ? CIGAR_IMAGES[catalogId] : undefined);
