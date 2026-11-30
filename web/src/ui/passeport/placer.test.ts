import { describe, expect, it } from 'vitest';
import { placerTampon, type Rect } from './placer';

const ZONE: Rect = { x0: 0, y0: 100, x1: 412, y1: 640 }; // entre le HUD et la grille, Pixel 9
const TAMPON = { w: 124, h: 84 };
/** Boîte écran du tampon tel qu'il est dessiné : incliné de `rot` degrés (c'est elle que mesure le navigateur). */
const boite = (p: { cx: number; cy: number; echelle: number; rot: number }): Rect => {
  const a = (Math.abs(p.rot) * Math.PI) / 180, W = TAMPON.w * p.echelle, H = TAMPON.h * p.echelle;
  const w = (W * Math.cos(a) + H * Math.sin(a)) / 2, h = (H * Math.cos(a) + W * Math.sin(a)) / 2;
  return { x0: p.cx - w, y0: p.cy - h, x1: p.cx + w, y1: p.cy + h };
};
const coupe = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const dans = (a: Rect, z: Rect) => a.x0 >= z.x0 && a.x1 <= z.x1 && a.y0 >= z.y0 && a.y1 <= z.y1;

describe('placerTampon', () => {
  it('pays à droite de l’écran : tampon à gauche, penché à gauche, à hauteur du haut du pays', () => {
    const pays = { x0: 200, y0: 330, x1: 330, y1: 490 };
    const p = placerTampon(pays, TAMPON, ZONE, [])!;
    expect(p.cx).toBeLessThan(pays.x0);
    expect(p.rot).toBeLessThan(0);
    expect(p.cy).toBe(pays.y0 - 4);
    expect(p.echelle).toBe(1);
    expect(coupe(boite(p), pays)).toBe(false);
    expect(dans(boite(p), ZONE)).toBe(true);
  });

  it('pays à gauche : tampon à droite, penché à droite', () => {
    const pays = { x0: 60, y0: 330, x1: 190, y1: 490 };
    const p = placerTampon(pays, TAMPON, ZONE, [])!;
    expect(p.cx).toBeGreaterThan(pays.x1);
    expect(p.rot).toBeGreaterThan(0);
  });

  it('les deux côtés ont la place : le plus libre l’emporte', () => {
    const etroit = placerTampon({ x0: 140, y0: 330, x1: 180, y1: 490 }, TAMPON, ZONE, [])!;
    expect(etroit.cx).toBeGreaterThan(180);
    const large = placerTampon({ x0: 232, y0: 330, x1: 272, y1: 490 }, TAMPON, ZONE, [])!;
    expect(large.cx).toBeLessThan(232);
  });

  it('évite les obstacles (étiquette du pays) en passant de l’autre côté', () => {
    const pays = { x0: 200, y0: 330, x1: 330, y1: 490 };
    const etiquette = { x0: 20, y0: 270, x1: 200, y1: 320 };
    const p = placerTampon(pays, TAMPON, ZONE, [etiquette])!;
    expect(coupe(boite(p), etiquette)).toBe(false);
    expect(coupe(boite(p), pays)).toBe(false);
  });

  it('étiquette au-dessus du pays et côtés étroits (Albanie, 30/11) : le tampon trouve quand même une place libre proche', () => {
    const pays = { x0: 130, y0: 330, x1: 200, y1: 470 };
    const etiquette = { x0: 70, y0: 290, x1: 260, y1: 335 };
    const p = placerTampon(pays, TAMPON, ZONE, [etiquette]);
    expect(p).not.toBeNull();
    expect(coupe(boite(p!), pays)).toBe(false);
    expect(coupe(boite(p!), etiquette)).toBe(false);
    expect(dans(boite(p!), ZONE)).toBe(true);
    // rattaché au pays : son centre à moins de 120 px du bord du pays
    const dx = Math.max(pays.x0 - p!.cx, 0, p!.cx - pays.x1), dy = Math.max(pays.y0 - p!.cy, 0, p!.cy - pays.y1);
    expect(Math.hypot(dx, dy)).toBeLessThan(120);
  });

  it('grand pays qui remplit la largeur : au-dessus, réduit au plus à 0,75, ou rien', () => {
    const pays = { x0: 16, y0: 260, x1: 396, y1: 600 };
    const p = placerTampon(pays, TAMPON, ZONE, []);
    if (p) {
      expect(p.echelle).toBeGreaterThanOrEqual(0.75);
      expect(coupe(boite(p), pays)).toBe(false);
      expect(dans(boite(p), ZONE)).toBe(true);
    }
    expect(placerTampon({ x0: 0, y0: 100, x1: 412, y1: 640 }, TAMPON, ZONE, [])).toBeNull();
  });

  it('pays minuscule : tampon à côté, à pleine taille', () => {
    const pays = { x0: 204, y0: 400, x1: 208, y1: 404 };
    const p = placerTampon(pays, TAMPON, ZONE, [])!;
    expect(p.echelle).toBe(1);
    expect(coupe(boite(p), pays)).toBe(false);
  });

  it('pays collé au haut de la zone : le tampon reste dans la zone', () => {
    const pays = { x0: 220, y0: 104, x1: 330, y1: 200 };
    const p = placerTampon(pays, TAMPON, ZONE, [])!;
    expect(dans(boite(p), ZONE)).toBe(true);
  });
});
