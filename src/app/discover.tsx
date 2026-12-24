import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { setCigaresQuery } from '@/components/cigares/shared';

/** Old « Découvrir » tab URL: lands on Cigares › Explorer, search / filters kept. */
export default function DiscoverRedirect() {
  const params = useLocalSearchParams<Record<string, string>>();
  const q = typeof params.q === 'string' ? params.q : '';
  // An explicit link carries its own search text (none = start clean).
  useEffect(() => setCigaresQuery(q), [q]);
  return <Redirect href={{ pathname: '/cigares', params: { ...params, view: 'explore' } }} />;
}
