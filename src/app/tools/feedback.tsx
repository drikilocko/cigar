import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { backOr } from '@/components/discover';
import { Button, Chip, Screen, SectionHeader, T, TopBar } from '@/components/ui';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';

/** Recipient for feedback e-mails. Empty = the user's mail app opens with "To" to fill in. */
export const FEEDBACK_EMAIL = '';

const SUBJECTS = ['Suggestion', 'Bug', 'Catalogue', 'Autre'] as const;

export default function Feedback() {
  const userName = useStore((s) => s.settings.userName);
  const [name, setName] = useState(userName ?? '');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState<(typeof SUBJECTS)[number]>('Suggestion');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const canSend = message.trim().length >= 5 && emailOk;

  const send = () => {
    const body = `${message.trim()}\n\n— ${name.trim() || 'Anonyme'}${email.trim() ? ` <${email.trim()}>` : ''}`;
    const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(`[Vitola] ${subject}`)}&body=${encodeURIComponent(body)}`;
    Linking.openURL(url).catch(() => undefined);
    setSent(true);
  };

  if (sent) {
    return (
      <Screen header={<TopBar title="Feedback" onBack={backOr('/tools')} />}>
        <View style={styles.done}>
          <View style={styles.doneIcon}>
            <Ionicons name="checkmark" size={34} color={colors.onGold} />
          </View>
          <T variant="h1" style={{ textAlign: 'center' }}>Merci !</T>
          <T variant="bodyMuted" style={{ textAlign: 'center' }}>
            Votre message s’est ouvert dans votre messagerie : il ne reste qu’à l’envoyer. Chaque retour nous aide à améliorer Vitola.
          </T>
          <Button label="Retour aux outils" icon="arrow-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/tools'))} style={{ alignSelf: 'stretch', marginTop: spacing.lg }} />
          <Button label="Écrire un autre message" variant="ghost" onPress={() => { setMessage(''); setSent(false); }} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen header={<TopBar title="Feedback" onBack={backOr('/tools')} />}>
      <View style={{ gap: 4, marginTop: spacing.md }}>
        <T variant="h1">Votre avis compte</T>
        <T variant="bodyMuted">Une idée, un bug, un cigare manquant ? Dites-le-nous.</T>
      </View>

      <SectionHeader title="Sujet" />
      <View style={styles.wrap}>
        {SUBJECTS.map((s) => (
          <Chip key={s} label={s} selected={subject === s} onPress={() => setSubject(s)} />
        ))}
      </View>

      <SectionHeader title="Message" />
      <Field
        value={message}
        onChangeText={setMessage}
        placeholder="Votre message…"
        multiline
        style={{ minHeight: 140, textAlignVertical: 'top', paddingTop: 14 }}
        accessibilityLabel="Message"
      />

      <SectionHeader title="Vous (facultatif)" />
      <View style={{ gap: spacing.sm }}>
        <Field value={name} onChangeText={setName} placeholder="Nom" accessibilityLabel="Nom" autoComplete="name" />
        <Field
          value={email}
          onChangeText={setEmail}
          placeholder="E-mail pour vous répondre"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          accessibilityLabel="E-mail"
        />
        {!emailOk && <T variant="small" style={{ color: colors.danger }}>Adresse e-mail invalide.</T>}
      </View>

      <Button label="Envoyer" icon="send" size="lg" disabled={!canSend} onPress={send} style={{ marginTop: spacing.xl }} />
      {!canSend && message.trim().length < 5 && (
        <T variant="small" style={{ textAlign: 'center', marginTop: spacing.sm }}>Écrivez quelques mots pour activer l’envoi.</T>
      )}
    </Screen>
  );
}

function Field({ style, ...p }: TextInputProps) {
  return <TextInput placeholderTextColor={colors.textFaint} {...p} style={[styles.input, style]} />;
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: {
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.text,
    outlineStyle: 'none',
  } as object,
  done: { alignItems: 'center', gap: spacing.md, marginTop: spacing.xxxl },
  doneIcon: { width: 72, height: 72, borderRadius: 36, borderCurve: 'continuous', backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
});
