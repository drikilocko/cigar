import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Alert, Platform, Pressable, Share, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Banner, Button, Card, Chip, Row, Screen, SectionHeader, T, TopBar } from '@/components/ui';
import { useStockAlerts } from '@/lib/alerts';
import { useIsDesktop } from '@/lib/layout';
import { pickAvatar } from '@/lib/avatar';
import { LocationStatus } from '@/components/location/location-status';
import { getInstallState, onInstallStateChange, promptInstall, type InstallState } from '@/lib/pwa';
import { deviceLang, tr } from '@/i18n';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { Settings } from '@/types';

/** PC: a readable settings column (labels and their toggles stay close, like macOS System Settings). */
const READABLE = { maxWidth: 760, alignSelf: 'center' as const };

const CURRENCIES: Settings['currency'][] = ['EUR', 'USD', 'XOF', 'CAD', 'GBP'];
const LANGS = [
  { key: 'fr', label: 'Français' },
  { key: 'en', label: 'English' },
] as const;

function confirm(title: string, body: string, cta: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${tr(title)}\n\n${tr(body)}`)) onOk();
    return;
  }
  Alert.alert(title, body, [
    { text: 'Annuler', style: 'cancel' },
    { text: cta, style: 'destructive', onPress: onOk },
  ]);
}

export default function SettingsScreen() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const loadDemo = useStore((s) => s.loadDemo);
  const resetAll = useStore((s) => s.resetAll);
  const [name, setName] = useState(settings.userName ?? '');
  const [flash, setFlash] = useState<string | null>(null);
  const { triggered } = useStockAlerts();
  // 320–359 px: the pill shows only the count so the label never ellipsizes.
  const narrow = useWindowDimensions().width < 360;
  const threshold = settings.defaultAlertThreshold ?? 2;
  const setThreshold = (n: number) => updateSettings({ defaultAlertThreshold: Math.max(0, Math.min(20, n)) });

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2600);
    return () => clearTimeout(t);
  }, [flash]);

  const exportData = async () => {
    const { humidors, readings, items, logs, lists, settings: st } = useStore.getState();
    const json = JSON.stringify(
      { app: 'vitola', version: 1, exportedAt: new Date().toISOString(), humidors, readings, items, logs, lists, settings: st },
      null,
      2,
    );
    if (Platform.OS === 'web') {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sea-cave-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFlash('Export téléchargé.');
      return;
    }
    try {
      await Share.share({ title: 'Export Sea Cave', message: json });
    } catch {
      setFlash("L'export a échoué.");
    }
  };

  const desktop = useIsDesktop();
  return (
    <Screen header={<TopBar title="Réglages" />} contentStyle={desktop ? READABLE : undefined}>
      {flash && <Banner icon="checkmark-circle" tone="success" text={flash} />}

      <SectionHeader title="Profil" />
      <Card>
        <View style={styles.profileRow}>
          <Avatar size={64} />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Pressable
              accessibilityRole="button"
              onPress={async () => {
                const uri = await pickAvatar();
                if (uri) updateSettings({ avatarUri: uri });
              }}
              style={({ pressed }) => [styles.profileBtn, pressed && { opacity: 0.7 }]}>
              <Text style={styles.profileBtnText}>{settings.avatarUri ? 'Changer la photo' : 'Ajouter une photo'}</Text>
            </Pressable>
            {settings.avatarUri && (
              <Pressable accessibilityRole="button" onPress={() => updateSettings({ avatarUri: undefined })} hitSlop={6}>
                <Text style={styles.profileRemove}>Retirer la photo</Text>
              </Pressable>
            )}
          </View>
        </View>
        <T variant="caption" style={{ marginBottom: spacing.sm, marginTop: spacing.lg }}>Prénom</T>
        <TextInput
          value={name}
          onChangeText={(v) => {
            setName(v);
            updateSettings({ userName: v.trim() || undefined });
          }}
          onSubmitEditing={() => updateSettings({ userName: name.trim() || undefined })}
          placeholder="Comment vous appeler ?"
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          returnKeyType="done"
          autoCapitalize="words"
        />
      </Card>

      <SectionHeader title="Préférences" />
      <Card>
        <T variant="caption" style={{ marginBottom: spacing.md }}>Langue · Language</T>
        <View style={[styles.wrap, { marginBottom: spacing.lg }]}>
          {LANGS.map((l) => (
            <Chip key={l.key} label={l.label} selected={(settings.language ?? deviceLang()) === l.key} onPress={() => updateSettings({ language: l.key })} />
          ))}
        </View>
        <T variant="caption" style={{ marginBottom: spacing.md }}>Devise</T>
        <View style={styles.wrap}>
          {CURRENCIES.map((c) => (
            <Chip key={c} label={c} selected={settings.currency === c} onPress={() => updateSettings({ currency: c })} />
          ))}
        </View>
        <View style={styles.switchRow}>
          <Ionicons name="location-outline" size={20} color={colors.gold} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.switchLabel}>Enregistrer le lieu des dégustations</Text>
          </View>
          <Switch
            value={settings.saveLocation}
            onValueChange={(v) => updateSettings({ saveLocation: v })}
            trackColor={{ false: colors.surfaceHigh, true: colors.goldDeep }}
            thumbColor={settings.saveLocation ? colors.gold : colors.textMuted}
            // react-native-web ignores thumbColor when on (falls back to Material teal).
            {...(Platform.OS === 'web' ? ({ activeThumbColor: colors.gold, activeTrackColor: colors.goldDeep } as object) : {})}
            accessibilityLabel="Enregistrer le lieu des dégustations"
          />
        </View>
        {settings.saveLocation && <LocationStatus />}
      </Card>

      <SectionHeader title="Alertes de stock" />
      <Card>
        <View style={styles.stepRow}>
          <Ionicons name="notifications-outline" size={20} color={colors.gold} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.switchLabel}>Seuil par défaut</Text>
          </View>
          <View style={styles.stepper}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Diminuer le seuil"
              disabled={threshold <= 0}
              hitSlop={6}
              onPress={() => setThreshold(threshold - 1)}
              style={({ pressed }) => [styles.stepBtn, (threshold <= 0 || pressed) && { opacity: 0.4 }]}>
              <Ionicons name="remove" size={18} color={colors.text} />
            </Pressable>
            <Text style={styles.stepValue} accessibilityLabel={`Seuil : ${threshold}`}>{threshold}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Augmenter le seuil"
              disabled={threshold >= 20}
              hitSlop={6}
              onPress={() => setThreshold(threshold + 1)}
              style={({ pressed }) => [styles.stepBtn, (threshold >= 20 || pressed) && { opacity: 0.4 }]}>
              <Ionicons name="add" size={18} color={colors.text} />
            </Pressable>
          </View>
        </View>
        <View style={styles.switchRow}>
          <Ionicons name="flash-outline" size={20} color={colors.gold} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.switchLabel}>Alerte auto. sur chaque nouveau cigare</Text>
          </View>
          <Switch
            value={settings.autoStockAlerts ?? true}
            onValueChange={(v) => updateSettings({ autoStockAlerts: v })}
            trackColor={{ false: colors.surfaceHigh, true: colors.goldDeep }}
            thumbColor={(settings.autoStockAlerts ?? true) ? colors.gold : colors.textMuted}
            {...(Platform.OS === 'web' ? ({ activeThumbColor: colors.gold, activeTrackColor: colors.goldDeep } as object) : {})}
            accessibilityLabel="Alerte automatique pour chaque nouveau cigare"
          />
        </View>
      </Card>
      <Card padded={false} style={{ paddingHorizontal: spacing.lg, marginTop: spacing.sm }}>
        {/* Custom row: label stays on one line, count badge never shrinks (320 px). */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Gérer les alertes : ${triggered.length ? `${triggered.length} à traiter` : 'aucune'}`}
          onPress={() => router.push('/alerts')}
          style={({ pressed }) => [styles.alertRow, pressed && { opacity: 0.7 }]}>
          <Ionicons name="alert-circle-outline" size={19} color={colors.gold} />
          <Text style={styles.alertRowLabel} numberOfLines={1}>Gérer les alertes</Text>
          <View style={[styles.alertPill, triggered.length > 0 && { backgroundColor: colors.ember }]}>
            <Text style={[styles.alertPillText, triggered.length > 0 && { color: '#fff' }]} numberOfLines={1}>
              {triggered.length ? (narrow ? String(triggered.length) : `${triggered.length} à traiter`) : narrow ? '0' : 'Aucune'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
        </Pressable>
        <Row icon="heart-outline" label="Mes favoris" onPress={() => router.push('/favorites')} last />
      </Card>

      {Platform.OS === 'web' && <InstallCard />}

      <SectionHeader title="Données" />
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <Row icon="download-outline" label="Exporter en JSON" onPress={exportData} />
        <Row
          icon="sparkles-outline"
          label="Charger les exemples"
          onPress={() =>
            confirm('Charger les exemples ?', 'Vos données actuelles seront remplacées par une cave de démonstration.', 'Charger', () => {
              loadDemo();
              setFlash('Exemples chargés.');
            })
          }
        />
        <Row
          icon="trash-outline"
          label="Tout effacer"
          danger
          last
          onPress={() =>
            confirm('Tout effacer ?', 'Cave, humidors et journal seront supprimés de cet appareil. Action définitive.', 'Tout effacer', () => {
              resetAll();
              setName('');
              setFlash('Toutes les données ont été effacées.');
            })
          }
        />
      </Card>

      <SectionHeader title="À propos" />
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <Row icon="information-circle-outline" label="Version" value={Constants.expoConfig?.version ?? '1.0.0'} />
        <Row icon="construct-outline" label="Outils du cigare" onPress={() => router.push('/tools')} />
        <Row icon="book-outline" label="Guides du cigare" onPress={() => router.push('/guides')} last />
      </Card>
    </Screen>
  );
}

