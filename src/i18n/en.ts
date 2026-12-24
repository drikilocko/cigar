/**
 * English dictionary, keyed by the French source text (the app is written in French).
 * Part A (app shell, home, journal, settings, tools, guides, onboarding, shared UI…) lives in
 * en-a.ts, part B (cigars, catalogue, cellar, discover, flows, data descriptions) in en-b.ts.
 * Keys may contain placeholders ({n} = a number, {x} = any text) — see engine.ts.
 */
import { enA } from './en-a';
import { enB } from './en-b';

export const en: Record<string, string> = { ...enA, ...enB };
