# blender -b --factory-startup --python preparer.py -- <modele.glb> <sortie.png> <az> <z> <x0> <x1> <y0> <y1>
# coupe le bas (sol, socle, rocher) et recadre l'emprise, puis rend la figurine de face, fond transparent
import bpy, bmesh, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
az, zc, x0, x1, y0, y1 = map(float, a[2:8])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
import os
# RETIRER « nom1,nom2 » : pièces à supprimer (signature flottante de l'auteur, Shwedagon 22/11)
for o in list(bpy.context.scene.objects):
    if o.name in os.environ.get("RETIRER", "").split(","): bpy.data.objects.remove(o)
ms = [o for o in bpy.context.scene.objects if o.type == "MESH"]
def boite():
    pts = [o.matrix_world @ v.co for o in ms for v in o.data.vertices]
    return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])
mn, mx = boite(); e = mx - mn
plans = []
if zc > 0: plans.append(((0, 0, mn.z + zc * e.z), (0, 0, 1)))
if x0 > 0: plans.append(((mn.x + x0 * e.x, 0, 0), (1, 0, 0)))
if x1 < 1: plans.append(((mn.x + x1 * e.x, 0, 0), (-1, 0, 0)))
if y0 > 0: plans.append(((0, mn.y + y0 * e.y, 0), (0, 1, 0)))
if y1 < 1: plans.append(((0, mn.y + y1 * e.y, 0), (0, -1, 0)))
for o in ms:
    if not plans: break
    inv = o.matrix_world.inverted(); bm = bmesh.new(); bm.from_mesh(o.data)
    for co, no in plans:
        geo = bm.verts[:] + bm.edges[:] + bm.faces[:]
        n = (inv.to_3x3().transposed().inverted() @ Vector(no)).normalized()
        bmesh.ops.bisect_plane(bm, geom=geo, plane_co=inv @ Vector(co), plane_no=n, clear_inner=True)
    bm.to_mesh(o.data); bm.free()
import os
if os.environ.get("SANS_VERT"):   # retire les pelouses : faces dont le matériau est franchement vert
    for o in ms:
        verts = set()
        for i, m in enumerate(o.data.materials):
            b = m and m.node_tree and next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if b:
                r, g, bl = b.inputs["Base Color"].default_value[:3]
                if g > r + 0.1 and g > bl + 0.1: verts.add(i)
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in verts], context="FACES")
        bm.to_mesh(o.data); bm.free()
