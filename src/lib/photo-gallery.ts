/**
 * Photo galleries of the detail pages (CRUD), one model for both:
 *  - catalog cigar (/cigar/[id]): licensed images (data/cigar-images, read-only: they can be
 *    hidden, not edited) + the user's photos (store.catalogPhotos), main chosen in
 *    store.catalogCover;
 *  - cave item (/item/[id]): item.photoUri (main) + item.photos (secondary) + the licensed
 *    images of its catalog reference (item.mainPhoto / item.hiddenPhotos).
 *
 * Keys: a user photo's key is its URI; licensed image n is « lic:n ».
 * Every destructive action returns an `undo` (snapshot restore) for the « Annuler » toast.
 * `useCatalogCover` / `itemCover` give the card thumbnails the same main photo as the hero.
 */
import { useMemo } from 'react';

import { cigarImages } from '@/data/cigar-images';
import { useStore } from '@/store';
import type { CollectionItem } from '@/types';

export const MAX_USER_PHOTOS = 3;

export type HeroImage = {
  key: string;
  src: number | { uri: string };
  /** Licensed photo credit (catalog images). */
  credit?: { author: string; license: string; sourceUrl: string; brand?: boolean };
  /** User photo: can be replaced / deleted. */
  mine?: boolean;
  /** Licensed catalog image: can be hidden, not edited. */
  licensed?: boolean;
};

export type PhotoGallery = {
  /** Visible photos, main first. */
  images: HeroImage[];
  /** User-owned photos currently saved for this product. */
  userPhotoCount: number;
  /** Licensed images currently hidden. */
  hiddenCount: number;
  add: (uris: string[]) => void;
  /** Replace a photo in place (a licensed one is hidden and the new photo takes its place). */
  replace: (key: string, uri: string) => void;
  makeMain: (key: string) => void;
  /** Delete a user photo / hide a licensed one. Returns undo. */
  remove: (key: string) => () => void;
  showHidden: () => void;
};

const NONE: string[] = [];

export const isLicensed = (key: string) => key.startsWith('lic:');

function licensedOf(catalogId?: string): HeroImage[] {
  return cigarImages(catalogId).map((im, n) => ({
    key: `lic:${n}`,
    src: im.src,
    licensed: true,
    credit: { author: im.author, license: im.license, sourceUrl: im.sourceUrl, brand: im.kind === 'brand' },
  }));
}

const userOf = (uris: string[]): HeroImage[] => uris.map((uri) => ({ key: uri, src: { uri }, mine: true }));

function mainFirst(all: HeroImage[], main?: string) {
  const m = (main && all.find((x) => x.key === main)) || all[0];
  return m ? [m, ...all.filter((x) => x !== m)] : [];
}

// ─── Catalog cigar ────────────────────────────────────────────────────────────

function catalogImages(id: string, photos: string[], main?: string, hidden: string[] = NONE) {
  const lic = licensedOf(id).filter((x) => !hidden.includes(x.key));
  return mainFirst([...lic, ...userOf(photos)], main);
}

export function useCatalogGallery(catalogId: string): PhotoGallery {
  const photos = useStore((s) => s.catalogPhotos?.[catalogId]) ?? NONE;
  const cover = useStore((s) => s.catalogCover?.[catalogId]);
  return useMemo(() => {
    const st = () => useStore.getState();
    const snap = () => ({ photos: st().catalogPhotos?.[catalogId] ?? NONE, cover: st().catalogCover?.[catalogId] ?? {} });
    const restore = (x: ReturnType<typeof snap>) => () => {
      st().setCatalogPhotos(catalogId, x.photos);
      st().setCatalogCover(catalogId, { main: x.cover.main, hidden: x.cover.hidden });
    };
    const images = catalogImages(catalogId, photos, cover?.main, cover?.hidden);
    const mainKey = images[0]?.key;
    return {
      images,
      userPhotoCount: photos.length,
      hiddenCount: cover?.hidden?.length ?? 0,
      add: (uris) => {
        const current = st().catalogPhotos?.[catalogId] ?? [];
        const remaining = Math.max(0, MAX_USER_PHOTOS - current.length);
        const added = uris.filter((uri) => !current.includes(uri)).slice(0, remaining);
        if (added.length) st().setCatalogPhotos(catalogId, [...current, ...added]);
      },
      replace: (key, uri) => {
        const cur = st().catalogPhotos?.[catalogId] ?? [];
        const wasMain = key === mainKey;
        if (isLicensed(key)) {
          if (cur.length >= MAX_USER_PHOTOS) return;
          st().setCatalogPhotos(catalogId, [uri, ...cur]);
          st().setCatalogCover(catalogId, { hidden: [...(cover?.hidden ?? []), key], ...(wasMain ? { main: uri } : {}) });
        } else {
          st().setCatalogPhotos(catalogId, cur.map((u) => (u === key ? uri : u)));
          if (wasMain || cover?.main === key) st().setCatalogCover(catalogId, { main: uri });
        }
      },
      makeMain: (key) => st().setCatalogCover(catalogId, { main: key }),
      remove: (key) => {
        const before = snap();
        if (isLicensed(key)) st().setCatalogCover(catalogId, { hidden: [...(cover?.hidden ?? []), key], main: cover?.main === key ? undefined : cover?.main });
        else {
          st().setCatalogPhotos(catalogId, before.photos.filter((u) => u !== key));
          if (cover?.main === key) st().setCatalogCover(catalogId, { main: undefined });
        }
        return restore(before);
      },
      showHidden: () => st().setCatalogCover(catalogId, { hidden: [] }),
    };
  }, [catalogId, photos, cover]);
}

