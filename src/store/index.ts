/**
 * Local-first app store (zustand + AsyncStorage).
 * MVP: everything is persisted on device. Supabase migration plan: keep these
 * action signatures and swap persistence for a sync layer (see docs/SUPABASE.md).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { buildDemoData } from '@/data/demo';
import { uid } from '@/lib/id';
import type {
  CollectionItem,
  Humidor,
  GeoPlace,
  HumidorReading,
  ListKind,
  Lot,
  Settings,
  SmokeLog,
  StockInReason,
  StockMove,
  StockMoveReason,
} from '@/types';

export interface RemovedLog {
  log: SmokeLog;
  /** The stock move the log belonged to (undone with it). */
  move?: StockMove;
  /** Cigars given back to the item: lots + quantities. */
  restored: { itemId: string; lots: { lotId: string; quantity: number }[] } | null;
}

export interface ConsumeInput {
  itemId: string;
  quantity: number;
  reason: StockMoveReason;
  note?: string;
  withWho?: string;
  recipient?: string;
  price?: number;
  rating?: number;
  location?: GeoPlace;
  /** Create a quick journal entry (smoked / shared) linked to the move. */
  createLog?: boolean;
}

export interface StockInInput {
  /** Existing cave item, or… */
  itemId?: string;
  /** …a catalogue cigar not in the cave yet: the item is created with this stock. */
  newItem?: Omit<CollectionItem, 'id' | 'createdAt' | 'lots' | 'restingSince'>;
  quantity: number;
  reason: StockInReason;
  /** Price per cigar (purchase) or estimated value per cigar (gift / trade / correction). */
  unitPrice: number;
  shop?: string;
  from?: string;
  note?: string;
  /** ISO date of the purchase / reception (default now). */
  at?: string;
  /** Store the cigar in this humidor (sets the item's humidor). */
  humidorId?: string;
}

/** Photo choices for a catalog cigar (see lib/photo-gallery). */
export interface CatalogCover {
  /** Key of the main photo: a user photo URI, or « lic:n » for licensed image n. */
  main?: string;
  /** Licensed images (« lic:n ») the user chose to hide. */
  hidden?: string[];
  /** Photo order chosen by drag & drop (keys; first = main). */
  order?: string[];
}

export interface AppState {
  humidors: Humidor[];
  readings: HumidorReading[];
  items: CollectionItem[];
  logs: SmokeLog[];
  /** Stock exits history (most recent first). */
  moves: StockMove[];
  lists: Record<ListKind, string[]>; // catalog ids
  /** User photos added on catalog pages (catalog id → data URIs). */
  catalogPhotos: Record<string, string[]>;
  setCatalogPhotos: (catalogId: string, uris: string[]) => void;
  /** Per catalog cigar: chosen main photo (user URI or licensed key « lic:n ») + hidden licensed photos. */
  catalogCover: Record<string, CatalogCover>;
  setCatalogCover: (catalogId: string, patch: Partial<CatalogCover>) => void;
  settings: Settings;
  hydrated: boolean;

  // humidors
  addHumidor: (h: Omit<Humidor, 'id' | 'createdAt'>) => string;
  updateHumidor: (id: string, patch: Partial<Humidor>) => void;
  removeHumidor: (id: string) => void;
  addReading: (r: Omit<HumidorReading, 'id' | 'at'> & { at?: string }) => void;
  removeReading: (id: string) => void;

  // collection
  addItem: (i: Omit<CollectionItem, 'id' | 'createdAt'>) => string;
  updateItem: (id: string, patch: Partial<CollectionItem>) => void;
  removeItem: (id: string) => void;
  addLot: (itemId: string, lot: Omit<Lot, 'id'>) => void;
  updateLot: (itemId: string, lotId: string, patch: Partial<Omit<Lot, 'id'>>) => void;
  removeLot: (itemId: string, lotId: string) => void;

