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
  HumidorReading,
  ListKind,
  Lot,
  Settings,
  SmokeLog,
} from '@/types';

export interface AppState {
  humidors: Humidor[];
  readings: HumidorReading[];
  items: CollectionItem[];
  logs: SmokeLog[];
  lists: Record<ListKind, string[]>; // catalog ids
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
  removeLog: (id: string) => void;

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
  lists: { favorites: [], wishlist: [] } as Record<ListKind, string[]>,
  settings: { currency: 'EUR', saveLocation: true, onboarded: false } as Settings,
};

/** Remove one cigar from the oldest non-empty lot. */
function decrementStock(item: CollectionItem): CollectionItem {
  const lots = [...item.lots].sort((a, b) => a.purchasedAt.localeCompare(b.purchasedAt));
  const idx = lots.findIndex((l) => l.quantity > 0);
  if (idx === -1) return item;
  lots[idx] = { ...lots[idx], quantity: lots[idx].quantity - 1 };
  return { ...item, lots };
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
        set((s) => ({
          logs: [{ ...l, id }, ...s.logs],
          items: l.itemId ? s.items.map((i) => (i.id === l.itemId ? decrementStock(i) : i)) : s.items,
        }));
        return id;
      },
      updateLog: (id, patch) =>
        set((s) => ({ logs: s.logs.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
      removeLog: (id) => set((s) => ({ logs: s.logs.filter((l) => l.id !== id) })),

      toggleList: (kind, catalogId) =>
        set((s) => {
          const cur = s.lists[kind];
          const next = cur.includes(catalogId) ? cur.filter((x) => x !== catalogId) : [...cur, catalogId];
          return { lists: { ...s.lists, [kind]: next } };
        }),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      loadDemo: () => set({ ...buildDemoData(), settings: { ...get().settings, onboarded: true } }),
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
