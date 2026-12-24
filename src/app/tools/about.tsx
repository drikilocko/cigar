import { router, useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { backOr } from '@/components/discover';
import { Card, Screen, Segmented, T, TopBar } from '@/components/ui';
import { CATALOG } from '@/data/catalog';
import { colors, spacing } from '@/theme';

type Tab = 'about' | 'terms' | 'privacy';
const TABS: { key: Tab; label: string }[] = [
  { key: 'about', label: 'À propos' },
  { key: 'terms', label: 'Conditions' },
  { key: 'privacy', label: 'Vie privée' },
];

const CONTENT: Record<Tab, { title: string; blocks: { h: string; p: string }[] }> = {
  about: {
    title: 'Sea Cave',
    blocks: [
      { h: 'Votre cave, simplement', p: 'Sea Cave vous aide à gérer votre cave à cigares, noter vos dégustations et découvrir de nouveaux cigares adaptés à vos goûts.' },
      { h: 'Le catalogue', p: `${CATALOG.length} cigares de référence avec leurs caractéristiques, des prix indicatifs et des notes de la communauté, données à titre informatif.` },
      { h: 'Avec modération', p: 'Fumer nuit gravement à votre santé et à celle de votre entourage. Sea Cave s’adresse exclusivement aux adultes majeurs.' },
    ],
  },
  terms: {
    title: 'Conditions d’utilisation',
    blocks: [
      { h: 'Usage', p: 'Sea Cave est réservée aux personnes majeures selon la loi de leur pays. Vous utilisez l’application sous votre propre responsabilité.' },
      { h: 'Informations', p: 'Les prix, notes, durées et recommandations sont indicatifs. Ils peuvent varier selon le pays, le revendeur et l’année de production.' },
      { h: 'Vos contenus', p: 'Vos notes, photos et dégustations vous appartiennent. Vous pouvez les supprimer à tout moment depuis l’application.' },
    ],
  },
  privacy: {
    title: 'Confidentialité',
    blocks: [
      { h: 'Vos données restent sur l’appareil', p: 'Votre cave, vos dégustations, vos listes et vos réglages sont enregistrés localement sur votre téléphone. Pas de compte, pas de serveur Sea Cave.' },
      { h: 'Localisation', p: 'La position n’est utilisée qu’au moment où vous notez une dégustation, et seulement si vous l’avez activée dans les réglages. Elle sert à retrouver où vous avez fumé. Sur la version web, les coordonnées sont envoyées au service gratuit OpenStreetMap pour obtenir le nom du lieu.' },
      { h: 'Scan par IA', p: 'Lorsque vous scannez une bague, la photo est envoyée au service d’IA pour l’identifier, puis n’est pas conservée par Sea Cave. Sans scan, aucune image ne quitte l’appareil.' },
      { h: 'Vos droits', p: 'Supprimer l’application ou utiliser « Tout effacer » dans les réglages efface tout ce qui a été enregistré.' },
    ],
  },
};

export default function About() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const current: Tab = tab === 'terms' || tab === 'privacy' ? tab : 'about';
  const c = CONTENT[current];
  // "Confidentialité" doesn't fit a third of a 320–399 px segmented control.
  const narrow = useWindowDimensions().width < 400;
  const tabs = narrow ? TABS.map((t) => (t.key === 'privacy' ? { ...t, label: 'Vie privée' } : t)) : TABS;
  return (
    <Screen header={<TopBar title="Informations" onBack={backOr('/tools')} />}>
      <View style={{ marginTop: spacing.md }}>
        <Segmented options={tabs} value={current} onChange={(k) => router.setParams({ tab: k })} />
      </View>
      <T variant="h1" style={{ marginTop: spacing.xl, marginBottom: spacing.md }}>{c.title}</T>
      <View style={{ gap: spacing.sm }}>
        {c.blocks.map((b) => (
          <Card key={b.h} style={{ gap: 6 }}>
            <T variant="label">{b.h}</T>
            <T variant="body" style={{ color: colors.textMuted }}>{b.p}</T>
          </Card>
        ))}
      </View>
      {current === 'about' && (
        <T variant="small" style={{ textAlign: 'center', marginTop: spacing.xl }}>Version 1.0</T>
      )}
    </Screen>
  );
}
