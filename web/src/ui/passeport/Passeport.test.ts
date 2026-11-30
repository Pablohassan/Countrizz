import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { CountryRecord } from '../../data/types';
import { fr } from '../../i18n/fr';
import Passeport from './Passeport';

const records = new Map((JSON.parse(readFileSync('public/data/countries.json', 'utf8')) as CountryRecord[]).map((c) => [c.cca3, c]));
const passeport = (rounds: { cca3: string; ok: boolean }[], record = false) => renderToStaticMarkup(createElement(Passeport, {
  m: fr, lang: 'fr', rounds, records, name: 'Lina', mode: 'Pays', date: new Date(2026, 10, 30),
  score: rounds.filter((r) => r.ok).length * 10, correct: rounds.filter((r) => r.ok).length, total: rounds.length, record, instantane: true,
}));
const compte = (html: string, re: RegExp) => html.match(re)?.length ?? 0;

describe('le passeport de fin (état final)', () => {
  it('un tampon par manche, dans l’ordre, les ratés frappés « REFUSÉ »', () => {
    const html = passeport([{ cca3: 'FRA', ok: true }, { cca3: 'JPN', ok: true }, { cca3: 'BRA', ok: false }, { cca3: 'JOR', ok: true }, { cca3: 'ISL', ok: false }]);
    expect(compte(html, /class="pp-tampon[ "]/g)).toBe(5);
    expect(compte(html, /class="pp-tampon refuse"/g)).toBe(2);
    expect(html.indexOf('上陸許可')).toBeLessThan(html.indexOf('ENTRADA'));
  });

  it('la page d’identité : nom, mode, date, ligne codée ; le tampon du record s’il y en a un', () => {
    const html = passeport([{ cca3: 'FRA', ok: true }], true);
    for (const t of ['LINA', 'PAYS', '30.11.2026', 'P&lt;CTZ', 'NOUVEAU RECORD']) expect(html).toContain(t);
    expect(passeport([{ cca3: 'FRA', ok: true }])).not.toContain('NOUVEAU RECORD');
  });

  it('le sceau du bilan : bonnes réponses / total et score', () => {
    const html = passeport([{ cca3: 'FRA', ok: true }, { cca3: 'BRA', ok: false }]);
    expect(html).toContain('1/2');
    expect(html).toContain('★ 10');
  });

  it('31 manches : 11 pages de tampons (6 feuilles), tous imprimés', () => {
    const rounds = Array.from({ length: 31 }, (_, i) => ({ cca3: ['FRA', 'JPN', 'BRA', 'KEN'][i % 4]!, ok: i % 3 !== 0 }));
    const html = passeport(rounds);
    expect(compte(html, /class="pp-tampon[ "]/g)).toBe(31);
    expect(compte(html, /class="feuille/g)).toBe(6);
  });

  it('partie sans réponse : la page d’identité et le sceau 0/0', () => {
    const html = passeport([]);
    expect(compte(html, /class="pp-tampon[ "]/g)).toBe(0);
    expect(html).toContain('0/0');
  });
});
