/**
 * Lecture d'un .glb (glTF 2.0 binaire) réduite à ce que demande une maquette en papier : les triangles dans le monde
 * (transformations des nœuds composées) et une couleur par triangle (facteur du matériau × texture × couleurs de sommet).
 * Sans compression (Draco, meshopt) : un modèle qui en use est refusé.
 */
export interface Glb { json: GltfJson; bin: Uint8Array }
/** Image décodée (RGBA 8 bits, première ligne en haut). */
export interface Texture { largeur: number; hauteur: number; rgba: Uint8Array }

interface Accessor { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }
interface Primitive { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }
interface Noeud { mesh?: number; children?: number[]; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }
interface GltfJson {
  scene?: number; scenes?: { nodes: number[] }[]; nodes: Noeud[]; meshes: { primitives: Primitive[] }[];
  accessors: Accessor[]; bufferViews: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[];
  materials?: { pbrMetallicRoughness?: { baseColorFactor?: number[]; baseColorTexture?: { index: number; texCoord?: number } } }[];
  textures?: { source?: number }[]; images?: { bufferView?: number; mimeType?: string; uri?: string }[];
  extensionsRequired?: string[];
}

export function lireGlb(u8: Uint8Array): Glb {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) throw new Error('glb : en-tête « glTF » absent');
  const lj = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + lj))) as GltfJson;
  if (json.extensionsRequired?.length) throw new Error(`glb : extensions requises non prises en charge (${json.extensionsRequired.join(', ')})`);
  const o = 20 + lj, bin = o + 8 <= u8.byteLength ? u8.subarray(o + 8, o + 8 + dv.getUint32(o, true)) : new Uint8Array(0);
  return { json, bin };
}

/** Images embarquées (octets encodés, PNG ou JPEG), dans l'ordre de `images`. */
export function imagesGlb(g: Glb): { mime: string; octets: Uint8Array }[] {
  return (g.json.images ?? []).map((im) => {
    if (im.bufferView === undefined) throw new Error('glb : image externe (uri) non prise en charge');
    const bv = g.json.bufferViews[im.bufferView]!;
    return { mime: im.mimeType ?? '', octets: g.bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength) };
  });
}

const TAILLE: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const COMPOSANTES: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function lire(g: Glb, i: number): number[][] {
  const a = g.json.accessors[i]!, n = COMPOSANTES[a.type]!, s = TAILLE[a.componentType]!;
  if (a.bufferView === undefined) return Array.from({ length: a.count }, () => Array<number>(n).fill(0));
  const bv = g.json.bufferViews[a.bufferView]!, pas = bv.byteStride ?? n * s;
  const dv = new DataView(g.bin.buffer, g.bin.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0));
  const un = (o: number): number => {
    switch (a.componentType) {
      case 5126: return dv.getFloat32(o, true);
      case 5125: return dv.getUint32(o, true);
      case 5123: return a.normalized ? dv.getUint16(o, true) / 65535 : dv.getUint16(o, true);
      case 5121: return a.normalized ? dv.getUint8(o) / 255 : dv.getUint8(o);
      case 5122: return a.normalized ? Math.max(dv.getInt16(o, true) / 32767, -1) : dv.getInt16(o, true);
      default: return a.normalized ? Math.max(dv.getInt8(o) / 127, -1) : dv.getInt8(o);
    }
  };
  return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (_, c) => un(k * pas + c * s)));
}

type M4 = number[]; // colonne par colonne, comme glTF
const mul = (a: M4, b: M4): M4 => Array.from({ length: 16 }, (_, k) => { const c = Math.floor(k / 4), r = k % 4; let s = 0; for (let i = 0; i < 4; i++) s += a[i * 4 + r]! * b[c * 4 + i]!; return s; });
function locale(n: Noeud): M4 {
  if (n.matrix) return n.matrix;
  const [tx, ty, tz] = n.translation ?? [0, 0, 0], [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (y! * y! + z! * z!)) * sx!, 2 * (x! * y! + z! * w!) * sx!, 2 * (x! * z! - y! * w!) * sx!, 0,
    2 * (x! * y! - z! * w!) * sy!, (1 - 2 * (x! * x! + z! * z!)) * sy!, 2 * (y! * z! + x! * w!) * sy!, 0,
    2 * (x! * z! + y! * w!) * sz!, 2 * (y! * z! - x! * w!) * sz!, (1 - 2 * (x! * x! + y! * y!)) * sz!, 0,
    tx!, ty!, tz!, 1,
  ];
}
const appliquer = (m: M4, [x, y, z]: number[]) => [0, 1, 2].map((r) => m[r]! * x! + m[4 + r]! * y! + m[8 + r]! * z! + m[12 + r]!);