ms = [o for o in ms if len(o.data.vertices)]
# TOIT / INTERIEUR (« #rrggbb:part ») : la texture peinte de ces faces est GARDÉE et mélangée à une teinte claire (part 0 à 1)
# — toit = faces tournées vers le haut dans le quart supérieur (stries de peinture vues d'en haut) ; intérieur = faces au cœur
# de l'emprise, sous l'entablement (jamais vues par les caméras de la peinture, restées sombres). Parthénon, 22/11 : l'aplat
# pur (part 1) faisait une plaque de plastique, refusé par l'utilisateur.
def mat_melange(base, spec):
    hx, part = (spec.split(":") + ["0.5"])[:2]
    lin = [((int(hx[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5)]
    m = base.copy(); nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); entree = b.inputs["Base Color"]
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MIX"
    mix.inputs[0].default_value = float(part)
    a_, b_ = [s for s in mix.inputs if s.type == "RGBA"][:2]
    if entree.links: nt.links.new(entree.links[0].from_socket, a_)
    else: a_.default_value = entree.default_value
    b_.default_value = (*lin, 1)
    nt.links.new([s for s in mix.outputs if s.type == "RGBA"][0], entree)
    return m
toit, inter, col, fronton = os.environ.get("TOIT"), os.environ.get("INTERIEUR"), os.environ.get("COLONNES"), os.environ.get("FRONTON")
toit_oct = os.environ.get("TOIT_OCT"); zo0, zo1 = map(float, os.environ.get("TOIT_OCT_Z", "0.25,0.45").split(",")); ro = float(os.environ.get("TOIT_OCT_R", "0.55"))
LIM = float(os.environ.get("MARGE", "0.12"))   # part de l'emprise laissée aux colonnes, de chaque côté
if toit or inter or col or fronton or toit_oct:
    mn, mx = boite(); e = mx - mn
    for o in ms:
        me = o.data; idx = {}
        base = me.materials[0]
        for nom, spec in (("toit", toit), ("inter", inter), ("col", col), ("fronton", fronton), ("toit_oct", toit_oct)):
            if spec: me.materials.append(mat_melange(base, spec)); idx[nom] = len(me.materials) - 1
        M = o.matrix_world; N = M.to_3x3()
        for p in me.polygons:
            q = M @ p.center; n = (N @ p.normal).normalized(); hz = (q.z - mn.z) / e.z
            fx, fy = (q.x - mn.x) / e.x, (q.y - mn.y) / e.y
            if toit and n.z > 0.5 and hz > 0.75: p.material_index = idx["toit"]
            elif inter and LIM < fx < 1 - LIM and LIM < fy < 1 - LIM and 0.08 < hz < 0.75: p.material_index = idx["inter"]
            # COLONNES : faces verticales du pourtour (péristyle), entre le soubassement et l'entablement
            elif col and abs(n.z) < 0.3 and 0.08 < hz < 0.75 and not (LIM < fx < 1 - LIM and LIM < fy < 1 - LIM): p.material_index = idx["col"]
            # FRONTON : faces verticales au-dessus des colonnes (frise, triangle du fronton)
            elif fronton and abs(n.z) < 0.5 and hz >= 0.72: p.material_index = idx["fronton"]
            # TOIT_OCT : toit de l'octogone (Dôme du Rocher) — faces tournées vers le haut, entre le haut du mur et le pied
            # du tambour, hors du tambour ; bornes en part de la hauteur (TOIT_OCT_Z « z0,z1 ») et rayon mini (TOIT_OCT_R)
            elif toit_oct and n.z > 0.3 and zo0 < hz < zo1 and math.hypot(q.x - (mn.x + mx.x) / 2, q.y - (mn.y + mx.y) / 2) > ro * e.x / 2: p.material_index = idx["toit_oct"]
# MELANGE_TOUT « #hex:part » : toute la texture mélangée à une teinte (Atomium : adoucit les reflets sombres cuits dans
# la peinture, qui faisaient des taches de loin) ; BRILLANT « rugosité » : surface brillante, petit éclat du soleil
mt = os.environ.get("MELANGE_TOUT")
if mt:
    for o in ms:
        for i, m in enumerate(o.data.materials):
            if m: o.data.materials[i] = mat_melange(m, mt)
mn, mx = boite(); c = (mn + mx) / 2; r = (mx - mn).length / 2
sc = bpy.context.scene
# v9 : vrai éclairage (EEVEE) au lieu de l'aplat Workbench : soleil de trois quarts avant, ciel doux, ombres portées
# OR « #hex » : toutes les surfaces en métal doré (couleur unie, métal 1, rugosité 0,35) et ciel en dégradé, sans quoi
# le métal ne reflète qu'un ciel uni et paraît pâle (Shwedagon, 22/11 : réglage validé par l'utilisateur)
dore = os.environ.get("OR")
# ACIER « #hex » : même principe que OR, en acier poli (rugosité ACIER_RUG, 0,25 par défaut) et reflet d'un sol gris clair
# au lieu du brun : le reflet sombre faisait une tache de loin (Atomium, 22/11)
acier = os.environ.get("ACIER")
if acier: dore = acier
for o in ms:
    for m in o.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    if dore:
                        for l in list(n.inputs["Base Color"].links): m.node_tree.links.remove(l)
                        n.inputs["Base Color"].default_value = (*[((int(dore[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5)], 1)
                        n.inputs["Metallic"].default_value = 1.0; n.inputs["Roughness"].default_value = float(os.environ.get("ACIER_RUG", "0.25")) if acier else 0.35
                        continue
                    n.inputs["Roughness"].default_value = float(os.environ.get("BRILLANT", "0.8"))
                    if "Specular IOR Level" in n.inputs: n.inputs["Specular IOR Level"].default_value = 0.8 if os.environ.get("BRILLANT") else 0.2
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.75, 0.8, 0.9, 1); bg.inputs[1].default_value = float(os.environ.get("CIEL", "0.9"))
if dore:   # dégradé : sol brun sombre en bas, ciel clair en haut
    nt = w.node_tree; g = nt.nodes.new("ShaderNodeTexGradient"); tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, -math.pi / 2, 0); ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = ((*[float(os.environ.get("ACIER_SOL", "0.55"))] * 3, 1)) if acier else (0.25, 0.2, 0.15, 1); ramp.color_ramp.elements[1].color = (0.85, 0.9, 1.0, 1)
    nt.links.new(tc.outputs["Generated"], mp.inputs[0]); nt.links.new(mp.outputs[0], g.inputs[0]); nt.links.new(g.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 1.0
if acier and os.environ.get("ACIER_ENV"):   # l'acier reflète une photo (la référence du monument) posée en environnement
    nt = w.node_tree; ev = nt.nodes.new("ShaderNodeTexEnvironment"); ev.image = bpy.data.images.load(os.environ["ACIER_ENV"])
    nt.links.new(ev.outputs["Color"], bg.inputs[0]); bg.inputs[1].default_value = float(os.environ.get("ACIER_ENV_FORCE", "1.0"))
if acier and os.environ.get("ACIER_CHROME"):   # environnement de sphère chromée : sol gris, horizon blanc net, ciel bleu dégradé
    nt = w.node_tree; tc = nt.nodes.new("ShaderNodeTexCoord"); sx = nt.nodes.new("ShaderNodeSeparateXYZ")
    ma = nt.nodes.new("ShaderNodeMath"); ma.operation = "MULTIPLY_ADD"; ma.inputs[1].default_value = 0.5; ma.inputs[2].default_value = 0.5
    rp = nt.nodes.new("ShaderNodeValToRGB"); E = rp.color_ramp.elements
    k = float(os.environ.get("CHROME_CONTRASTE", "0"))   # 0 : doux (essai du 22/11) ; 1 : sol presque noir, ciel lumineux
    E[0].position, E[0].color = 0.0, (*[0.12 - 0.1 * k] * 2, 0.13 - 0.1 * k, 1); E[1].position, E[1].color = 1.0, (0.5 + 0.2 * k, 0.54 + 0.2 * k, 0.6 + 0.2 * k, 1)
    for pos, col in ((0.49, (0.32 - 0.24 * k, 0.33 - 0.24 * k, 0.35 - 0.24 * k, 1)), (0.5, (1.0, 1.0, 1.0, 1)), (0.54, (0.82 + 0.12 * k, 0.84 + 0.12 * k, 0.87 + 0.1 * k, 1))):
        e = E.new(pos); e.color = col
    nt.links.new(tc.outputs["Generated"], sx.inputs[0]); nt.links.new(sx.outputs["Z"], ma.inputs[0]); nt.links.new(ma.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0])
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sc.collection.objects.link(sun)
sun.data.energy = 3.2; sun.data.angle = 0.2; sun.data.color = (1, 0.96, 0.88)
# SOLEIL / FOND « #hex » : couleur du soleil et du ciel (lumière d'ambiance) — colore les monuments blancs sans toucher
# au modèle : soleil doré, ombres bleutées (essai Taj Mahal, 22/11)
def lin(h): return tuple(((int(h[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5))
if os.environ.get("SOLEIL"): sun.data.color = lin(os.environ["SOLEIL"])
if os.environ.get("FOND") and not dore: bg.inputs[0].default_value = (*lin(os.environ["FOND"]), 1)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 85; d = r / math.tan(cam.data.angle / 2) * 1.02
cam.data.clip_end = d * 4; cam.data.clip_start = d / 200
a_ = math.radians(az)
cam.location = c + Vector((math.cos(a_), math.sin(a_), float(a[9]) if len(a) > 9 else 0.3)).normalized() * d
cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
sc.render.engine = "BLENDER_EEVEE"; sc.eevee.taa_render_samples = 64
sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"
sc.render.resolution_x = sc.render.resolution_y = int(a[8]) if len(a) > 8 else 1600; sc.render.filepath = a[1]
sa = math.radians(az - 40)   # soleil venant de la gauche de la caméra, haut
sun.rotation_euler = (Vector((math.cos(sa), math.sin(sa), 1.1)).normalized()).to_track_quat("Z", "Y").to_euler()
bpy.ops.render.render(write_still=True)
print("OK", a[1])