  // stock alerts (CRUD) — one alert per cigar in the cave
  setStockAlert: (itemId: string, threshold: number) => void;
  muteStockAlert: (itemId: string, muted: boolean) => void;
  removeStockAlert: (itemId: string) => void;

  // smoke logs (decrements stock of linked item)
  addLog: (l: Omit<SmokeLog, 'id'>) => string;
  updateLog: (id: string, patch: Partial<SmokeLog>) => void;
  /**
   * Delete a tasting and give back the stock it consumed: its own `consumedFrom`
   * (+1 cigar), or — if it belongs to a StockMove — the whole move is undone (qty restored, move deleted).
   * Returns a snapshot for a 5 s "Annuler" (pass it to restoreLog), or null if not found.
   */
  removeLog: (id: string) => RemovedLog | null;
  /** Undo removeLog: re-insert the log (and its move) and take the stock out again. */
  restoreLog: (removed: RemovedLog) => void;

  // stock exits (multi-cigar, with reason / place / optional journal entry)
  consumeStock: (input: ConsumeInput) => { moveId: string; logId?: string } | null;
  undoMove: (id: string) => void;
  /** "+" on a card: buy 1 → new lot dated now at the last unit price + an 'added' move. Returns the move id. */
  restockOne: (itemId: string) => string | null;
  /** « + » sheet: N cigars in (new lot + an 'added' move with reason / price / shop / note). */
  stockIn: (input: StockInInput) => { moveId: string; itemId: string } | null;
  linkMoveLog: (moveId: string, logId: string) => void;
  /** Late GPS fix (confirmed while still locating): set the place on the move and its journal entry. */
  setMoveLocation: (moveId: string, place: GeoPlace) => void;

  // lists
  toggleList: (kind: ListKind, catalogId: string) => void;

  // settings
  updateSettings: (patch: Partial<Settings>) => void;
  loadDemo: () => void;
  resetAll: () => void;
}

const initialData = {
  humidors: [] as Humidor[],
  readings: [] as HumidorReading[],
  items: [] as CollectionItem[],
  logs: [] as SmokeLog[],
  moves: [] as StockMove[],
  lists: { favorites: [], wishlist: [] } as Record<ListKind, string[]>,
  catalogPhotos: {} as Record<string, string[]>,
  catalogCover: {} as Record<string, CatalogCover>,
  settings: { currency: 'EUR', saveLocation: true, onboarded: false } as Settings,
};

/** Put cigars back into the lots they came from (deleted lot → newest lot, or a new lot). */
function giveBack(item: CollectionItem, fromLots: { lotId: string; quantity: number }[]): CollectionItem {
  let lots = [...item.lots];
  let orphan = 0;
  for (const f of fromLots) {
    const idx = lots.findIndex((l) => l.id === f.lotId);
    if (idx === -1) orphan += f.quantity;
    else lots[idx] = { ...lots[idx], quantity: lots[idx].quantity + f.quantity };
  }
  if (orphan > 0) {
    const newest = [...lots].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))[0];
    lots = newest
      ? lots.map((l) => (l.id === newest.id ? { ...l, quantity: l.quantity + orphan } : l))
      : [{ id: uid(), quantity: orphan, pricePaid: 0, purchasedAt: new Date().toISOString() }];
  }
  return { ...item, lots };
}

/** Inverse of giveBack (for redo): remove the same quantities again, never below 0. */
function takeBackLots(item: CollectionItem, fromLots: { lotId: string; quantity: number }[]): CollectionItem {
  const want = fromLots.reduce((n, f) => n + f.quantity, 0);
  const exact = fromLots.every((f) => (item.lots.find((l) => l.id === f.lotId)?.quantity ?? -1) >= f.quantity);
  if (exact) {
    return {
      ...item,
      lots: item.lots.map((l) => {
        const f = fromLots.find((x) => x.lotId === l.id);
        return f ? { ...l, quantity: l.quantity - f.quantity } : l;
      }),
    };
  }
  return takeStock(item, want).item;
}

