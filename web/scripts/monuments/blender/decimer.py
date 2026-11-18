# blender --background --factory-startup --python decimer.py -- <entrée.glb> <sortie.glb> <triangles visés>
# Allège un modèle trop lourd pour meshoptimizer (pièces nombreuses, coutures d'UV) : Decimate « Collapse » sur chaque maillage,
# au même ratio pour tous, puis réexport glb (textures d'origine ; la compression vient après, dans lib/optimiser.ts).
import sys
import bpy

entree, sortie, cible = sys.argv[sys.argv.index("--") + 1:][:3]
cible = int(cible)
bpy.ops.wm.read_factory_settings(use_empty=True)
# sommets soudés à l'import : sans quoi le Decimate ronge des triangles détachés (photogrammétrie : trous, 18/11)
bpy.ops.import_scene.gltf(filepath=entree, merge_vertices=True)
maillages = [o for o in bpy.context.scene.objects if o.type == "MESH"]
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
