/**
 * Domain types. Each persisted entity maps 1:1 to a future Supabase table
 * (snake_case columns). Ids are client-generated UUID-like strings so local
 * data can be synced later without remapping.
 */

export type Strength = 'Légère' | 'Légère-Moyenne' | 'Moyenne' | 'Moyenne-Corsée' | 'Corsée';
export const STRENGTHS: Strength[] = ['Légère', 'Légère-Moyenne', 'Moyenne', 'Moyenne-Corsée', 'Corsée'];

export type WrapperShade =
  | 'Double Claro'
  | 'Claro'
  | 'Natural'
  | 'Colorado Claro'
  | 'Colorado'
  | 'Colorado Maduro'
  | 'Maduro'
  | 'Oscuro';

export type Vitola =
  | 'Robusto'
  | 'Corona'
  | 'Petit Corona'
  | 'Churchill'
  | 'Toro'
  | 'Lancero'
  | 'Torpedo'
  | 'Belicoso'
  | 'Perfecto'
  | 'Gordo'
  | 'Lonsdale'
  | 'Panatela';

export const VITOLAS: Vitola[] = [
  'Robusto', 'Corona', 'Petit Corona', 'Churchill', 'Toro', 'Lancero',
  'Torpedo', 'Belicoso', 'Perfecto', 'Gordo', 'Lonsdale', 'Panatela',
];
export const WRAPPER_SHADES: WrapperShade[] = [
  'Double Claro', 'Claro', 'Natural', 'Colorado Claro', 'Colorado', 'Colorado Maduro', 'Maduro', 'Oscuro',
];

export type Flavor =
  | 'Cèdre'
  | 'Cuir'
  | 'Café'
  | 'Cacao'
  | 'Poivre'
  | 'Épices'
  | 'Terre'
  | 'Noisette'
  | 'Crème'
  | 'Miel'
  | 'Agrumes'
  | 'Fruits secs'
  | 'Vanille'
  | 'Caramel'
  | 'Boisé'
  | 'Floral';
export const FLAVORS: Flavor[] = [
  'Cèdre', 'Cuir', 'Café', 'Cacao', 'Poivre', 'Épices', 'Terre', 'Noisette',
  'Crème', 'Miel', 'Agrumes', 'Fruits secs', 'Vanille', 'Caramel', 'Boisé', 'Floral',
];

/** Reference cigar from the public catalog (read-only; Supabase table `cigars`). */
export interface CatalogCigar {
  id: string;
  brand: string;
  line: string;
  vitola: Vitola;
  lengthIn: number;
  ringGauge: number;
  country: string;
  wrapper: string;
  wrapperShade: WrapperShade;
  binder: string;
  filler: string;
  strength: Strength;
  flavors: Flavor[];
  priceSingle: number;
  priceBox?: number;
  boxCount?: number;
  /** Currency of the reference prices (US MSRP in USD, Cuban in EUR). */
  currency?: 'EUR' | 'USD';
  rating: number; // community average 0-5
  ratingCount: number;
  description: string;
  pairings?: string[];
}

/** Table `humidors`. */
export interface Humidor {
  id: string;
  name: string;
  kind: 'Bureau' | 'Armoire' | 'Tupperdor' | 'Cave' | 'Voyage';
  capacity: number;
  targetHumidityMin: number;
  targetHumidityMax: number;
  targetTempMin: number;
  targetTempMax: number;
  /** Photo of the humidor (JPEG data URI), taken at creation. */
  photoUri?: string;
  createdAt: string;
}

/** Table `humidor_readings`. */
export interface HumidorReading {
  id: string;
  humidorId: string;
  humidity: number;
  temperature: number;
  at: string;
}

/** A purchase lot inside a collection item. Table `lots`. */
export interface Lot {
  id: string;
  quantity: number;
  pricePaid: number; // per cigar
  purchasedAt: string;
  shop?: string;
}

