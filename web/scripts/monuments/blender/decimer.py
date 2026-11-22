# blender --background --factory-startup --python decimer.py -- <entrée.glb> <sortie.glb> <triangles visés> [souder]
# Allège un modèle trop lourd pour meshoptimizer (pièces nombreuses, coutures d'UV) : Decimate « Collapse » sur chaque maillage,
# au même ratio pour tous, puis réexport glb (textures d'origine ; la compression vient après, dans lib/optimiser.ts).
import sys
import bpy

args = sys.argv[sys.argv.index("--") + 1:]
entree, sortie, cible = args[:3]
cible = int(cible)
souder = args[3:4] == ["souder"]
bpy.ops.wm.read_factory_settings(use_empty=True)
# sommets soudés à l'import : sans quoi le Decimate ronge des triangles détachés (photogrammétrie : trous, 18/11)
bpy.ops.import_scene.gltf(filepath=entree, merge_vertices=True)
maillages = [o for o in bpy.context.scene.objects if o.type == "MESH"]
# `souder` (22/11) : sommets confondus fusionnés ici, dans la même session que le Decimate (un export glTF entre les deux les
# resépare) : une pièce dont aucun triangle ne partage de sommet est sinon effacée en entier (deuxième tour du Koweït) ;
# les UV, rangés par coin de face dans Blender, sont gardés
if souder:
    import bmesh
    for o in maillages:
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bm.to_mesh(o.data); bm.free()
total = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in maillages)
ratio = min(1.0, cible / max(total, 1))
for o in maillages:
    if ratio < 1.0:
        m = o.modifiers.new("allège", "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.ratio = ratio
        m.use_collapse_triangulate = True
bpy.ops.export_scene.gltf(filepath=sortie, export_format="GLB", export_apply=True, export_yup=True, use_selection=False)
print(f"DECIMER {total} triangles, ratio {ratio:.4f}, {len(maillages)} maillages")
