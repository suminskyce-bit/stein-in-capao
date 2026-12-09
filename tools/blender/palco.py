"""Palco do SHOW NA PRAIA (final do jogo): treliças, telão de LED, caixas de som, cabine do DJ,
refletores, grade e passarela de acesso. Em coordenadas do MUNDO (praia, de frente pra cidade/oeste).

python3 tools/blender/palco.py public/models/palco.glb [arquivo.blend]
"""
import bpy, bmesh, math, sys
from mathutils import Vector

CX, CZ = 60.0, 10.0      # centro do palco na areia
SW, SD, SH = 14.0, 9.0, 1.6  # largura (z), profundidade (x), altura do piso


def G(x, y, z):
    return Vector((x, -z, y))


MATS = {}


def srgb(h):
    h = h.lstrip('#')
    return tuple((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mat(name, hexc, metal=0.0, rough=0.6, emit=None, estr=1.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb(hexc), 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*srgb(emit), 1)
        b.inputs['Emission Strength'].default_value = estr
    MATS[name] = m
    return m


def box(name, m, x0, x1, y0, y1, z0, z1):
    v = [G(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.materials.append(MATS[m])
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return ob


def beam(name, m, a, b, r=0.04):
    """Tubo entre dois pontos (treliça)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r, depth=d.length, location=G(*((a + b) / 2)))
    ob = bpy.context.active_object
    ob.name = name
    dirb = G(*d).normalized()
    ob.rotation_euler = Vector((0, 0, 1)).rotation_difference(dirb).to_euler()
    ob.data.materials.append(MATS[m])
    return ob


def truss_column(x, z, h):
    s = 0.2
    pts = [(x - s, z - s), (x + s, z - s), (x + s, z + s), (x - s, z + s)]
    for (px, pz) in pts:
        beam('trelica', 'Trelica', (px, 0, pz), (px, h, pz), 0.035)
    y = 0.0
    k = 0
    while y < h - 0.5:
        for i in range(4):
            (ax, az), (bx, bz) = pts[i], pts[(i + 1) % 4]
            beam('trelica', 'Trelica', (ax, y, az), (bx, y + 0.5, bz) if k % 2 else (bx, y, bz), 0.02)
        y += 0.5
        k += 1


def truss_span(x0, z0, x1, z1, y):
    s = 0.2
    for dy in (-s, s):
        for dd in (-s, s):
            if abs(x1 - x0) > abs(z1 - z0):
                beam('trelica', 'Trelica', (x0, y + dy, z0 + dd), (x1, y + dy, z1 + dd), 0.035)
            else:
                beam('trelica', 'Trelica', (x0 + dd, y + dy, z0), (x1 + dd, y + dy, z1), 0.035)


def build():
    mat('Piso', '#1b1b1f', 0.2, 0.5)
    mat('Saia', '#0d0d10', 0, 0.9)
    mat('Trelica', '#c9ced4', 1.0, 0.3)
    mat('Telao', '#101418', 0.1, 0.2, emit='#ff3df2', estr=1.5)
    mat('Caixa', '#141416', 0.1, 0.6)
    mat('Grelha', '#2a2c30', 0.6, 0.5)
    mat('Cabine', '#1f6feb', 0.3, 0.4, emit='#1f6feb', estr=0.6)
    mat('Refletor', '#202226', 0.6, 0.4)
    mat('Lente', '#fff6c8', 0, 0.2, emit='#fff6c8', estr=4.0)
    mat('Grade', '#b8bcc2', 0.9, 0.35)
    mat('LedFita', '#ffd166', 0, 0.3, emit='#ffd166', estr=3.0)
    x0, x1 = CX - SD / 2, CX + SD / 2
    z0, z1 = CZ - SW / 2, CZ + SW / 2
    # piso e saia do palco
    box('piso', 'Piso', x0, x1, SH - 0.1, SH, z0, z1)
    box('saia', 'Saia', x0, x0 + 0.05, 0, SH - 0.1, z0, z1)
    box('saia_l', 'Saia', x0, x1, 0, SH - 0.1, z0, z0 + 0.05)
    box('saia_r', 'Saia', x0, x1, 0, SH - 0.1, z1 - 0.05, z1)
    box('fita_led', 'LedFita', x0 - 0.02, x0, SH - 0.12, SH - 0.04, z0, z1)
    # escada lateral (o Stein sobe por aqui)
    for k in range(6):
        y = SH * (k + 1) / 6
        box('degrau', 'Piso', x0 + 1.0 + k * 0.35, x0 + 1.35 + k * 0.35, 0, y, z0 - 1.6, z0 - 0.05)
    # treliças: 4 torres + vãos em cima
    H = 9.0
    for (x, z) in ((x0 + 0.4, z0 - 0.6), (x0 + 0.4, z1 + 0.6), (x1 - 0.4, z0 - 0.6), (x1 - 0.4, z1 + 0.6)):
        truss_column(x, z, H)
    truss_span(x0 + 0.4, z0 - 0.6, x0 + 0.4, z1 + 0.6, H)
    truss_span(x1 - 0.4, z0 - 0.6, x1 - 0.4, z1 + 0.6, H)
    truss_span(x0 + 0.4, z0 - 0.6, x1 - 0.4, z0 - 0.6, H)
    truss_span(x0 + 0.4, z1 + 0.6, x1 - 0.4, z1 + 0.6, H)
    # telão de LED no fundo (o jogo desenha a arte nele)
    box('telao_moldura', 'Caixa', x1 - 0.6, x1 - 0.4, SH, SH + 5.4, CZ - 5.2, CZ + 5.2)
    box('Telao', 'Telao', x1 - 0.62, x1 - 0.6, SH + 0.2, SH + 5.2, CZ - 5.0, CZ + 5.0)
    # caixas de som (line array pendurado e graves no chão)
    for zs in (z0 - 1.6, z1 + 1.6):
        for k in range(6):
            y = 8.2 - k * 0.55
            box('linearray', 'Caixa', x0 + 0.4, x0 + 1.4, y - 0.5, y, zs - 0.6, zs + 0.6)
            box('grelha', 'Grelha', x0 + 0.38, x0 + 0.4, y - 0.45, y - 0.05, zs - 0.55, zs + 0.55)
        for k in range(3):
            box('grave', 'Caixa', x0 - 0.4, x0 + 0.8, k * 1.0, k * 1.0 + 0.95, zs - 0.8, zs + 0.8)
            box('grelha_g', 'Grelha', x0 - 0.42, x0 - 0.4, k * 1.0 + 0.08, k * 1.0 + 0.87, zs - 0.72, zs + 0.72)
    # cabine do DJ no meio
    box('cabine', 'Cabine', CX + 0.5, CX + 1.6, SH, SH + 1.05, CZ - 1.6, CZ + 1.6)
    box('cabine_tampo', 'Caixa', CX + 0.4, CX + 1.7, SH + 1.05, SH + 1.12, CZ - 1.7, CZ + 1.7)
    box('mixer', 'Refletor', CX + 0.7, CX + 1.4, SH + 1.12, SH + 1.2, CZ - 0.6, CZ + 0.6)
    # refletores pendurados na treliça da frente
    for k in range(7):
        z = z0 + 1.0 + k * (SW - 2) / 6
        box('refletor', 'Refletor', x0 + 0.25, x0 + 0.65, H - 0.75, H - 0.3, z - 0.18, z + 0.18)
        box('lente', 'Lente', x0 + 0.23, x0 + 0.25, H - 0.68, H - 0.37, z - 0.12, z + 0.12)
    # grade de contenção na frente do palco
    for k in range(int(SW / 1.0) + 4):
        z = z0 - 2.0 + k * 1.0
        box('grade', 'Grade', x0 - 2.55, x0 - 2.45, 0, 1.1, z, z + 0.96)
        box('grade_pe', 'Grade', x0 - 2.8, x0 - 2.2, 0, 0.05, z + 0.4, z + 0.56)


def merge(prefix):
    groups = {}
    for o in list(bpy.data.objects):
        if o.type == 'MESH':
            k = 'Telao' if o.name == 'Telao' else o.data.materials[0].name
            groups.setdefault(k, []).append(o)
    for k, obs in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        bpy.ops.object.convert(target='MESH')
        if len(obs) > 1:
            bpy.ops.object.join()
        bpy.context.view_layer.objects.active.name = k if k == 'Telao' else f'{prefix}_{k}'


def uv_telao():
    ob = bpy.data.objects['Telao']
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new()
    lay = me.uv_layers.active.data
    zs = [-v.co.y for v in me.vertices]
    ys = [v.co.z for v in me.vertices]
    for p in me.polygons:
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            u = (-v.y - min(zs)) / (max(zs) - min(zs))
            w = (v.z - min(ys)) / (max(ys) - min(ys))
            lay[li].uv = (u, 1 - w)  # visto de oeste (de frente pro público) o +z fica à direita; V invertido pro canvas


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    out = args[0] if args else '/tmp/palco.glb'
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    build()
    merge('palco')
    uv_telao()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    if len(args) > 1:
        bpy.ops.wm.save_as_mainfile(filepath=args[1])
