import { describe, expect, it } from 'vitest';
import { lireGlb, trianglesGlb, type Texture } from '../../lib/glb';

/** Petit .glb : un triangle (indices u16, UV), deux nœuds (parent translaté, enfant agrandi), un matériau. */
function glb(materiau: object, avecUv = false): Uint8Array {
  const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const uv = new Float32Array([0.25, 0.5, 0.25, 0.5, 0.25, 0.5]);
  const idx = new Uint16Array([0, 1, 2, 0]); // complété à 8 octets
  const bin = new Uint8Array(36 + 24 + 8);
  bin.set(new Uint8Array(pos.buffer), 0);
  bin.set(new Uint8Array(uv.buffer), 36);
  bin.set(new Uint8Array(idx.buffer), 60);
  const json = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ translation: [1, 0, 0], children: [1] }, { mesh: 0, scale: [2, 2, 2] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, ...(avecUv ? { TEXCOORD_0: 1 } : {}) }, indices: 2, material: 0 }] }],
    materials: [materiau],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 24 }, { buffer: 0, byteOffset: 60, byteLength: 6 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' },
      { bufferView: 2, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
    textures: [{ source: 0 }], images: [{ bufferView: 0, mimeType: 'image/png' }],
  };
  let txt = new TextEncoder().encode(JSON.stringify(json));
  const pad = (4 - (txt.length % 4)) % 4;
  txt = new Uint8Array([...txt, ...Array<number>(pad).fill(0x20)]);
  const out = new Uint8Array(12 + 8 + txt.length + 8 + bin.length), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, txt.length, true); dv.setUint32(16, 0x4e4f534a, true); out.set(txt, 20);
  dv.setUint32(20 + txt.length, bin.length, true); dv.setUint32(24 + txt.length, 0x004e4942, true); out.set(bin, 28 + txt.length);
  return out;
}

describe('lecture d\'un .glb', () => {
  it('positions dans le monde : transformations des nœuds composées (parent puis enfant)', () => {
    const t = trianglesGlb(lireGlb(glb({ pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1] } })), []);
    expect(t.positions).toEqual([1, 0, 0, 3, 0, 0, 1, 2, 0]);
  });

  it('couleur du matériau (linéaire) rendue en sRGB 0xRRGGBB', () => {
    const t = trianglesGlb(lireGlb(glb({ pbrMetallicRoughness: { baseColorFactor: [1, 0.2158605, 0, 1] } })), []);
    // 0,2158605 linéaire = 128/255 en sRGB
    expect(t.couleurs).toEqual([0xff8000]);
  });

  it('texture : texel sous les UV du triangle, multiplié par le facteur ; sans facteur, blanc', () => {
    // texture 2 × 1 : gauche (u < 0,5) vert, droite rouge ; les UV du triangle tombent à gauche
    const tex: Texture = { largeur: 2, hauteur: 1, rgba: new Uint8Array([0, 255, 0, 255, 255, 0, 0, 255]) };
    const t = trianglesGlb(lireGlb(glb({ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }, true)), [tex]);
    expect(t.couleurs).toEqual([0x00ff00]);
  });

  it('pas un .glb : erreur', () => {
    expect(() => lireGlb(new Uint8Array(40))).toThrow();
  });
});
