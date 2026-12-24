import { DiscoverView } from '@/components/discover/browser';

/** Découvrir tab: home rails, search, filters (criteria kept in the URL and « Récemment »). */
export default function Discover() {
  return <DiscoverView mode="tab" />;
}
