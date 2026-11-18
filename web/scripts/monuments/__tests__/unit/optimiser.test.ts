import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { describe, expect, it } from 'vitest';
import { optimiser } from '../../lib/optimiser';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

/** Un triangle avec normales plates et UV à peine négatifs, comme les sort StableGen. */
async function triangle(): Promise<Uint8Array> {
  const doc = new Document();
  const buf = doc.createBuffer();
  const attr = (type: 'VEC3' | 'VEC2', valeurs: number[]) => doc.createAccessor().setType(type).setArray(new Float32Array(valeurs)).setBuffer(buf);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', attr('VEC3', [0, 0, 0, 1, 0, 0, 0, 1, 0]))
    .setAttribute('NORMAL', attr('VEC3', [0, 0, 1, 0, 0, 1, 0, 0, 1]))
    .setAttribute('TEXCOORD_0', attr('VEC2', [-1e-6, 0, 1, 0, 0, 1]));
  doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(prim)));
  return io.writeBinary(doc);
}

async function primitive(glb: Uint8Array) {
  await MeshoptDecoder.ready;
  return (await io.readBinary(glb)).getRoot().listMeshes()[0]!.listPrimitives()[0]!;
}

describe('optimiser', () => {
  it('modèle libre : normales gardées', async () => {
    const p = await primitive((await optimiser(await triangle(), 1000)).glb);
    expect(p.getAttribute('NORMAL')).not.toBeNull();
  });

  it('texture cuite par StableGen (`peint`) : normales retirées (le jeu les recalcule), UV bornés à [0,1] donc quantifiés', async () => {
    const p = await primitive((await optimiser(await triangle(), 1000, 1024, { peint: true })).glb);
    expect(p.getAttribute('NORMAL')).toBeNull();
    const uv = p.getAttribute('TEXCOORD_0')!;
    expect(uv.getComponentType()).not.toBe(5126); // FLOAT = non quantifié
    expect(uv.getNormalized()).toBe(true);
  });
});