/** A cigar the user owns (or owned). Table `collection_items`. */
export interface CollectionItem {
  id: string;
  catalogId?: string; // link to CatalogCigar when known
  /** Box / band barcode (EAN, UPC…) linked by the user, for instant scan recognition. */
  barcode?: string;
  brand: string;
  line: string;
  vitola: Vitola;
  country: string;
  wrapperShade: WrapperShade;
  strength: Strength;
  humidorId?: string;
  photoUri?: string;
  /** Secondary photos (gallery after the main one). */
  photos?: string[];
  /** Licensed catalog image (« lic:n ») used as main photo while there is no photoUri. */
  mainPhoto?: string;
  /** Licensed catalog images (« lic:n ») hidden on this cigar. */
  hiddenPhotos?: string[];
  /** Photo order chosen by drag & drop (keys; first = main). */
  photoOrder?: string[];
  lots: Lot[];
  restingSince: string; // aging clock start
  notes?: string;
  /** Low-stock alert: warn when stock ≤ threshold. Absent = no alert. */
  stockAlert?: StockAlert;
  createdAt: string;
}

/** Column `collection_items.stock_alert` (jsonb) in Supabase. */
export interface StockAlert {
  threshold: number;
  /** Muted alerts stay configured but don't badge or notify. */
  muted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GeoPlace {
  latitude: number;
  longitude: number;
  label?: string; // "Lounge X, Paris" from reverse geocoding
  city?: string;
  country?: string;
  /** Typed by hand (no GPS fix): latitude / longitude are 0 and must not be shown or mapped. */
  manual?: boolean;
}

export interface SubRatings {
  flavor: number;
  aroma: number;
  construction: number;
  draw: number;
  burn: number;
}

/** A smoking session. Table `smoke_logs`. */
export interface SmokeLog {
  id: string;
  itemId?: string; // from collection (decrements stock)
  catalogId?: string;
  cigarName: string; // denormalized for display
  smokedAt: string;
  durationMin?: number;
  ratings: SubRatings;
  overall: number;
  flavors: Flavor[];
  pairing?: string;
  notes?: string;
  location?: GeoPlace;
  /**
   * Lots this tasting actually decremented (set by addLog). Deleting the log gives
   * these cigars back. Absent = it never consumed stock (demo data, unlinked, or the
   * stock was removed by a StockMove — that move then owns the stock).
   */
  consumedFrom?: { lotId: string; quantity: number }[];
}

/** Why cigars left the cave — or 'added' for a quick "+1" purchase (fromLots = the new lot). */
export type StockMoveReason = 'smoked' | 'shared' | 'gifted' | 'damaged' | 'lost' | 'sold' | 'other' | 'added';

/** Why cigars entered the cave (« + » on a card → stock-in sheet). Stored on 'added' moves. */
export type StockInReason = 'bought' | 'gift' | 'trade' | 'correction' | 'other';

/**
 * A stock exit ("−" in the cave → "Que s'est-il passé ?"). Table `stock_moves`.
 * `fromLots` records exactly which lots were decremented so the move can be undone.
 */
export interface StockMove {
  id: string;
  itemId: string;
  /** Denormalized for display if the item is later deleted. */
  cigarName: string;
  quantity: number;
  reason: StockMoveReason;
  note?: string;
  /** Shared: who smoked with me. */
  withWho?: string;
  /** Gifted: who received it. */
  recipient?: string;
  /** Sold / exchanged: total price received. */
  price?: number;
  rating?: number;
  location?: GeoPlace;
  /** Journal entry created with this move (smoked / shared). */
  logId?: string;
  /** 'added' moves: why cigars came in (absent = quick « +1 » purchase). */
  inReason?: StockInReason;
  /** 'added' moves: shop / seller (purchase). */
  shop?: string;
  /** 'added' moves: who gave them (gift) or traded with me. */
  from?: string;
  fromLots: { lotId: string; quantity: number }[];
  createdAt: string;
}

export type ListKind = 'favorites' | 'wishlist';

export interface Settings {
  currency: 'EUR' | 'USD' | 'XOF' | 'CAD' | 'GBP';
  saveLocation: boolean;
  onboarded: boolean;
  userName?: string;
  /** UI language (absent = not chosen yet → asked on first launch, French by default). */
  language?: 'fr' | 'en';
  /** Profile photo (small JPEG data URI). */
  avatarUri?: string;
  /** Threshold proposed when creating a stock alert (default 2). */
  defaultAlertThreshold?: number;
  /** Create an alert automatically for every cigar added to the cave. */
  autoStockAlerts?: boolean;
  /** Desktop web: icon-only sidebar. Absent = automatic (collapsed below 1200 px). */
  sidebarCollapsed?: boolean;
  /** Cigares tab: last segment shown (absent = Ma cave when the cave has cigars, else Explorer). */
  cigaresView?: 'cave' | 'explore';
}
