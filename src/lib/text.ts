/** Accent- and case-insensitive form for search ("Padrón" → "padron"). */
export function fold(s: string) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
