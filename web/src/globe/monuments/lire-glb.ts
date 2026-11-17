import type * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Lecture d'un modèle gardé tel quel (gltf.ts) ; à part, importé à la demande : le chargeur ne pèse que sur la révélation. */
export async function chargerGlb(url: string): Promise<THREE.Object3D> {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  return g.scene;
}
