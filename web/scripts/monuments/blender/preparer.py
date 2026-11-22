# blender --background --factory-startup --python preparer.py -- <entrée.glb> <sortie.glb> '<réglages JSON>'
# Prépare un modèle avant l'allègement (22/11) : `retirer` (noms des pièces à supprimer : signature flottante de l'auteur,
# Shwedagon) ; `coupe` [z, x0, x1, y0, y1] (parts de l'emprise : sol coupé sous z, emprise gardée entre x0–x1 et y0–y1 ;
# terrain d'une photogrammétrie, château de Mir) — mêmes coupes que le rendu des autocollants (bisect, intérieur retiré).
import json
import sys

import bmesh
import bpy
from mathutils import Vector

entree, sortie, reglages = sys.argv[sys.argv.index("--") + 1:][:3]
r = json.loads(reglages)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entree)
retirees = [o.name for o in list(bpy.context.scene.objects) if o.name in r.get("retirer", [])]
for nom in retirees:
    bpy.data.objects.remove(bpy.data.objects[nom])
maillages = [o for o in bpy.context.scene.objects if o.type == "MESH"]
if r.get("coupe"):
    z, x0, x1, y0, y1 = r["coupe"]
    pts = [o.matrix_world @ v.co for o in maillages for v in o.data.vertices]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    e = Vector([max(p[i] for p in pts) for i in range(3)]) - mn
    plans = []
    if z > 0: plans.append(((0, 0, mn.z + z * e.z), (0, 0, 1)))
    if x0 > 0: plans.append(((mn.x + x0 * e.x, 0, 0), (1, 0, 0)))
    if x1 < 1: plans.append(((mn.x + x1 * e.x, 0, 0), (-1, 0, 0)))
    if y0 > 0: plans.append(((0, mn.y + y0 * e.y, 0), (0, 1, 0)))
    if y1 < 1: plans.append(((0, mn.y + y1 * e.y, 0), (0, -1, 0)))
    for o in maillages:
        inv = o.matrix_world.inverted(); bm = bmesh.new(); bm.from_mesh(o.data)
        for co, no in plans:
            n = (inv.to_3x3().transposed().inverted() @ Vector(no)).normalized()
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=inv @ Vector(co), plane_no=n, clear_inner=True)
        bm.to_mesh(o.data); bm.free()
bpy.ops.export_scene.gltf(filepath=sortie, export_format="GLB", export_yup=True, use_selection=False)
print(f"PREPARER {len(retirees)} pièces retirées {retirees}, coupe {r.get('coupe')}, {len(maillages)} maillages")
