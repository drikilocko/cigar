import { Redirect, useLocalSearchParams } from 'expo-router';

/** Old « Ma cave » tab URL: lands on Cigares › Ma cave (`?tab=humidors` → the humidor list). */
export default function CellarRedirect() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  if (tab === 'humidors') return <Redirect href="/humidor" />;
  return <Redirect href={{ pathname: '/cigares', params: { view: 'cave' } }} />;
}
