/**
 * Fichier d'une maquette importée (16/11, modèles libres repeints en papier : scripts/monuments/importer-modeles.ts) :
 * triangles à plat, positions quantifiées sur 16 bits dans leur boîte, une couleur 0xRRGGBB par triangle.
 * En-tête : « MQT1 », nombre de triangles (u32), coin bas de la boîte et étendue (f32 × 3 chacun).
 */
/** `pli` (degrés), `contour` (px) : seuil et épaisseur des contours, si la maquette en demande d'autres que ceux de monument.ts. */
export interface Maquette { positions: Float32Array; couleurs: number[]; pli?: number; contour?: number }

const MAGIE = 0x3154514d; // « MQT1 » lu en petit-boutiste
const ENTETE = 32;

export function encoder(m: Maquette): ArrayBuffer {
  const n = m.positions.length / 9;
  const min = [0, 1, 2].map((j) => { let v = Infinity; for (let i = j; i < m.positions.length; i += 3) v = Math.min(v, m.positions[i]!); return v; });
  const ext = [0, 1, 2].map((j) => { let v = -Infinity; for (let i = j; i < m.positions.length; i += 3) v = Math.max(v, m.positions[i]!); return Math.max(v - min[j]!, 1e-9); });
  const taille = ENTETE + n * 18 + n * 3;
  const buf = new ArrayBuffer(Math.ceil(taille / 4) * 4), dv = new DataView(buf);
  dv.setUint32(0, MAGIE, true);
  dv.setUint32(4, n, true);
  for (let j = 0; j < 3; j++) { dv.setFloat32(8 + j * 4, min[j]!, true); dv.setFloat32(20 + j * 4, ext[j]!, true); }
  const q = new Uint16Array(buf, ENTETE, n * 9);
  m.positions.forEach((x, i) => { q[i] = Math.round(((x - min[i % 3]!) / ext[i % 3]!) * 65535); });
  const c = new Uint8Array(buf, ENTETE + n * 18, n * 3);
  m.couleurs.forEach((hex, i) => c.set([(hex >> 16) & 255, (hex >> 8) & 255, hex & 255], i * 3));
  return buf;
}

export function decoder(buf: ArrayBuffer): Maquette {
  const dv = new DataView(buf);
  if (buf.byteLength < ENTETE || dv.getUint32(0, true) !== MAGIE) throw new Error('maquette : format inconnu');
  const n = dv.getUint32(4, true);
  if (buf.byteLength < ENTETE + n * 21) throw new Error(`maquette : fichier tronqué (${buf.byteLength} octets pour ${n} triangles)`);
  const min = [0, 1, 2].map((j) => dv.getFloat32(8 + j * 4, true)), ext = [0, 1, 2].map((j) => dv.getFloat32(20 + j * 4, true));
  const q = new Uint16Array(buf, ENTETE, n * 9), positions = new Float32Array(n * 9);
  q.forEach((v, i) => { positions[i] = min[i % 3]! + (v / 65535) * ext[i % 3]!; });
  const c = new Uint8Array(buf, ENTETE + n * 18, n * 3);
  return { positions, couleurs: Array.from({ length: n }, (_, i) => (c[i * 3]! << 16) | (c[i * 3 + 1]! << 8) | c[i * 3 + 2]!) };
}
