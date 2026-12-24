/** Reasons offered by the « + » stock-in sheet (kept dependency-free: used by moveTitle too). */
import type { IconGlyph } from '@/components/icons';
import { colors } from '@/theme';
import type { StockInReason } from '@/types';

export const STOCK_IN_REASONS: Record<StockInReason, { icon: IconGlyph; label: string; sub: string; tint: string }> = {
  bought: { icon: 'wallet', label: 'Achat', sub: 'Acheté en boutique ou en ligne', tint: colors.success },
  gift: { icon: 'gift', label: 'Cadeau reçu', sub: 'Offert par quelqu’un', tint: colors.gold },
  trade: { icon: 'arrow', label: 'Échange', sub: 'Contre un autre cigare', tint: colors.gold },
  correction: { icon: 'sliders', label: 'Retour / correction', sub: 'Inventaire, cigare retrouvé…', tint: colors.textMuted },
  other: { icon: 'dots', label: 'Autre', sub: 'Une autre raison', tint: colors.textMuted },
};

export const STOCK_IN_ORDER: StockInReason[] = ['bought', 'gift', 'trade', 'correction', 'other'];

/** "Acheté chez La Casa" / "Cadeau de Marc" / "Échange avec Paul" (label part of a move title). */
export function stockInLabel(reason: StockInReason | undefined, m: { shop?: string; from?: string }) {
  switch (reason) {
    case 'bought':
      return m.shop ? `Acheté chez ${m.shop}` : 'Achat';
    case 'gift':
      return m.from ? `Cadeau de ${m.from}` : 'Cadeau reçu';
    case 'trade':
      return m.from ? `Échange avec ${m.from}` : 'Échange';
    case 'correction':
      return 'Correction d’inventaire';
    case 'other':
      return 'Ajouté';
    default:
      return 'Ajouté';
  }
}