/** Remove `quantity` cigars, oldest lots first (FIFO). Returns the new item and what was taken from each lot. */
function takeStock(item: CollectionItem, quantity: number) {
  const order = [...item.lots].sort((a, b) => a.purchasedAt.localeCompare(b.purchasedAt));
  const taken = new Map<string, number>();
  let left = quantity;
  for (const l of order) {
    if (left <= 0) break;
    const n = Math.min(l.quantity, left);
    if (n > 0) {
      taken.set(l.id, n);
      left -= n;
    }
  }
  const lots = item.lots.map((l) => (taken.has(l.id) ? { ...l, quantity: l.quantity - taken.get(l.id)! } : l));
  return {
    item: { ...item, lots },
    fromLots: Array.from(taken, ([lotId, q]) => ({ lotId, quantity: q })),
    count: quantity - left,
  };
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialData,
      hydrated: false,

      addHumidor: (h) => {
        const id = uid();
        set((s) => ({ humidors: [...s.humidors, { ...h, id, createdAt: new Date().toISOString() }] }));
        return id;
      },
      updateHumidor: (id, patch) =>
        set((s) => ({ humidors: s.humidors.map((h) => (h.id === id ? { ...h, ...patch } : h)) })),
      removeHumidor: (id) =>
        set((s) => ({
          humidors: s.humidors.filter((h) => h.id !== id),
          readings: s.readings.filter((r) => r.humidorId !== id),
          items: s.items.map((i) => (i.humidorId === id ? { ...i, humidorId: undefined } : i)),
        })),
      addReading: (r) =>
        set((s) => ({
          readings: [...s.readings, { ...r, id: uid(), at: r.at ?? new Date().toISOString() }],
        })),

      removeReading: (id) => set((s) => ({ readings: s.readings.filter((r) => r.id !== id) })),

      addItem: (i) => {
        const id = uid();
        const now = new Date().toISOString();
        set((s) => {
          const auto = s.settings.autoStockAlerts && !i.stockAlert;
          const stockAlert = auto
            ? { threshold: s.settings.defaultAlertThreshold ?? 2, createdAt: now, updatedAt: now }
            : i.stockAlert;
          return { items: [{ ...i, stockAlert, id, createdAt: now }, ...s.items] };
        });
        return id;
      },

      setStockAlert: (itemId, threshold) =>
        set((s) => ({
          items: s.items.map((i) => {
            if (i.id !== itemId) return i;
            const now = new Date().toISOString();
            const t = Math.max(0, Math.round(threshold));
            return { ...i, stockAlert: { threshold: t, muted: i.stockAlert?.muted, createdAt: i.stockAlert?.createdAt ?? now, updatedAt: now } };
          }),
        })),
      muteStockAlert: (itemId, muted) =>
        set((s) => ({
          items: s.items.map((i) =>
            i.id === itemId && i.stockAlert ? { ...i, stockAlert: { ...i.stockAlert, muted, updatedAt: new Date().toISOString() } } : i,
          ),
        })),
      removeStockAlert: (itemId) =>
        set((s) => ({ items: s.items.map((i) => (i.id === itemId ? { ...i, stockAlert: undefined } : i)) })),
      updateItem: (id, patch) =>
        set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      removeItem: (id) =>
        set((s) => ({
          items: s.items.filter((i) => i.id !== id),
          logs: s.logs.map((l) => (l.itemId === id ? { ...l, itemId: undefined } : l)),
          moves: s.moves.filter((m) => m.itemId !== id),
        })),
      addLot: (itemId, lot) =>
        set((s) => ({
          items: s.items.map((i) =>
            i.id === itemId ? { ...i, lots: [...i.lots, { ...lot, id: uid() }] } : i,
          ),
        })),

      updateLot: (itemId, lotId, patch) =>
        set((s) => ({
          items: s.items.map((i) =>
            i.id === itemId ? { ...i, lots: i.lots.map((l) => (l.id === lotId ? { ...l, ...patch } : l)) } : i,
          ),
        })),
      removeLot: (itemId, lotId) =>
        set((s) => ({
          items: s.items.map((i) => (i.id === itemId ? { ...i, lots: i.lots.filter((l) => l.id !== lotId) } : i)),
        })),

      addLog: (l) => {
        const id = uid();
        set((s) => {
          const item = l.itemId ? s.items.find((i) => i.id === l.itemId) : undefined;
          const taken = item ? takeStock(item, 1) : null;
          const consumedFrom = taken && taken.count > 0 ? taken.fromLots : undefined;
          return {
            logs: [{ ...l, id, consumedFrom }, ...s.logs],
            items: taken && item ? s.items.map((i) => (i.id === item.id ? taken.item : i)) : s.items,
          };
        });
        return id;
      },
      updateLog: (id, patch) =>
        set((s) => ({ logs: s.logs.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
      removeLog: (id) => {
        const s = get();
        const log = s.logs.find((l) => l.id === id);
        if (!log) return null;
        const move = s.moves.find((m) => m.logId === id);
        // A move owns the stock of its log: undo the whole move (all its cigars), else the log's own cigar.
        const lots = move ? move.fromLots : log.itemId ? log.consumedFrom ?? [] : [];
        const itemId = move ? move.itemId : log.itemId;
        const restored = itemId && lots.length && s.items.some((i) => i.id === itemId) ? { itemId, lots } : null;
        set((st) => ({
          logs: st.logs.filter((l) => l.id !== id),
          moves: move ? st.moves.filter((m) => m.id !== move.id) : st.moves,
          items: restored ? st.items.map((i) => (i.id === restored.itemId ? giveBack(i, restored.lots) : i)) : st.items,
        }));
        return { log, move, restored };
      },
      restoreLog: ({ log, move, restored }) =>
        set((st) => ({
          logs: st.logs.some((l) => l.id === log.id) ? st.logs : [log, ...st.logs].sort((a, b) => b.smokedAt.localeCompare(a.smokedAt)),
          moves: move && !st.moves.some((m) => m.id === move.id) ? [move, ...st.moves].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : st.moves,
          items: restored ? st.items.map((i) => (i.id === restored.itemId ? takeBackLots(i, restored.lots) : i)) : st.items,
        })),

      consumeStock: (input) => {
        const s = get();
        const item = s.items.find((i) => i.id === input.itemId);
        if (!item || input.quantity <= 0) return null;
        const { item: nextItem, fromLots, count } = takeStock(item, Math.round(input.quantity));
        if (count === 0) return null;
        const now = new Date().toISOString();
        const moveId = uid();
        const cigarName = `${item.brand} ${item.line}`;
        let log: SmokeLog | undefined;
        if (input.createLog && (input.reason === 'smoked' || input.reason === 'shared')) {
          const bits = [
            count > 1 ? `×${count}` : '',
            input.reason === 'shared' ? `Partagé${input.withWho ? ` avec ${input.withWho}` : ''}` : '',
            input.note ?? '',
          ].filter(Boolean);
          log = {
            id: uid(),
            itemId: item.id,
            catalogId: item.catalogId,
            cigarName,
            smokedAt: now,
            ratings: { flavor: 0, aroma: 0, construction: 0, draw: 0, burn: 0 },
            overall: input.rating ?? 0,
            flavors: [],
            notes: bits.length ? bits.join(' · ') : undefined,
            location: input.location,
          };
        }
        const move: StockMove = {
          id: moveId,
          itemId: item.id,
          cigarName,
          quantity: count,
          reason: input.reason,
          note: input.note || undefined,
          withWho: input.withWho || undefined,
          recipient: input.recipient || undefined,
          price: input.price,
          rating: input.rating || undefined,
          location: input.location,
          logId: log?.id,
          fromLots,
          createdAt: now,
        };
        // One set(): stock, history and journal stay consistent (and the stock toast fires once).
        set((st) => ({
          items: st.items.map((i) => (i.id === item.id ? nextItem : i)),
          moves: [move, ...st.moves],
          logs: log ? [log, ...st.logs] : st.logs,
        }));
        return { moveId, logId: log?.id };
      },
      restockOne: (itemId) => {
        const item = get().items.find((i) => i.id === itemId);
        if (!item) return null;
        const last = [...item.lots].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))[0];
        const now = new Date().toISOString();
        const lot: Lot = { id: uid(), quantity: 1, pricePaid: last?.pricePaid ?? 0, purchasedAt: now, shop: last?.shop };
        const move: StockMove = {
          id: uid(),
          itemId,
          cigarName: `${item.brand} ${item.line}`,
          quantity: 1,
          reason: 'added',
          price: lot.pricePaid || undefined,
          fromLots: [{ lotId: lot.id, quantity: 1 }],
          createdAt: now,
        };
        set((s) => ({
          items: s.items.map((i) => (i.id === itemId ? { ...i, lots: [...i.lots, lot] } : i)),
          moves: [move, ...s.moves],
        }));
        return move.id;
      },
      stockIn: (input) => {
        const q = Math.round(input.quantity);
        if (q <= 0) return null;
        const s = get();
        const now = new Date().toISOString();
        const at = input.at ?? now;
        const unit = Math.max(0, Number.isFinite(input.unitPrice) ? input.unitPrice : 0);
        const lot: Lot = { id: uid(), quantity: q, pricePaid: unit, purchasedAt: at, shop: input.reason === 'bought' ? input.shop || undefined : undefined };
        let item = input.itemId ? s.items.find((i) => i.id === input.itemId) : undefined;
        let created: CollectionItem | undefined;
        if (!item) {
          if (!input.newItem) return null;
          const auto = s.settings.autoStockAlerts && !input.newItem.stockAlert;
          created = {
            ...input.newItem,
            humidorId: input.humidorId ?? input.newItem.humidorId,
            stockAlert: auto ? { threshold: s.settings.defaultAlertThreshold ?? 2, createdAt: now, updatedAt: now } : input.newItem.stockAlert,
            id: uid(),
            createdAt: now,
            restingSince: at,
            lots: [lot],
          };
          item = created;
        }
        const move: StockMove = {
          id: uid(),
          itemId: item.id,
          cigarName: `${item.brand} ${item.line}`,
          quantity: q,
          reason: 'added',
          inReason: input.reason,
          price: unit > 0 ? Math.round(unit * q * 100) / 100 : undefined,
          shop: input.reason === 'bought' ? input.shop || undefined : undefined,
          from: input.reason === 'gift' || input.reason === 'trade' ? input.from || undefined : undefined,
          note: input.note || undefined,
          fromLots: [{ lotId: lot.id, quantity: q }],
          createdAt: now,
        };
        const target = item;
        set((st) => ({
          items: created
            ? [created, ...st.items]
            : st.items.map((i) =>
                i.id === target.id ? { ...i, lots: [...i.lots, lot], humidorId: input.humidorId ?? i.humidorId } : i,
              ),
          moves: [move, ...st.moves],
        }));
        return { moveId: move.id, itemId: item.id };
      },
      undoMove: (id) =>
        set((s) => {
          const move = s.moves.find((m) => m.id === id);
          if (!move) return {};
          if (move.reason === 'added') {
            // Remove the cigars that were added; drop the lot it created once empty.
            const created = new Set(move.fromLots.map((f) => f.lotId));
            const items = s.items.map((i) => {
              if (i.id !== move.itemId) return i;
              const lots = takeBackLots(i, move.fromLots).lots.filter((l) => !(created.has(l.id) && l.quantity === 0));
              return { ...i, lots };
            });
            // The move created the item (« + » on a catalogue card) and nothing else is left: remove the card too.
            const born = items.find((i) => i.id === move.itemId && i.createdAt === move.createdAt && i.lots.length === 0);
            return {
              moves: s.moves.filter((m) => m.id !== id),
              items: born ? items.filter((i) => i !== born) : items,
            };
          }
          const items = s.items.map((i) => (i.id === move.itemId ? giveBack(i, move.fromLots) : i));
          return {
            items,
            moves: s.moves.filter((m) => m.id !== id),
            logs: move.logId ? s.logs.filter((l) => l.id !== move.logId) : s.logs,
          };
        }),
      linkMoveLog: (moveId, logId) =>
        set((s) => ({ moves: s.moves.map((m) => (m.id === moveId ? { ...m, logId } : m)) })),
      setMoveLocation: (moveId, place) =>
        set((s) => {
          const move = s.moves.find((m) => m.id === moveId);
          if (!move) return {};
          return {
            moves: s.moves.map((m) => (m.id === moveId ? { ...m, location: place } : m)),
            logs: move.logId ? s.logs.map((l) => (l.id === move.logId && !l.location ? { ...l, location: place } : l)) : s.logs,
          };
        }),

      toggleList: (kind, catalogId) =>
        set((s) => {
          const cur = s.lists[kind];
          const next = cur.includes(catalogId) ? cur.filter((x) => x !== catalogId) : [...cur, catalogId];
          return { lists: { ...s.lists, [kind]: next } };
        }),

      setCatalogPhotos: (catalogId, uris) =>
        set((s) => {
          const next = { ...(s.catalogPhotos ?? {}) };
          if (uris.length) next[catalogId] = uris;
          else delete next[catalogId];
          return { catalogPhotos: next };
        }),

      setCatalogCover: (catalogId, patch) =>
        set((s) => {
          const cur = { ...(s.catalogCover?.[catalogId] ?? {}), ...patch };
          if (!cur.main) delete cur.main;
          if (!cur.hidden?.length) delete cur.hidden;
          const next = { ...(s.catalogCover ?? {}) };
          if (cur.main || cur.hidden) next[catalogId] = cur;
          else delete next[catalogId];
          return { catalogCover: next };
        }),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      loadDemo: () => set({ moves: [], ...buildDemoData(), settings: { ...get().settings, onboarded: true } }),
      resetAll: () => set({ ...initialData, settings: { ...initialData.settings, onboarded: true } }),
    }),
    {
      name: 'vitola-store-v1',
      // During static web rendering (no window) use a no-op storage so export doesn't crash.
      storage: createJSONStorage(() =>
        typeof window === 'undefined'
          ? { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} }
          : AsyncStorage,
      ),
      partialize: ({ hydrated: _h, ...rest }) => rest as unknown as AppState,
      onRehydrateStorage: () => () => useStore.setState({ hydrated: true }),
    },
  ),
);

/* ---------- Selectors & derived helpers ---------- */

export const stockOf = (item: CollectionItem) => item.lots.reduce((n, l) => n + l.quantity, 0);

export const valueOf = (item: CollectionItem) =>
  item.lots.reduce((n, l) => n + l.quantity * l.pricePaid, 0);

export const daysResting = (item: CollectionItem, now = Date.now()) =>
  Math.max(0, Math.floor((now - new Date(item.restingSince).getTime()) / 86_400_000));

export const latestReading = (readings: HumidorReading[], humidorId: string) =>
  readings
    .filter((r) => r.humidorId === humidorId)
    .sort((a, b) => b.at.localeCompare(a.at))[0];

export const isInRange = (h: Humidor, r?: HumidorReading) =>
  !!r &&
  r.humidity >= h.targetHumidityMin &&
  r.humidity <= h.targetHumidityMax &&
  r.temperature >= h.targetTempMin &&
  r.temperature <= h.targetTempMax;
