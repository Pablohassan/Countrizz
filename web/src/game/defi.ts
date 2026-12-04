import type { KeyValueStorage } from './prefs';
import type { Round } from './rules';
import { MODES, type Lang, type Mode } from './types';
import { DEFI_MANCHES } from './machine';

/** Le défi du jour (spec 2026-12-04 §5) : même tirage pour tous ce jour-là, le mode change chaque jour. */
const deux = (n: number) => String(n).padStart(2, '0');
export const jourDe = (d: Date): string => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;

/** FNV-1a 32 bits du jour : la graine du tirage. */
export function graineDu(jour: string): number {
  let h = 0x811c9dc5;
  for (const ch of `countrizz:${jour}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

const JOUR_ZERO = Date.UTC(2026, 0, 1);
const numero = (jour: string) => {
  const [a, m, j] = jour.split('-').map(Number);
  return Math.round((Date.UTC(a!, m! - 1, j!) - JOUR_ZERO) / 86_400_000);
};
export const modeDu = (jour: string): Mode => MODES[((numero(jour) % 3) + 3) % 3]!;

/** Une case par manche : 🟩 bonne, 🟥 ratée, ⬜ non répondue (temps écoulé). */
export const casesDe = (rounds: readonly Round[]): string =>
  Array.from({ length: DEFI_MANCHES }, (_, i) => (rounds[i] ? (rounds[i]!.ok ? '🟩' : '🟥') : '⬜')).join('');

export interface ResultatDefi { jour: string; mode: Mode; score: number; bonnes: number; cases: string }

export function texteDefi(r: ResultatDefi, lang: Lang, nomMode: string): string {
  const [a, m, j] = r.jour.split('-').map(Number);
  const date = new Date(a!, m! - 1, j!).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'long' });
  const titre = lang === 'fr' ? `Défi du ${date}` : `Daily challenge, ${date}`;
  return `Countrizz · ${titre} · ${nomMode}\n${r.cases}\n${r.score} points · ${r.bonnes}/${DEFI_MANCHES}`;
}

const CLE = 'countrizz:defi';

/** Le résultat du dernier défi joué : une seule tentative par jour. */
export function ouvrirDefis(storage: KeyValueStorage | null) {
  let memoire: ResultatDefi | null = null;
  return {
    lire(jour: string): ResultatDefi | null {
      let r: unknown = memoire;
      if (!r) { try { r = JSON.parse(storage?.getItem(CLE) ?? 'null'); } catch { r = null; } }
      const x = r as Partial<ResultatDefi> | null;
      return x && x.jour === jour && MODES.includes(x.mode as Mode) && Number.isFinite(x.score) && Number.isFinite(x.bonnes)
        && typeof x.cases === 'string' ? (x as ResultatDefi) : null;
    },
    ecrire(r: ResultatDefi): void {
      memoire = r;
      try { storage?.setItem(CLE, JSON.stringify(r)); } catch { /* gardé pour la visite */ }
    },
  };
}