/** Main photo of a catalog cigar for its cards: `photoUri` (user photo) or `image` (licensed asset). */
export function useCatalogCover(catalogId?: string): { photoUri?: string; image?: number } {
  const photos = useStore((s) => (catalogId ? s.catalogPhotos?.[catalogId] : undefined)) ?? NONE;
  const cover = useStore((s) => (catalogId ? s.catalogCover?.[catalogId] : undefined));
  return useMemo(() => {
    if (!catalogId) return {};
    return srcToCover(catalogImages(catalogId, photos, cover?.main, cover?.hidden)[0]);
  }, [catalogId, photos, cover]);
}

function srcToCover(im?: HeroImage): { photoUri?: string; image?: number } {
  if (!im) return {};
  return typeof im.src === 'number' ? { image: im.src } : { photoUri: im.src.uri };
}

// ─── Cave item ────────────────────────────────────────────────────────────────

function itemImages(item: CollectionItem) {
  const lic = licensedOf(item.catalogId).filter((x) => !item.hiddenPhotos?.includes(x.key));
  const user = userOf([...(item.photoUri ? [item.photoUri] : []), ...(item.photos ?? [])]);
  // Own photos first (the cave is the user's), licensed main only when there is no photoUri.
  return item.photoUri ? [...user, ...lic] : mainFirst([...lic, ...user], item.mainPhoto);
}

/** Main photo of a cave item for its cards (same as its hero). */
export function itemCover(item: CollectionItem): { photoUri?: string; image?: number } {
  return srcToCover(itemImages(item)[0]);
}

export function useItemGallery(item: CollectionItem | undefined): PhotoGallery {
  const updateItem = useStore((s) => s.updateItem);
  return useMemo(() => {
    const noop = () => () => {};
    if (!item) return { images: [], userPhotoCount: 0, hiddenCount: 0, add: () => {}, replace: () => {}, makeMain: () => {}, remove: noop, showHidden: () => {} };
    const live = () => useStore.getState().items.find((i) => i.id === item.id) ?? item;
    const fields = (i: CollectionItem) => ({ photoUri: i.photoUri, photos: i.photos, mainPhoto: i.mainPhoto, hiddenPhotos: i.hiddenPhotos });
    const images = itemImages(item);
    const mainKey = images[0]?.key;
    return {
      images,
      userPhotoCount: Number(!!item.photoUri) + (item.photos?.length ?? 0),
      hiddenCount: item.hiddenPhotos?.length ?? 0,
      add: (uris) => {
        if (!uris.length) return;
        const i = live();
        const current = [...(i.photoUri ? [i.photoUri] : []), ...(i.photos ?? [])];
        const remaining = Math.max(0, MAX_USER_PHOTOS - current.length);
        const added = uris.filter((uri) => !current.includes(uri)).slice(0, remaining);
        if (!added.length) return;
        if (i.photoUri) updateItem(i.id, { photos: [...(i.photos ?? []), ...added] });
        else updateItem(i.id, { photoUri: added[0], photos: [...(i.photos ?? []), ...added.slice(1)], mainPhoto: undefined });
      },
      replace: (key, uri) => {
        const i = live();
        if (isLicensed(key)) {
          if (Number(!!i.photoUri) + (i.photos?.length ?? 0) >= MAX_USER_PHOTOS) return;
          const hidden = [...(i.hiddenPhotos ?? []), key];
          if (key === mainKey && !i.photoUri) updateItem(i.id, { photoUri: uri, mainPhoto: undefined, hiddenPhotos: hidden });
          else updateItem(i.id, { photos: [uri, ...(i.photos ?? [])], hiddenPhotos: hidden });
        } else if (key === i.photoUri) updateItem(i.id, { photoUri: uri });
        else updateItem(i.id, { photos: (i.photos ?? []).map((u) => (u === key ? uri : u)) });
      },
      makeMain: (key) => {
        const i = live();
        const rest = (i.photos ?? []).filter((u) => u !== key);
        const others = i.photoUri && i.photoUri !== key ? [i.photoUri, ...rest] : rest;
        if (isLicensed(key)) updateItem(i.id, { photoUri: undefined, photos: others, mainPhoto: key });
        else updateItem(i.id, { photoUri: key, photos: others, mainPhoto: undefined });
      },
      remove: (key) => {
        const i = live();
        const before = fields(i);
        if (isLicensed(key)) updateItem(i.id, { hiddenPhotos: [...(i.hiddenPhotos ?? []), key], mainPhoto: i.mainPhoto === key ? undefined : i.mainPhoto });
        else if (key === i.photoUri) {
          const rest = i.photos ?? [];
          updateItem(i.id, { photoUri: rest[0], photos: rest.slice(1) });
        } else updateItem(i.id, { photos: (i.photos ?? []).filter((u) => u !== key) });
        return () => updateItem(item.id, before);
      },
      showHidden: () => updateItem(live().id, { hiddenPhotos: undefined }),
    };
  }, [item, updateItem]);
}
