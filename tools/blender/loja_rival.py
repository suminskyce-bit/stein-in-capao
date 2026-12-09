"""Loja rival de camisas ("Fanáticos do Litoral") — interior completo pra missão das camisas do Giovani.

python3 tools/blender/loja_rival.py public/models/loja_rival.glb [arquivo.blend]

Coordenadas LOCAIS da sala do jogo (14 m × 10 m, x = -7..7, z = -5..5, porta dos fundos no leste x = +7).
As camisas dos times gaúchos têm só as cores (sem escudo/marca).
"""
import bpy, bmesh, math, sys, random
from mathutils import Vector

W, D = 14.0, 10.0
RACKS = [(-4.2, 3.2, -1.9), (-4.2, 3.2, 1.9)]  # (x0, x1, z) araras centrais
TARGETS = [(-2.2, -4.75, 'tricolor'), (1.8, -4.75, 'colorado'), (-3.0, 4.75, 'verde'), (2.2, 4.75, 'aimore')]


def G(x, y, z):
    return Vector((x, -z, y))


MATS = {}


def srgb(h):
    h = h.lstrip('#')
    return tuple((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mat(name, hexc, metal=0.0, rough=0.7, emit=None, estr=1.0):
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


def obj(name, verts, faces, m):
    me = bpy.data.meshes.new(name)
    me.from_pydata([G(*v) for v in verts], [], faces)
    me.materials.append(mat(*m) if isinstance(m, tuple) else MATS[m])
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return ob


def box(name, m, x0, x1, y0, y1, z0, z1):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return obj(name, v, f, m)


def cyl(name, m, x, y0, y1, z, r, seg=12, axis='y'):
    verts, faces = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        c, s = math.cos(a) * r, math.sin(a) * r
        if axis == 'y':
            verts += [(x + c, y0, z + s), (x + c, y1, z + s)]
        elif axis == 'x':
            verts += [(y0, x + c, z + s), (y1, x + c, z + s)]  # aqui x = altura, y0..y1 = extensão em x
        else:
            verts += [(x + c, z + s, y0), (x + c, z + s, y1)]
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    faces.append(tuple(2 * i for i in range(seg))[::-1])
    faces.append(tuple(2 * i + 1 for i in range(seg)))
    return obj(name, verts, faces, m)


# camisa: silhueta de camisa de time (frente e costas com espessura), plano local XY → depois posicionada
SHIRT = [(-0.2, 0.0), (0.2, 0.0), (0.21, 0.42), (0.36, 0.36), (0.42, 0.48), (0.24, 0.62), (0.09, 0.64), (0.0, 0.58), (-0.09, 0.64), (-0.24, 0.62), (-0.42, 0.48), (-0.36, 0.36), (-0.21, 0.42)]


def shirt(name, colors, stripes, cx, cy, cz, face='z', scale=1.0, depth=0.03):
    """Camisa com listras (colors[0] base, colors[1:] listras). face='z' (de frente pro +z) ou 'x' (de lado)."""
    out = []
    pts = [(x * scale, y * scale) for (x, y) in SHIRT]

    def place(u, v, w):
        if face == 'z':
            return (cx + u, cy + v, cz + w)
        if face == '-z':
            return (cx - u, cy + v, cz - w)
        return (cx + w, cy + v, cz + u)
    n = len(pts)
    verts = [place(u, v, -depth / 2) for (u, v) in pts] + [place(u, v, depth / 2) for (u, v) in pts]
    faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    out.append(obj(name, verts, faces, colors[0]))
    # listras verticais por cima (frente e costas)
    if stripes:
        k = len(stripes)
        for i, col in enumerate(stripes):
            u0 = -0.19 * scale + i * (0.38 * scale / k)
            u1 = u0 + 0.38 * scale / k * 0.5
            for side in (-1, 1):
                w = side * (depth / 2 + 0.002)
                v = [place(u0, 0.01 * scale, w), place(u1, 0.01 * scale, w), place(u1, 0.6 * scale, w), place(u0, 0.6 * scale, w)]
                out.append(obj(name + '_l', v, [(0, 1, 2, 3)], col))
    # gancho do cabide
    out.append(box(name + '_cab', 'Metal', *(sorted([place(-0.01, 0.62 * scale, 0)[0], place(0.01, 0.62 * scale, 0)[0]])), cy + 0.62 * scale, cy + 0.72 * scale, *(sorted([place(0, 0, -0.01)[2], place(0, 0, 0.01)[2]]))))
    return out


TEAMS = {
    'tricolor': (('Azul', '#1d5fbf'), [('Preto', '#121212'), ('Branco', '#f2f2f2')]),
    'colorado': (('Vermelho', '#c8102e'), []),
    'verde': (('Verde', '#1b7a3a'), [('Branco', '#f2f2f2')]),
    'aimore': (('AzulCeu', '#5aa6e8'), [('Branco', '#f2f2f2')]),
}
RANDOM = [('Amarelo', '#f2c230'), ('Laranja', '#f07a1a'), ('Cinza', '#9aa0a6'), ('Roxo', '#6a3fb5'), ('Preto', '#121212'), ('Branco', '#f2f2f2'), ('AzulMar', '#1f3b73')]


def build():
    rnd = random.Random(7)
    mat('Metal', '#b9bec4', 1.0, 0.3)
    mat('Madeira', '#6e4a2f', 0, 0.6)
    mat('MadeiraClara', '#b38a5e', 0, 0.6)
    mat('Balcao', '#232629', 0.2, 0.4)
    mat('Manequim', '#e9e4dc', 0, 0.5)
    mat('Espelho', '#c9d6df', 1.0, 0.05)
    mat('Tela', '#0b0d10', 0.2, 0.2, emit='#16304a', estr=0.6)
    mat('Placa', '#ffb703', 0, 0.4, emit='#ffb703', estr=1.2)
    mat('Holofote', '#fff2c6', 0, 0.3, emit='#fff2c6', estr=3.0)
    mat('Tapete', '#3a2a5a', 0, 0.95)
    mat('Grade', '#4a4f55', 0.8, 0.4)
    for nm, hx in [TEAMS[t][0] for t in TEAMS] + [c for t in TEAMS for c in TEAMS[t][1]] + RANDOM:
        mat(nm, hx, 0, 0.75)
    # araras centrais com camisas comuns penduradas de lado
    for (x0, x1, z) in RACKS:
        box('arara_barra', 'Metal', x0, x1, 1.55, 1.58, z - 0.015, z + 0.015)
        for xx in (x0, x1):
            box('arara_pe', 'Metal', xx - 0.02, xx + 0.02, 0, 1.58, z - 0.02, z + 0.02)
            box('arara_base', 'Metal', xx - 0.03, xx + 0.03, 0, 0.04, z - 0.35, z + 0.35)
        x = x0 + 0.25
        while x < x1 - 0.2:
            c = RANDOM[rnd.randrange(len(RANDOM))][0]
            st = [RANDOM[rnd.randrange(len(RANDOM))][0]] if rnd.random() < 0.4 else []
            shirt('camisa', [c], st, x, 0.86, z, face='x', scale=1.05)
            x += 0.11
    # paredes com prateleiras e camisas expostas de frente
    for zw, face in ((-4.85, 'z'), (4.85, '-z')):
        box('painel', 'MadeiraClara', -6.6, 4.8, 0.0, 2.9, zw - 0.06 * (1 if zw < 0 else -1) - 0.03, zw + 0.03)
        for k, xx in enumerate([-5.6, -4.2, -0.6, 0.6, 3.6]):
            c = RANDOM[(k + (3 if zw > 0 else 0)) % len(RANDOM)][0]
            shirt('exposta', [c], [], xx, 1.3, zw + (0.08 if zw < 0 else -0.08), face=face)
        for yy in (0.4, 2.45):
            box('prateleira', 'Madeira', -6.6, 4.8, yy, yy + 0.04, (zw + 0.02) if zw < 0 else (zw - 0.42), (zw + 0.42) if zw < 0 else (zw - 0.02))
            for k in range(12):
                xx = -6.3 + k * 0.92
                col = RANDOM[(k * 3) % len(RANDOM)][0]
                zc = zw + (0.22 if zw < 0 else -0.22)
                box('dobrada', col, xx - 0.2, xx + 0.2, yy + 0.04, yy + 0.16, zc - 0.15, zc + 0.15)
    # as quatro camisas gaúchas (alvo da missão) em vitrines iluminadas
    for (x, z, team) in TARGETS:
        face = 'z' if z < 0 else '-z'
        (base, _), stripes = TEAMS[team]
        dz = 0.12 if z < 0 else -0.12
        box('vitrine_' + team, 'Balcao', x - 0.45, x + 0.45, 0.8, 0.84, z - 0.1, z + 0.1)
        shirt('alvo_' + team, [base], [s[0] for s in stripes], x, 1.05, z + dz, face=face, scale=1.15)
        box('holofote_' + team, 'Holofote', x - 0.12, x + 0.12, 2.55, 2.6, z + dz - 0.12, z + dz + 0.12)
    # manequins no corredor do meio
    for (x, z, c) in ((-1.0, 0.0, 'Amarelo'), (1.6, 0.0, 'Laranja')):
        box('man_base', 'Metal', x - 0.22, x + 0.22, 0, 0.04, z - 0.22, z + 0.22)
        box('man_haste', 'Metal', x - 0.02, x + 0.02, 0.04, 0.95, z - 0.02, z + 0.02)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, segments=16, ring_count=10, location=G(x, 1.3, z))
        t = bpy.context.active_object
        t.scale = (1.0, 0.65, 1.55)
        t.data.materials.append(MATS['Manequim'])
        shirt('man_camisa', [c], [], x, 0.98, z + 0.13, face='z', scale=1.0)
    # balcão do caixa, registradora e tela
    box('balcao', 'Balcao', -6.2, -4.6, 0, 1.05, 2.4, 4.2)
    box('balcao_tampo', 'MadeiraClara', -6.25, -4.55, 1.05, 1.1, 2.35, 4.25)
    box('caixa', 'Grade', -5.6, -5.2, 1.1, 1.3, 3.4, 3.8)
    box('tela', 'Tela', -5.55, -5.25, 1.3, 1.55, 3.45, 3.48)
    # provador com cortina
    box('provador_parede', 'MadeiraClara', 3.4, 3.45, 0, 2.3, 2.6, 4.4)
    box('cortina', 'Tapete', 3.45, 4.8, 0.2, 2.3, 2.6, 2.63)
    box('espelho', 'Espelho', 4.9, 4.93, 0.3, 2.0, -3.8, -2.6)
    # grade baixada na vitrine da frente (loja fechada de noite) e placa
    box('grade_frente', 'Grade', -6.98, -6.92, 0.0, 3.0, -4.8, 4.8)
    box('placa_loja', 'Placa', -6.9, -6.85, 2.6, 3.0, -2.0, 2.0)
    # câmera de segurança no canto
    box('cam_seg', 'Balcao', -6.6, -6.3, 3.0, 3.2, -4.6, -4.3)
    box('tapete', 'Tapete', -6.6, 4.8, 0.003, 0.008, -0.8, 0.8)


def merge_by_material(prefix):
    groups = {}
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.data.materials:
            key = o.data.materials[0].name
            if o.name.startswith('alvo_'):
                key = o.name.split('_')[1] + '@' + key  # cada camisa-alvo fica separada (o jogo some com ela ao pegar)
            groups.setdefault(key, []).append(o)
    for key, obs in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        if len(obs) > 1:
            bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = ('alvo_' + key.split('@')[0] + '_' + key.split('@')[1]) if '@' in key else f'{prefix}_{key}'


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    out = args[0] if args else '/tmp/loja_rival.glb'
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    build()
    merge_by_material('loja')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    if len(args) > 1:
        bpy.ops.wm.save_as_mainfile(filepath=args[1])
