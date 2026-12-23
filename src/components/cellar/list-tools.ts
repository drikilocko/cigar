import { useCallback, useEffect, useRef, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/**
 * Helpers for long lists rendered inside <Screen> (a plain ScrollView, so the StickyBar can pin):
 * - progressive rendering: only `limit` rows are mounted, more are added when nearing the end;
 * - "jump to results": when a filter/sort/search changes while the user is deep in the list,
 *   scroll back so the first result sits right under the pinned bar (no manual scroll-up).
 */
export function useStickyList(total: number, resetKey: string, step = 24) {
  const [limit, setLimit] = useState(step);
  const scrollRef = useRef<{ scrollTo: (o: { y: number; animated?: boolean }) => void }>(null);
  const barY = useRef(0);
  const scrollY = useRef(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setLimit(step);
    // Only move if the bar is already pinned (user scrolled past it): keeps the results in view.
    if (scrollY.current > barY.current + 1) scrollRef.current?.scrollTo({ y: barY.current, animated: false });
  }, [resetKey, step]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
      scrollY.current = contentOffset.y;
      if (contentOffset.y + layoutMeasurement.height > contentSize.height - 900) {
        setLimit((l) => (l < total ? l + step : l));
      }
    },
    [total, step],
  );

  /** Attach to the block right above the StickyBar (the part that scrolls away). */
  const onHeadLayout = useCallback((e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    barY.current = y + height;
  }, []);

  return {
    limit,
    /** Spread on <Screen>: forwards the ref + scroll handler to its ScrollView. */
    screenProps: { ref: scrollRef, onScroll, scrollEventThrottle: 100 } as object,
    onHeadLayout,
  };
}
