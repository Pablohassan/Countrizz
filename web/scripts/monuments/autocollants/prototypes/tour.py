# blender -b --factory-startup --python tour.py -- <modele.glb> <dossier> <azimut de départ°> <élévation> <n images> : un tour complet
# figurine : vue trois quarts basse, fond transparent, éclairage studio, couleurs des textures
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
ms = [o for o in bpy.context.scene.objects if o.type == "MESH"]
pts = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]
mn = Vector([min(p[i] for p in pts) for i in range(3)]); mx = Vector([max(p[i] for p in pts) for i in range(3)])
c = (mn + mx) / 2; r = (mx - mn).length / 2
sc = bpy.context.scene
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 85
d = r / math.tan(cam.data.angle / 2) * 1.02
n = int(a[4]); el = float(a[3])
for k in range(n):
    az = math.radians(float(a[2]) + 360 * k / n)
    cam.location = c + Vector((math.cos(az), math.sin(az), el)).normalized() * d
    cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.clip_end = d * 4
    sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.light = "STUDIO"; sc.display.shading.color_type = "TEXTURE"
    sc.display.shading.show_cavity = True; sc.display.shading.cavity_type = "WORLD"; sc.display.shading.show_specular_highlight = False
    sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"
    sc.render.resolution_x = 700; sc.render.resolution_y = 700; sc.render.filepath = f"{a[1]}/{k:03d}.png"
    bpy.ops.render.render(write_still=True)
print("TOUR", n)
