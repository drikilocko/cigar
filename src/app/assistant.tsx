import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, Screen, T, TopBar, tap } from '@/components/ui';
import { ask, type AssistantError, type ChatMsg } from '@/lib/assistant';
import { colors, fonts, radius, spacing } from '@/theme';

const IDEAS = ['Que fumer ce soir ?', 'Quel accord avec un Maduro ?', 'Que racheter pour ma cave ?', 'Mon humidor est à 60 %, que faire ?'];

const ERR: Record<AssistantError, string> = {
  no_key: 'L’assistant n’est pas encore activé : ajoutez OPENAI_API_KEY côté serveur.',
  offline: 'Assistant injoignable. Vérifiez votre connexion puis réessayez.',
  rate_limited: 'Trop de questions d’un coup. Patientez quelques secondes.',
  failed: 'La réponse a échoué. Réessayez.',
};

/** Cigar sommelier chat (OpenAI, through the Sea Cave server). It knows the user's cave. */
export default function Assistant() {
  const insets = useSafeAreaInsets();
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AssistantError | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [msgs, busy]);

  const send = async (q: string) => {
    const content = q.trim();
    if (!content || busy) return;
    tap();
    const next: ChatMsg[] = [...msgs, { role: 'user', content }];
    setMsgs(next);
    setText('');
    setError(null);
    setBusy(true);
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    const r = await ask(next, ctrl.signal);
    if (ctrl.signal.aborted) return;
    setBusy(false);
    if (r.ok) setMsgs([...next, { role: 'assistant', content: r.reply }]);
    else setError(r.error);
  };

  const composer = (
    <View style={[styles.composerWrap, { paddingBottom: insets.bottom + spacing.md }]}>
      <View style={styles.composer}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Posez votre question…"
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          multiline
          onKeyPress={(e) => {
            const ne = e.nativeEvent as unknown as { key: string; shiftKey?: boolean };
            if (ne.key === 'Enter' && !ne.shiftKey) {
              (e as unknown as { preventDefault?: () => void }).preventDefault?.();
              void send(text);
            }
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Envoyer"
          disabled={!text.trim() || busy}
          onPress={() => send(text)}
          style={[styles.send, (!text.trim() || busy) && { opacity: 0.4 }]}>
          <Ionicons name="arrow-up" size={20} color="#1A120B" />
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen header={<TopBar title="Assistant" />} scrollRef={scroll} overlay={composer} contentStyle={{ paddingBottom: 140 }}>
        {msgs.length === 0 && (
          <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
            <T variant="h2">Votre sommelier cigare</T>
            <T variant="bodyMuted">Il connaît votre cave. Demandez-lui un conseil, un accord ou quoi racheter.</T>
            <View style={styles.ideas}>
              {IDEAS.map((q) => (
                <Chip key={q} label={q} onPress={() => send(q)} />
              ))}
            </View>
          </View>
        )}
        <View style={{ gap: spacing.md }}>
          {msgs.map((m, i) => (
            <View key={i} style={[styles.bubble, m.role === 'user' ? styles.user : styles.bot]}>
              <Text style={[styles.msg, m.role === 'user' && { color: '#1A120B' }]} selectable>{m.content}</Text>
            </View>
          ))}
          {busy && (
            <View style={[styles.bubble, styles.bot, { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }]}>
              <ActivityIndicator size="small" color={colors.gold} />
              <Text style={styles.msg}>Réflexion…</Text>
            </View>
          )}
          {error && <T variant="small" style={{ color: colors.ember, textAlign: 'center' }}>{ERR[error]}</T>}
        </View>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  bubble: { maxWidth: '86%', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: 20, borderCurve: 'continuous' },
  user: { alignSelf: 'flex-end', backgroundColor: colors.gold, borderBottomRightRadius: 6 },
  bot: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 6 },
  msg: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.text },
  composerWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, backgroundColor: 'rgba(0,0,0,0.85)' },
  composer: {
    flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: 6, paddingLeft: spacing.lg,
    borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface, maxWidth: 820, width: '100%', alignSelf: 'center',
  },
  input: { flex: 1, minWidth: 0, maxHeight: 120, paddingVertical: 10, color: colors.text, fontFamily: fonts.medium, fontSize: 16 },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
});