export const versLineaire = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const versSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
/** Couleur linéaire [0, 1]³ → 0xRRGGBB (sRGB). */
export const hex = (rgb: number[]) => rgb.reduce((h, c) => (h << 8) | Math.round(Math.min(1, Math.max(0, versSrgb(c))) * 255), 0);

/** Texel (linéaire) sous (u, v), texture répétée ; v = 0 en haut de l'image (glTF). */
function texel(t: Texture, [u, v]: number[]): number[] {
  const x = Math.min(t.largeur - 1, Math.floor((u! - Math.floor(u!)) * t.largeur)), y = Math.min(t.hauteur - 1, Math.floor((v! - Math.floor(v!)) * t.hauteur));
  const i = (y * t.largeur + x) * 4;
  return [0, 1, 2].map((c) => versLineaire(t.rgba[i + c]! / 255));
}

/** Triangles du modèle dans le monde (9 nombres chacun) et leur couleur 0xRRGGBB ; `textures` : images décodées, dans l'ordre de `images`. */
export function trianglesGlb(g: Glb, textures: Texture[]): { positions: number[]; couleurs: number[] } {
  const positions: number[] = [], couleurs: number[] = [];
  const visiter = (i: number, parent: M4) => {
    const n = g.json.nodes[i]!, m = mul(parent, locale(n));
    if (n.mesh !== undefined) for (const p of g.json.meshes[n.mesh]!.primitives) {
      if ((p.mode ?? 4) !== 4) continue;
      const P = lire(g, p.attributes.POSITION!).map((v) => appliquer(m, v));
      const idx = p.indices !== undefined ? lire(g, p.indices).map((v) => v[0]!) : P.map((_, k) => k);
      const mat = p.material !== undefined ? g.json.materials?.[p.material]?.pbrMetallicRoughness : undefined;
      const facteur = mat?.baseColorFactor ?? [1, 1, 1, 1];
      const src = mat?.baseColorTexture ? g.json.textures?.[mat.baseColorTexture.index]?.source : undefined;
      const tex = src !== undefined ? textures[src] : undefined;
      const uvAttr = p.attributes[`TEXCOORD_${mat?.baseColorTexture?.texCoord ?? 0}`];
      const UV = tex && uvAttr !== undefined ? lire(g, uvAttr) : null;
      const C = p.attributes.COLOR_0 !== undefined ? lire(g, p.attributes.COLOR_0) : null;
      for (let k = 0; k + 2 < idx.length; k += 3) {
        const t = [idx[k]!, idx[k + 1]!, idx[k + 2]!];
        positions.push(...t.flatMap((j) => P[j]!));
        let c = [0, 1, 2].map((j) => facteur[j]!);
        if (UV && tex) {
          // trois sommets et le centre : la teinte dominante du triangle
          const uvs = [...t.map((j) => UV[j]!), [0, 1].map((a) => t.reduce((s, j) => s + UV[j]![a]!, 0) / 3)];
          const moy = [0, 1, 2].map((ch) => uvs.reduce((s, uv) => s + texel(tex, uv)[ch]!, 0) / uvs.length);
          c = c.map((x, ch) => x * moy[ch]!);
        }
        if (C) c = c.map((x, ch) => x * t.reduce((s, j) => s + C[j]![ch]!, 0) / 3);
        couleurs.push(hex(c));
      }
    }
    for (const e of n.children ?? []) visiter(e, m);
  };
  const id: M4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of g.json.scenes?.[g.json.scene ?? 0]?.nodes ?? g.json.nodes.map((_, i) => i)) visiter(r, id);
  return { positions, couleurs };
}