/** Web only: install the PWA (Android/desktop prompt, iOS instructions, or already installed). */
function InstallCard() {
  const tight = useWindowDimensions().width < 400;
  const [s, setS] = useState<InstallState>(() => getInstallState());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setS(getInstallState());
    return onInstallStateChange(setS);
  }, []);

  let body: ReactNode;
  if (s.isStandalone) {
    body = (
      <View style={styles.installRow}>
        <Ionicons name="checkmark-circle" size={22} color={colors.success} />
        <Text style={styles.switchLabel}>Déjà installée sur cet appareil</Text>
      </View>
    );
  } else if (s.canPrompt) {
    body = (
      <>
        <Button
          label={tight ? "Installer l'app" : "Installer l'application"}
          icon="download-outline"
          loading={busy}
          onPress={async () => {
            setBusy(true);
            await promptInstall();
            setBusy(false);
          }}
          style={{ marginTop: spacing.sm }}
        />
      </>
    );
  } else if (s.isIOS) {
    body = (
      <>
        <Step n={1} icon="share-outline" text="Touchez le bouton Partager" />
        <Step n={2} icon="add-circle-outline" text="Choisissez « Sur l'écran d'accueil »" />
        <Step n={3} icon="checkmark-circle-outline" text="Touchez « Ajouter »" />
      </>
    );
  } else {
    body = (
      <>
        <Step n={1} icon="ellipsis-vertical" text="Menu du navigateur" />
        <Step n={2} icon="download-outline" text="« Installer l'application » ou « Ajouter à l'écran d'accueil »" />
      </>
    );
  }

  return (
    <>
      <SectionHeader title="Installer l'application" />
      <Card style={{ gap: spacing.sm }}>
        <View style={styles.installRow}>
          <View style={styles.appIcon}>
            <Ionicons name="phone-portrait-outline" size={20} color={colors.onGold} />
          </View>
          <Text style={[styles.switchLabel, { flex: 1, minWidth: 0 }]}>Sea Cave sur votre écran d&apos;accueil</Text>
        </View>
        {body}
      </Card>
    </>
  );
}

function Step({ n, icon, text }: { n: number; icon: ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepNum}>
        <Text style={styles.stepNumText}>{n}</Text>
      </View>
      <Ionicons name={icon} size={18} color={colors.gold} />
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  profileBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 19,
    borderCurve: 'continuous',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  profileBtnText: { fontFamily: fonts.bold, fontSize: 13, color: colors.gold },
  profileRemove: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 14,
    minHeight: 50,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  alertRowLabel: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  alertPill: {
    flexShrink: 0,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,240,220,0.08)',
  },
  alertPillText: { fontFamily: fonts.bold, fontSize: 11, color: colors.textMuted },
  input: {
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.surfaceHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 40 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, borderCurve: 'continuous', backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 28, textAlign: 'center', fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  switchLabel: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  installRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xs },
  appIcon: { width: 40, height: 40, borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 6 },
  stepNum: { width: 24, height: 24, borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontFamily: fonts.bold, fontSize: 11, color: colors.gold },
  stepText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
});
