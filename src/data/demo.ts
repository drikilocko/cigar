import { CATALOG } from '@/data/catalog';
import { uid } from '@/lib/id';
import type { CollectionItem, Humidor, HumidorReading, SmokeLog } from '@/types';

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

/** Realistic sample data so a new user can explore every screen immediately. */
export function buildDemoData() {
  const h1: Humidor = {
    id: uid(), name: 'Humidor du salon', kind: 'Armoire', capacity: 100,
    targetHumidityMin: 65, targetHumidityMax: 70, targetTempMin: 16, targetTempMax: 21, createdAt: daysAgo(120),
  };
  const h2: Humidor = {
    id: uid(), name: 'Coffret bureau', kind: 'Bureau', capacity: 30,
    targetHumidityMin: 65, targetHumidityMax: 70, targetTempMin: 16, targetTempMax: 21, createdAt: daysAgo(60),
  };

  const readings: HumidorReading[] = [];
  for (let d = 28; d >= 0; d -= 2) {
    readings.push({ id: uid(), humidorId: h1.id, humidity: 66 + Math.round(Math.sin(d / 3) * 3), temperature: 19 + (d % 3), at: daysAgo(d) });
    readings.push({ id: uid(), humidorId: h2.id, humidity: 69 + Math.round(Math.cos(d / 4) * 3), temperature: 20 + (d % 2), at: daysAgo(d) });
  }

  const pick = (catalogId: string, humidorId: string, qty: number, rest: number): CollectionItem => {
    const c = CATALOG.find((x) => x.id === catalogId)!;
    return {
      id: uid(), catalogId: c.id, brand: c.brand, line: c.line, vitola: c.vitola, country: c.country,
      wrapperShade: c.wrapperShade, strength: c.strength, humidorId,
      lots: [{ id: uid(), quantity: qty, pricePaid: c.priceSingle, purchasedAt: daysAgo(rest) }],
      restingSince: daysAgo(rest), createdAt: daysAgo(rest),
    };
  };

  const items: CollectionItem[] = [
    pick('padron-1926-no-90-tubo-maduro', h1.id, 5, 140),
    pick('oliva-serie-v-melanio-toro', h1.id, 3, 95),
    pick('oliva-serie-v-lancero', h2.id, 4, 21),
    pick('davidoff-winston-churchill-late-hour', h1.id, 2, 28),
    pick('my-father-la-gran-oferta-robusto', h1.id, 6, 60),
    pick('rocky-patel-vintage-2003', h2.id, 1, 12),
    pick('davidoff-signature-2000', h2.id, 3, 7),
    pick('cao-pilon-robusto', h1.id, 0, 200),
  ];
  // Demo stock alerts: 2 to restock, 1 sold out, 1 watched and fine.
  const alert = (threshold: number) => ({ threshold, createdAt: daysAgo(10), updatedAt: daysAgo(10) });
  items[0].stockAlert = alert(2); // Padrón 5 → OK
  items[3].stockAlert = alert(2); // Davidoff 2 → low
  items[5].stockAlert = alert(2); // Rocky Patel 1 → low
  items[7].stockAlert = alert(1); // CAO Pilón 0 → sold out

  const logs: SmokeLog[] = [
    {
      id: uid(), itemId: items[0].id, catalogId: items[0].catalogId, cigarName: 'Padrón 1926 Serie No. 90 Tubo Maduro',
      smokedAt: daysAgo(3), durationMin: 75, overall: 5,
      ratings: { flavor: 5, aroma: 5, construction: 5, draw: 4, burn: 5 },
      flavors: ['Cacao', 'Café', 'Poivre'], pairing: 'Rhum',
      notes: 'Ouverture poivrée puis cacao très présent. Cendre solide jusqu’au bout.',
      location: { latitude: 48.8566, longitude: 2.3522, label: 'Paris, France', city: 'Paris', country: 'France' },
    },
    {
      id: uid(), itemId: items[2].id, catalogId: items[2].catalogId, cigarName: 'Oliva Serie V Lancero',
      smokedAt: daysAgo(9), durationMin: 35, overall: 4,
      ratings: { flavor: 4, aroma: 4, construction: 4, draw: 4, burn: 3 },
      flavors: ['Poivre', 'Café'], pairing: 'Café',
      location: { latitude: 45.764, longitude: 4.8357, label: 'Lyon, France', city: 'Lyon', country: 'France' },
    },
    {
      id: uid(), itemId: items[7].id, catalogId: items[7].catalogId, cigarName: 'CAO Pilón Robusto',
      smokedAt: daysAgo(18), durationMin: 60, overall: 4,
      ratings: { flavor: 5, aroma: 4, construction: 4, draw: 3, burn: 4 },
      flavors: ['Café', 'Terre', 'Cuir'],
    },
  ];

  return { humidors: [h1, h2], readings, items, logs, lists: { favorites: ['oliva-serie-v-lancero', 'padron-1926-no-90-tubo-maduro'], wishlist: ['peter-james-emergence-toro-elegance', 'oliva-serie-v-135th-anniversary'] } };
}
