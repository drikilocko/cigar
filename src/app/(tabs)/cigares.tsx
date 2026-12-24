import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useDeferredValue, useEffect } from 'react';

import { CaveView } from '@/components/cellar/cave-view';
import { CigaresHead, isCigaresView, type CigaresView } from '@/components/cigares/shared';
import { holdReveals } from '@/components/ui/reveal';
import { DiscoverView } from '@/components/discover/browser';
import { useStore } from '@/store';

/**
 * Cigares tab = Ma cave + Explorer (the catalogue) on one page. A glass segmented control
 * switches between them; the search bar and its text are shared, and a typed search shows
 * « Dans ma cave » then « Catalogue » results in either segment.
 * `?view=cave|explore` selects the segment (deep links /cellar and /discover land here).
 */
export default function Cigares() {
  const params = useLocalSearchParams<{ view?: string }>();
  const stored = useStore((s) => s.settings.cigaresView);
  const hasItems = useStore((s) => s.items.length > 0);
  const updateSettings = useStore((s) => s.updateSettings);
  const view: CigaresView = isCigaresView(params.view) ? params.view : stored ?? (hasItems ? 'cave' : 'explore');

  // A deep link (/cellar, /discover, ?view=…) also becomes the remembered choice.
  useEffect(() => {
    if (isCigaresView(params.view) && params.view !== useStore.getState().settings.cigaresView) updateSettings({ cigaresView: params.view });
  }, [params.view, updateSettings]);

  const setView = useCallback(
    (v: CigaresView) => {
      holdReveals();
      updateSettings({ cigaresView: v });
      router.setParams({ view: v });
    },
    [updateSettings],
  );

  // The segmented control flips at once; mounting the other segment (a whole grid) follows at
  // low priority, so the tap answers immediately even on slow phones.
  const shown = useDeferredValue(view);
  const head = <CigaresHead view={view} onView={setView} />;
  if (shown === 'cave') return <CaveView head={head} onExplore={() => setView('explore')} />;
  return <DiscoverView mode="tab" head={head} onSeeCave={() => setView('cave')} />;
}
