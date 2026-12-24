import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useState } from 'react';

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
  // A tap on the segmented control is shown at once (local state); the remembered choice and the
  // URL follow once the new segment is on screen: both re-render big trees (Accueil reads the
  // settings, setParams re-renders the navigators), which made the tap wait ~350 ms at 6x CPU.
  const [picked, setPicked] = useState<{ v: CigaresView; from: string | undefined } | null>(null);
  const urlView: CigaresView = isCigaresView(params.view) ? params.view : stored ?? (hasItems ? 'cave' : 'explore');
  // A later URL change (deep link, history) wins over the tap.
  const view: CigaresView = picked && picked.from === params.view ? picked.v : urlView;

  // A deep link (/cellar, /discover, ?view=…) also becomes the remembered choice.
  useEffect(() => {
    if (isCigaresView(params.view) && params.view !== useStore.getState().settings.cigaresView) updateSettings({ cigaresView: params.view });
  }, [params.view, updateSettings]);

  const setView = useCallback(
    (v: CigaresView) => {
      // The other segment mounts in place (no re-reveal); the window covers the deferred mount
      // on slow phones too.
      holdReveals(1500);
      setPicked({ v, from: params.view });
    },
    [params.view],
  );

  // The segment the user sees: the switch flips at once; mounting the other segment (a whole
  // grid) follows at low priority, so the tap answers immediately even on slow phones.
  const shown = useDeferredValue(view);
  useEffect(() => {
    if (!picked || shown !== picked.v || picked.from !== params.view) return;
    updateSettings({ cigaresView: picked.v });
    if (params.view !== picked.v) router.setParams({ view: picked.v });
  }, [picked, shown, params.view, updateSettings]);

  const head = <CigaresHead view={view} onView={setView} />;
  if (shown === 'cave') return <CaveView head={head} onExplore={() => setView('explore')} />;
  return <DiscoverView mode="tab" head={head} onSeeCave={() => setView('cave')} />;
}
