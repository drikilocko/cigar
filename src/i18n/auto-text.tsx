/**
 * Automatic translation of the UI.
 *
 * `Text`, `TextInput` and `Alert` as seen by the app's code (src/lib/rn.ts re-exports them in
 * place of react-native's): when the language is English, string children are translated —
 * adjacent string / number fragments are joined first, so `Bonjour {name}` (2 fragments for
 * React) is looked up as one sentence — and so are accessibilityLabel / placeholder / Alert
 * texts. French renders the real component untouched (no extra work).
 *
 * This file must import the REAL react-native (metro.config.js excludes it from the redirect).
 */
import { createElement, forwardRef, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import {
  Alert as RNAlert,
  Text as RNText,
  TextInput as RNTextInput,
  type AlertButton,
  type AlertOptions,
  type TextInputProps,
  type TextProps,
} from 'react-native';

import { translateText } from './engine';
import { getLang, useLang } from './lang';

const tr = (s: unknown) => (typeof s === 'string' ? translateText(s) : s);

/** Translate a free text in the current language (re-renders on language change). */
export function useTranslated(s: string): string {
  const lang = useLang();
  return lang === 'en' ? translateText(s) : s;
}

type Out = { nodes: ReactNode[]; changed: boolean };

function translateNodes(children: ReactNode): Out {
  const items = Array.isArray(children) ? (children as ReactNode[]) : [children];
  const nodes: ReactNode[] = [];
  let changed = false;
  let run: ReactNode[] = [];
  let runHasText = false;
  const flush = () => {
    if (!run.length) return;
    if (runHasText) {
      const joined = run.map((r) => (typeof r === 'string' || typeof r === 'number' ? String(r) : '')).join('');
      const t = translateText(joined);
      if (t !== joined) {
        nodes.push(t);
        changed = true;
      } else nodes.push(...run);
    } else nodes.push(...run);
    run = [];
    runHasText = false;
  };
  const visit = (c: ReactNode) => {
    if (typeof c === 'string') {
      run.push(c);
      runHasText = true;
    } else if (typeof c === 'number' || c === null || c === undefined || typeof c === 'boolean') {
      run.push(c);
    } else if (Array.isArray(c)) {
      c.forEach(visit);
    } else if (isValidElement(c) && c.type === Fragment) {
      flush();
      const inner = translateNodes((c as ReactElement<{ children?: ReactNode }>).props.children);
      if (inner.changed) {
        changed = true;
        nodes.push(createElement(Fragment, { key: c.key }, ...inner.nodes));
      } else nodes.push(c);
    } else {
      flush();
      nodes.push(c);
    }
  };
  items.forEach(visit);
  flush();
  return { nodes, changed };
}

// Props are handled loosely here: the app's code is typed against the real react-native.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyProps = Record<string, any>;

export const Text = forwardRef<unknown, AnyProps>(function Text(props, ref) {
  const lang = useLang();
  if (lang === 'fr') return createElement(RNText, { ...props, ref } as TextProps);
  const p: AnyProps = { ...props, ref };
  if (typeof p.accessibilityLabel === 'string') p.accessibilityLabel = translateText(p.accessibilityLabel);
  if (typeof p['aria-label'] === 'string') p['aria-label'] = translateText(p['aria-label']);
  const children = props.children as ReactNode;
  if (typeof children === 'string') {
    p.children = translateText(children);
    return createElement(RNText, p as TextProps);
  }
  if (children === null || children === undefined || typeof children === 'number') return createElement(RNText, p as TextProps);
  const { nodes, changed } = translateNodes(children);
  if (!changed) return createElement(RNText, p as TextProps);
  delete p.children;
  // Spread as static children: no key warnings for the rebuilt list.
  return createElement(RNText, p as TextProps, ...nodes);
}) as unknown as typeof RNText;

export const TextInput = forwardRef<unknown, AnyProps>(function TextInput(props, ref) {
  const lang = useLang();
  if (lang === 'fr' || (props.placeholder === undefined && props.accessibilityLabel === undefined))
    return createElement(RNTextInput, { ...props, ref } as TextInputProps);
  return createElement(RNTextInput, {
    ...props,
    ref,
    placeholder: tr(props.placeholder),
    accessibilityLabel: tr(props.accessibilityLabel),
  } as TextInputProps);
}) as unknown as typeof RNTextInput;
// Keep the static API (TextInput.State.currentlyFocusedInput()…).
Object.assign(TextInput, { State: (RNTextInput as unknown as { State?: unknown }).State });

/** Alert with translated title / message / buttons. */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions) {
    if (getLang() === 'fr') return RNAlert.alert(title, message, buttons, options);
    return RNAlert.alert(
      translateText(title),
      message === undefined ? undefined : translateText(message),
      buttons?.map((b) => ({ ...b, text: tr(b.text) as string | undefined })),
      options,
    );
  },
  prompt: (...args: Parameters<typeof RNAlert.prompt>) => RNAlert.prompt(...args),
} as unknown as typeof RNAlert;

/** Wraps a component so its accessibilityLabel / aria-label is translated (Pressable). */
export function withTranslatedLabel<C>(Component: C): C {
  const Wrapped = forwardRef<unknown, AnyProps>(function Translated(props, ref) {
    const lang = useLang();
    const a = props.accessibilityLabel;
    const b = props['aria-label'];
    if (lang === 'fr' || (typeof a !== 'string' && typeof b !== 'string'))
      return createElement(Component as never, { ...props, ref });
    return createElement(Component as never, {
      ...props,
      ref,
      ...(typeof a === 'string' && { accessibilityLabel: translateText(a) }),
      ...(typeof b === 'string' && { 'aria-label': translateText(b) }),
    });
  });
  return Wrapped as unknown as C;
}
