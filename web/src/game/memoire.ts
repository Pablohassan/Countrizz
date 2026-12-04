import type { KeyValueStorage } from './prefs';
import type { Mode } from './types';

/**
 * Mémoire d'un mode d'une partie à l'autre (spec 2026-12-04 §2) : `n` compte les réponses données dans ce mode ; pour
 * chaque pays vu, `[t, raté]` : la valeur de `n` à sa dernière réponse, et 1 s'il a été raté (revanche).
 */
export interface Memoire { n: number; vus: Record<string, readonly [t: number, rate: 0 | 1]> }

export const memoireVide = (): Memoire => ({ n: 0, vus: {} });

/** Questions après lesquelles un pays vu revient normalement ; poids plancher ; revanche (raté, après 20 questions). */
export const OUBLI = 150;
export const PLANCHER = 0.005;
export const REVANCHE = { apres: 20, poids: 0.6 } as const;

/** Poids du pays pour la cible : 1 jamais vu ; `(a / 150)²` borné à [0,005 ; 1] ; raté, 0,6 au moins dès 20 questions. */
export function poids(m: Memoire, cca3: string): number {
  const v = m.vus[cca3];
  if (!v) return 1;
  const a = m.n - v[0] - 1; // réponses données depuis
  const base = Math.max(PLANCHER, Math.min(1, (a / OUBLI) ** 2));
  return v[1] === 1 && a >= REVANCHE.apres ? Math.max(base, REVANCHE.poids) : base;
}

/** Une réponse donnée (nouvelle mémoire, la reçue n'est pas touchée). */
export const noter = (m: Memoire, cca3: string, ok: boolean): Memoire =>
  ({ n: m.n + 1, vus: { ...m.vus, [cca3]: [m.n, ok ? 0 : 1] } });

export interface Memoires { lire(mode: Mode): Memoire; ecrire(mode: Mode, m: Memoire): void }

const cle = (mode: Mode) => `countrizz:vus:${mode}`;

function nettoyer(raw: unknown): Memoire {
  if (!raw || typeof raw !== 'object') return memoireVide();
  const { n, vus } = raw as { n?: unknown; vus?: unknown };
  if (!Number.isInteger(n) || (n as number) < 0 || !vus || typeof vus !== 'object') return memoireVide();
  const propres: Memoire['vus'] = {};
  for (const [k, v] of Object.entries(vus)) {
    if (Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && (v[1] === 0 || v[1] === 1)) propres[k] = [v[0] as number, v[1]];
  }
  return { n: n as number, vus: propres };
}

/** Les mémoires de chaque mode sur le téléphone ; stockage absent, refusé ou corrompu : mémoire vide, rien ne plante. */
export function ouvrirMemoires(storage: KeyValueStorage | null): Memoires {
  return {
    lire(mode) {
      try { return nettoyer(JSON.parse(storage?.getItem(cle(mode)) ?? 'null')); } catch { return memoireVide(); }
    },
    ecrire(mode, m) {
      try { storage?.setItem(cle(mode), JSON.stringify(m)); } catch { /* la mémoire ne survivra pas à la visite */ }
    },
  };
}
