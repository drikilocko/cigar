import { DiscoverView } from '@/components/discover/browser';

/**
 * Pushed catalogue results (/browse?flavor=Cacao…), opened by browse() from a cigar page,
 * a guide or a tool. Back returns there; the Découvrir tab keeps its own search.
 */
export default function BrowseResults() {
  return <DiscoverView mode="results" />;
}
