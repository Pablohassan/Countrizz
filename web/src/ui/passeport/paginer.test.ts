import { describe, expect, it } from 'vitest';
import { paginer } from './paginer';

describe('paginer', () => {
  it('aucune manche : aucune page de tampons', () => {
    expect(paginer([], 3)).toEqual([]);
  });

  it('7 tampons, 3 par page : 3, 3, 1', () => {
    expect(paginer([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
  });

  it('31 tampons : 11 pages, la dernière d’un seul tampon', () => {
    const p = paginer(Array.from({ length: 31 }, (_, i) => i), 3);
    expect(p).toHaveLength(11);
    expect(p.at(-1)).toEqual([30]);
  });
});
