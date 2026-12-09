"""Peças do corpo dos personagens de STEIN IN CAPÃO, modeladas por script no Blender.

Roda no Blender (Scripting → Run Script) ou com bpy:  python3 tools/blender/people.py saida.glb [saida.blend]

O jogo continua usando o esqueleto procedural (animações iguais); estas peças só trocam os
cilindros/esferas por formas de gente: tronco (masc., fem., barrigudo), quadril, braços,
antebraços, coxas, canelas, mãos com dedos, tênis (cabedal + sola), cabeça esculpida
(mesmo UV da esfera do three.js, então a textura do rosto continua encaixando), nariz e orelha.

Eixos: tudo é modelado em coordenadas do jogo (x = esquerda do personagem, y = cima, z = frente)
e convertido pro Blender (x, -z, y) na hora de criar a malha; o exportador glTF desfaz isso.
"""
import bpy, bmesh, math, sys
from mathutils import Vector


def G(x, y, z):
    """coordenada do jogo → Blender"""
    return Vector((x, -z, y))


def gauss(x, c, w):
    return math.exp(-((x - c) / w) ** 2)


def lerp(a, b, t):
    return a + (b - a) * t


def table(pts):
    """Interpolação suave (cosseno) numa tabela [(t, v), ...]."""
    def f(t):
        if t <= pts[0][0]:
            return pts[0][1]
        for (t0, v0), (t1, v1) in zip(pts, pts[1:]):
            if t <= t1:
                u = (t - t0) / (t1 - t0)
                u = (1 - math.cos(math.pi * u)) / 2
                return lerp(v0, v1, u)
        return pts[-1][1]
    return f


def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)


MATS = {}


def mat(name, color=(0.8, 0.8, 0.8)):
    if name not in MATS:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*color, 1)
        m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8
        MATS[name] = m
    return MATS[name]


def make(name, verts, faces, material, uvs=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([G(*v) for v in verts], [], faces)
    me.update()
    if uvs is not None:
        lay = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for k, li in enumerate(poly.loop_indices):
                lay.data[li].uv = uvs[poly.index][k]
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat(material))
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    orient_out(bm)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    return ob


def orient_out(bm, center=None):
    """Garante normais pra fora (o recalc às vezes vira a malha do avesso em cascas abertas e em polos fundidos)."""
    bm.normal_update()
    if center is None:
        center = sum((v.co for v in bm.verts), Vector()) / max(1, len(bm.verts))
    score = 0.0
    for f in bm.faces:
        score += f.normal.dot(f.calc_center_median() - center) * f.calc_area()
    if score < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.normal_update()


# ------------------------------------------------------------------ tronco / quadril (anéis)
def ring_solid(name, rings, seg, material, cap_top=True, cap_bot=True):
    """rings: lista de (y, função(ang) -> (x, z)) de baixo pra cima. ang = 0 é +x, pi/2 é a frente (+z)."""
    verts, faces = [], []
    for (y, fn) in rings:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            x, z = fn(a)
            verts.append((x, y, z))
    nr = len(rings)
    for r in range(nr - 1):
        for i in range(seg):
            i2 = (i + 1) % seg
            a, b = r * seg + i, r * seg + i2
            c, d = (r + 1) * seg + i2, (r + 1) * seg + i
            faces.append((a, b, c, d))
    if cap_bot:
        yb = rings[0][0]
        verts.append((sum(verts[i][0] for i in range(seg)) / seg, yb - 0.0, sum(verts[i][2] for i in range(seg)) / seg))
        cb = len(verts) - 1
        for i in range(seg):
            faces.append((cb, (i + 1) % seg, i))
    if cap_top:
        yt = rings[-1][0]
        base = (nr - 1) * seg
        verts.append((sum(verts[base + i][0] for i in range(seg)) / seg, yt, sum(verts[base + i][2] for i in range(seg)) / seg))
        ct = len(verts) - 1
        for i in range(seg):
            faces.append((ct, base + i, base + (i + 1) % seg))
    return make(name, verts, faces, material)


def superellipse(a, b, n, ang):
    c, s = math.cos(ang), math.sin(ang)
    x = a * math.copysign(abs(c) ** (2 / n), c)
    z = b * math.copysign(abs(s) ** (2 / n), s)
    return x, z


def torso(name, kind='m'):
    """Tronco normalizado: y 0..1 (comprimento do tronco), x e z em unidades do raio tr do jogo."""
    if kind == 'f':
        A = table([(0, 0.78), (0.14, 0.72), (0.32, 0.72), (0.5, 0.82), (0.64, 0.92), (0.76, 0.97), (0.86, 1.0), (0.92, 0.95), (0.96, 0.8), (1.0, 0.55), (1.03, 0.36), (1.05, 0.28)])
        B = table([(0, 0.6), (0.3, 0.58), (0.5, 0.62), (0.66, 0.66), (0.8, 0.66), (0.9, 0.6), (0.96, 0.52), (1.0, 0.42), (1.05, 0.28)])
    elif kind == 'h':
        A = table([(0, 1.0), (0.14, 1.04), (0.32, 1.08), (0.5, 1.08), (0.64, 1.07), (0.76, 1.1), (0.86, 1.12), (0.92, 1.08), (0.96, 0.92), (1.0, 0.62), (1.03, 0.42), (1.05, 0.31)])
        B = table([(0, 0.72), (0.2, 0.82), (0.36, 0.86), (0.52, 0.82), (0.66, 0.76), (0.8, 0.74), (0.9, 0.66), (0.96, 0.56), (1.0, 0.45), (1.05, 0.3)])
    else:
        A = table([(0, 0.86), (0.12, 0.82), (0.3, 0.84), (0.48, 0.94), (0.62, 1.06), (0.74, 1.15), (0.84, 1.2), (0.89, 1.18), (0.93, 1.06), (0.97, 0.82), (1.0, 0.58), (1.03, 0.4), (1.05, 0.3)])
        B = table([(0, 0.6), (0.3, 0.6), (0.5, 0.64), (0.66, 0.68), (0.78, 0.69), (0.88, 0.66), (0.95, 0.55), (1.0, 0.44), (1.05, 0.3)])

    def ring(y):
        a, b = A(y), B(y)
        n = 2.6 if y < 0.95 else 2.2

        def fn(ang):
            x, z = superellipse(a, b, n, ang)
            front = max(0.0, math.sin(ang))
            back = max(0.0, -math.sin(ang))
            # peitoral (dois volumes) e omoplatas; sulco da coluna
            if kind == 'f':
                chest = 0.20 * gauss(y, 0.70, 0.085) * (gauss(ang, math.pi / 2 - 0.42, 0.32) + gauss(ang, math.pi / 2 + 0.42, 0.32))
            else:
                chest = 0.045 * gauss(y, 0.74, 0.09) * (gauss(ang, math.pi / 2 - 0.45, 0.42) + gauss(ang, math.pi / 2 + 0.45, 0.42))
            belly = 0.0
            if kind == 'h':
                belly = 0.22 * gauss(y, 0.34, 0.2) * gauss(ang, math.pi / 2, 0.9)
            blades = 0.05 * gauss(y, 0.78, 0.09) * (gauss(ang, -math.pi / 2 - 0.55, 0.35) + gauss(ang, -math.pi / 2 + 0.55, 0.35))
            spine = -0.035 * gauss(ang, -math.pi / 2, 0.16) * (1 if y < 0.9 else 0.3)
            # trapézio: ombro desce do pescoço
            z += (chest + belly) * front * b * 1.6
            z -= (blades + spine) * back * b * 1.6 if False else 0
            if back > 0:
                z -= (blades + spine) * b * 1.4 * back
            return x, z
        return (y, fn)

    ys = [i / 19 * 1.05 for i in range(20)]
    return ring_solid(name, [ring(y) for y in ys], 24, 'Top')


def hips():
    """Quadril/bermuda em unidades de tr, origem na altura das juntas do quadril."""
    A = table([(-0.6, 0.25), (-0.5, 0.5), (-0.36, 0.7), (-0.15, 0.84), (0.1, 0.88), (0.3, 0.87), (0.45, 0.85)])
    B = table([(-0.6, 0.24), (-0.5, 0.42), (-0.36, 0.56), (-0.15, 0.63), (0.1, 0.63), (0.3, 0.61), (0.45, 0.6)])

    def ring(y):
        a, b = A(y), B(y)

        def fn(ang):
            x, z = superellipse(a, b, 2.5, ang)
            if math.sin(ang) < 0:  # glúteo
                z -= 0.16 * b * gauss(y, -0.2, 0.2) * (gauss(ang, -math.pi / 2 - 0.5, 0.45) + gauss(ang, -math.pi / 2 + 0.5, 0.45)) * 0.8
            return x, z
        return (y, fn)

    ys = [-0.6 + i / 12 * 1.05 for i in range(13)]
    return ring_solid('Hips', [ring(y) for y in ys], 22, 'Bottom')


# ------------------------------------------------------------------ membros
def limb(name, length, r, prof, ell=(1.0, 1.0), bulge=None, seg=14, rings=10, material='Skin', t_end=1.0, open_bottom=False):
    """Membro pendurado: topo em y=0, ponta em y=-length, com domos nas pontas.
    prof(t) = multiplicador do raio ao longo do membro; bulge(t, ang) = volume extra (músculo)."""
    pts = []
    r0 = r * prof(0)
    r1 = r * prof(1)
    nd = 3
    # domo de cima
    for k in range(nd):
        u = k / nd
        th = (math.pi / 2) * (1 - u)
        pts.append((math.sin(math.pi / 2 - th) * 0 + r0 * math.cos(th), r0 * math.sin(th) * 0.85, 'top', u))
    for i in range(rings + 1):
        t = i / rings * t_end
        pts.append((r * prof(t), -length * t, 'mid', t))
    if not open_bottom:
        for k in range(1, nd + 1):
            u = k / nd
            th = (math.pi / 2) * u
            pts.append((r1 * math.cos(th), -length - r1 * math.sin(th) * 0.85, 'bot', u))
    verts, faces = [], []
    for (rad, y, part, t) in pts:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            rr = max(rad, 1e-4)
            x = rr * math.cos(a) * ell[0]
            z = rr * math.sin(a) * ell[1]
            if bulge and part == 'mid':
                k = bulge(t, a)
                x += math.cos(a) * k * r
                z += math.sin(a) * k * r
            verts.append((x, y, z))
    n = len(pts)
    for j in range(n - 1):
        for i in range(seg):
            i2 = (i + 1) % seg
            faces.append((j * seg + i, j * seg + i2, (j + 1) * seg + i2, (j + 1) * seg + i))
    # fecha os polos
    verts.append((0, pts[0][1] + 0.0, 0))
    top = len(verts) - 1
    for i in range(seg):
        faces.append((top, (i + 1) % seg, i))
    if not open_bottom:
        verts.append((0, pts[-1][1], 0))
        bot = len(verts) - 1
        base = (n - 1) * seg
        for i in range(seg):
            faces.append((bot, base + i, base + (i + 1) % seg))
    ob = make(name, verts, faces, material)
    # remove o primeiro anel duplicado do polo (raio 0) com merge
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    orient_out(bm)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def limbs():
    F = math.pi / 2  # frente (+z)
    B = -math.pi / 2
    limb('UpperArm', 0.29, 0.055, table([(0, 1.0), (0.12, 1.04), (0.35, 0.98), (0.65, 0.9), (0.9, 0.84), (1, 0.84)]), ell=(1.0, 0.94),
         bulge=lambda t, a: 0.10 * gauss(t, 0.45, 0.2) * gauss(a, F, 0.7) + 0.08 * gauss(t, 0.08, 0.12) * gauss(a, 0, 0.9) + 0.05 * gauss(t, 0.45, 0.25) * gauss(a, B, 0.8))
    # manga curta: tubo um pouco mais largo que o braço, aberto embaixo com a barra levemente aberta
    ua = table([(0, 1.0), (0.12, 1.04), (0.35, 0.98), (0.65, 0.9), (0.9, 0.84), (1, 0.84)])
    limb('Sleeve', 0.29, 0.055, lambda t: 1.14 * ua(t) + 0.06 * max(0.0, (t - 0.36) / 0.08), ell=(1.0, 0.96), t_end=0.44, open_bottom=True,
         bulge=lambda t, a: 0.06 * gauss(t, 0.08, 0.12) * gauss(a, 0, 0.9), material='Top', rings=5)
    limb('Forearm', 0.27, 0.046, table([(0, 1.0), (0.18, 1.06), (0.45, 0.96), (0.8, 0.78), (1, 0.74)]), ell=(1.0, 0.82),
         bulge=lambda t, a: 0.08 * gauss(t, 0.22, 0.18) * (gauss(a, 0.4, 0.8) + gauss(a, F + 0.6, 0.6)))
    limb('Thigh', 0.42, 0.075, table([(0, 1.0), (0.2, 1.0), (0.55, 0.92), (0.85, 0.8), (1, 0.78)]), ell=(0.96, 1.0),
         bulge=lambda t, a: 0.08 * gauss(t, 0.35, 0.25) * gauss(a, F, 0.8) + 0.04 * gauss(t, 0.3, 0.25) * gauss(a, 0, 0.7), material='Bottom')
    limb('Shin', 0.40, 0.058, table([(0, 1.0), (0.12, 0.98), (0.3, 1.0), (0.6, 0.82), (0.88, 0.62), (1, 0.6)]), ell=(0.92, 1.0),
         bulge=lambda t, a: 0.16 * gauss(t, 0.3, 0.17) * gauss(a, B, 0.9) + 0.04 * gauss(t, 0.05, 0.1) * gauss(a, F, 0.6))


# ------------------------------------------------------------------ metaball (mão, tênis, nariz, orelha)
def meta(name, elems, res=0.004, material='Skin', decimate=None):
    mb = bpy.data.metaballs.new(name)
    mb.resolution = res
    mb.render_resolution = res
    mb.threshold = 0.6
    ob = bpy.data.objects.new(name + '_mb', mb)
    bpy.context.scene.collection.objects.link(ob)
    for e in elems:
        el = mb.elements.new(type=e.get('type', 'BALL'))
        el.co = G(*e['co'])
        el.radius = e['r']
        if 'size' in e:
            sx, sy, sz = e['size']
            # tamanhos dados em (x, y, z) do jogo → Blender (x, z, y)
            el.size_x, el.size_y, el.size_z = sx, sz, sy
        if 'rot' in e:
            el.rotation = e['rot']
        el.stiffness = e.get('stiff', 2.0)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob, do_unlink=True)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.clear()
    me.materials.append(mat(material))
    for p in me.polygons:
        p.use_smooth = True
    if decimate:
        m = o.modifiers.new('dec', 'DECIMATE')
        m.ratio = decimate
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        o.modifiers.clear()
        o.data = me2
        for p in me2.polygons:
            p.use_smooth = True
    return o


def quat_y_to(dx, dy, dz):
    """Quaternion (Blender) que gira o eixo X local pra direção dada em coordenadas do jogo."""
    d = G(dx, dy, dz).normalized()
    return Vector((1, 0, 0)).rotation_difference(d)


def hand(K=1.0):
    """Mão esquerda relaxada (palma virada pro corpo = -x). Pulso na origem, dedos pra baixo (-y). Metros, pessoa de 1,72 m."""
    E = []
    # palma
    E.append({'type': 'ELLIPSOID', 'co': (0, -0.05, 0.0), 'r': 0.03, 'size': (0.42, 1.25, 1.3)})
    E.append({'type': 'ELLIPSOID', 'co': (0.002, -0.02, 0.0), 'r': 0.026, 'size': (0.5, 0.8, 1.0)})
    # quatro dedos (curvadinhos pra dentro)
    for k, (zz, ln) in enumerate([(0.026, 0.07), (0.009, 0.08), (-0.008, 0.077), (-0.024, 0.063)]):
        y0 = -0.085
        segs = 3
        px, py = 0.0, y0
        for s in range(segs):
            ang = 0.12 + s * 0.22
            l = ln / segs
            nx, ny = px - math.sin(ang) * l * 0.55, py - math.cos(ang) * l
            mx, my = (px + nx) / 2, (py + ny) / 2
            E.append({'type': 'CAPSULE', 'co': (mx, my, zz), 'r': 0.0085 - s * 0.0008, 'size': (l * 0.5, 0.0, 0.0), 'rot': quat_y_to(nx - px, ny - py, 0), 'stiff': 1.6})
            px, py = nx, ny
    # polegar (sai da frente da palma, apontando pra baixo e pra frente)
    E.append({'type': 'CAPSULE', 'co': (-0.008, -0.045, 0.037), 'r': 0.011, 'size': (0.018, 0, 0), 'rot': quat_y_to(-0.3, -0.7, 0.5), 'stiff': 1.6})
    E.append({'type': 'CAPSULE', 'co': (-0.016, -0.07, 0.046), 'r': 0.009, 'size': (0.014, 0, 0), 'rot': quat_y_to(-0.4, -0.9, 0.2), 'stiff': 1.6})
    # punho (encaixa no antebraço)
    E.append({'type': 'ELLIPSOID', 'co': (0, -0.005, 0), 'r': 0.024, 'size': (0.75, 0.8, 1.0)})
    for e in E:
        e['co'] = tuple(c * K for c in e['co'])
        e['r'] *= K
        if 'size' in e and e.get('type') == 'CAPSULE':
            e['size'] = tuple(c * K for c in e['size'])
    return meta('Hand', E, res=0.0035 * K, decimate=0.22)


def shoe():
    """Tênis esquerdo; tornozelo na origem (y = 0), sola em y = -0.05, bico em +z. Metros (1,72 m)."""
    up = []
    up.append({'type': 'ELLIPSOID', 'co': (0, -0.008, -0.04), 'r': 0.05, 'size': (0.92, 0.85, 0.95)})  # calcanhar
    up.append({'type': 'ELLIPSOID', 'co': (0, -0.014, 0.045), 'r': 0.056, 'size': (0.9, 0.62, 1.45)})  # peito do pé
    up.append({'type': 'ELLIPSOID', 'co': (0.003, -0.026, 0.135), 'r': 0.046, 'size': (1.0, 0.55, 1.1)})  # bico
    up.append({'type': 'ELLIPSOID', 'co': (0, 0.022, -0.022), 'r': 0.044, 'size': (0.95, 0.75, 0.95)})  # gola no tornozelo
    upper = meta('ShoeUpper', up, res=0.006, material='Shoe', decimate=0.18)
    # sola: anel achatado em volta (loft)
    pts = []
    for i in range(28):
        a = 2 * math.pi * i / 28
        # contorno de pé visto de cima (mais largo na frente)
        z = 0.055 + 0.13 * math.sin(a)
        w = 0.047 + 0.01 * math.sin(a) + 0.006 * math.sin(2 * a)
        x = w * math.cos(a) + (0.006 if math.sin(a) > 0 else 0) * math.cos(a)
        pts.append((x, z))
    verts, faces = [], []
    for (y, k) in ((-0.055, 0.97), (-0.052, 1.0), (-0.036, 1.03), (-0.03, 1.0)):
        for (x, z) in pts:
            verts.append((x * k, y, (z - 0.055) * k + 0.055))
    n = len(pts)
    for j in range(3):
        for i in range(n):
            i2 = (i + 1) % n
            faces.append((j * n + i, j * n + i2, (j + 1) * n + i2, (j + 1) * n + i))
    verts.append((0, -0.055, 0.055))
    c = len(verts) - 1
    for i in range(n):
        faces.append((c, (i + 1) % n, i))
    verts.append((0, -0.03, 0.055))
    c2 = len(verts) - 1
    for i in range(n):
        faces.append((c2, 3 * n + i, 3 * n + (i + 1) % n))
    sole = make('ShoeSole', verts, faces, 'Sole')
    return upper, sole


def nose():
    """Nariz (base na pele em z = 0, ponta pra +z). Metros (1,72 m)."""
    E = [
        {'type': 'CAPSULE', 'co': (0, 0.008, 0.004), 'r': 0.0075, 'size': (0.012, 0, 0), 'rot': quat_y_to(0, 1, -0.35)},  # dorso
        {'type': 'BALL', 'co': (0, -0.008, 0.016), 'r': 0.012},  # ponta
        {'type': 'ELLIPSOID', 'co': (0.011, -0.012, 0.008), 'r': 0.009, 'size': (1.0, 0.8, 1.0)},  # asas
        {'type': 'ELLIPSOID', 'co': (-0.011, -0.012, 0.008), 'r': 0.009, 'size': (1.0, 0.8, 1.0)},
        {'type': 'ELLIPSOID', 'co': (0, -0.002, -0.004), 'r': 0.014, 'size': (1.2, 1.6, 0.6)},  # base que entra no rosto
    ]
    return meta('Nose', E, res=0.0016, decimate=0.5)


def ear():
    """Orelha esquerda (presa em x = 0, virada pra +x). Metros."""
    E = [
        {'type': 'ELLIPSOID', 'co': (0.004, 0.004, -0.004), 'r': 0.034, 'size': (0.34, 1.0, 0.66)},
        {'type': 'ELLIPSOID', 'co': (0.008, -0.022, 0.0), 'r': 0.012, 'size': (0.5, 1.0, 0.8)},  # lóbulo
        {'type': 'ELLIPSOID', 'co': (-0.002, 0.0, 0.0), 'r': 0.016, 'size': (0.5, 1.2, 0.8), 'stiff': 1.0},
    ]
    o = meta('Ear', E, res=0.0018, decimate=0.5)
    # concha: afunda o meio da orelha
    for v in o.data.vertices:
        gx, gy, gz = v.co.x, v.co.z, -v.co.y
        if gx > 0.006:
            d = math.exp(-((gy - 0.004) / 0.012) ** 2 - ((gz + 0.002) / 0.01) ** 2)
            v.co.x -= 0.005 * d
    return o


# ------------------------------------------------------------------ cabeça esculpida
def head_shape(th, ph):
    # direção
    x = -math.cos(ph) * math.sin(th)
    y = math.cos(th)
    z = math.sin(ph) * math.sin(th)
    r = 1.0
    front = max(0.0, z)
    side = abs(x)
    low = max(0.0, -y)
    # mandíbula afina embaixo dos lados e o queixo avança
    r -= 0.10 * low ** 1.3 * side ** 1.2
    r += 0.05 * gauss(th, 0.80 * math.pi, 0.07 * math.pi) * gauss(ph, math.pi / 2, 0.35)
    # bochecha / maçã do rosto
    r += 0.035 * gauss(th, 0.57 * math.pi, 0.07 * math.pi) * (gauss(ph, math.pi / 2 - 0.62, 0.22) + gauss(ph, math.pi / 2 + 0.62, 0.22))
    # arco das sobrancelhas e órbitas
    r += 0.03 * gauss(th, 0.405 * math.pi, 0.035 * math.pi) * (gauss(ph, math.pi / 2 - 0.36, 0.3) + gauss(ph, math.pi / 2 + 0.36, 0.3))
    r -= 0.02 * gauss(th, 0.47 * math.pi, 0.035 * math.pi) * (gauss(ph, math.pi / 2 - 0.36, 0.14) + gauss(ph, math.pi / 2 + 0.36, 0.14))
    # têmporas um pouco achatadas, nuca arredondada
    r -= 0.035 * gauss(th, 0.42 * math.pi, 0.12 * math.pi) * side ** 2 * front
    r += 0.03 * gauss(th, 0.45 * math.pi, 0.15 * math.pi) * max(0.0, -z)
    # topo levemente achatado
    r -= 0.03 * max(0.0, y) ** 4
    # pescoço: embaixo de tudo entra um pouco
    r -= 0.06 * gauss(th, math.pi, 0.1 * math.pi)
    return Vector((x * r * 0.93, y * r * 1.07, z * r))



def head(W=40, H=26):
    """Esfera do three.js (mesma parametrização e UV) esculpida: mandíbula, queixo, maçãs, testa, nuca.
    Já vem com a escala (0.93, 1.07, 1) que o jogo usa; raio 1 (o jogo multiplica por hr)."""
    shape = head_shape

    verts, faces, uvs = [], [], []
    for iy in range(H + 1):
        th = math.pi * iy / H
        for ix in range(W):
            ph = 2 * math.pi * ix / W
            verts.append(tuple(shape(th, ph)))
    idx = lambda iy, ix: iy * W + (ix % W)
    for iy in range(H):
        for ix in range(W):
            a, b = idx(iy, ix), idx(iy, ix + 1)
            c, d = idx(iy + 1, ix + 1), idx(iy + 1, ix)
            u0, u1 = ix / W, (ix + 1) / W
            v0, v1 = iy / H, (iy + 1) / H  # UV do Blender v = theta/pi (o glTF inverte pra 1 - theta/pi, igual à esfera do three)
            if iy == 0:
                faces.append((a, c, d))
                uvs.append([(u0 + 0.5 / W, v0), (u1, v1), (u0, v1)])
            elif iy == H - 1:
                faces.append((a, b, d))
                uvs.append([(u0, v0), (u1, v0), (u0 + 0.5 / W, v1)])
            else:
                faces.append((a, b, c, d))
                uvs.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    # (a lista de UV está na ordem dos vértices de cada face; o glTF espera V invertido)
    ob = make('Head', [(v[0], v[1], v[2]) for v in verts], faces, 'Face', uvs=[[(u, 1 - v) for (u, v) in f] for f in uvs])
    # polos: funde os vértices repetidos do topo e da base (sem mexer no UV)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    top = [v for v in bm.verts if v.co.z > 1.069]
    bot = [v for v in bm.verts if v.co.z < -0.99 * 1.07 * 0.94]
    bmesh.ops.pointmerge(bm, verts=top, merge_co=Vector((0, 0, 1.07)))
    if bot:
        c = sum((v.co for v in bot), Vector()) / len(bot)
        bmesh.ops.pointmerge(bm, verts=bot, merge_co=c)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    orient_out(bm, Vector((0, 0, 0)))
    bm.to_mesh(ob.data)
    bm.free()
    return ob


# ------------------------------------------------------------------ cabelos (raio da cabeça = 1)
def dphi(ph):
    """distância angular até a frente do rosto (0 = frente, pi = nuca)"""
    d = abs((ph - math.pi / 2 + math.pi) % (2 * math.pi) - math.pi)
    return d


def smooth01(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def hairline(kind):
    P = math.pi
    if kind == 'fringe':  # franja reta até a sobrancelha (Stein)
        return table([(0, 0.405 * P), (0.55, 0.405 * P), (0.85, 0.42 * P), (1.12, 0.52 * P), (1.32, 0.47 * P), (1.75, 0.5 * P), (2.3, 0.64 * P), (P, 0.71 * P)])
    if kind == 'bowl':
        return table([(0, 0.40 * P), (0.9, 0.40 * P), (1.15, 0.47 * P), (1.4, 0.5 * P), (1.8, 0.52 * P), (2.4, 0.66 * P), (P, 0.71 * P)])
    if kind == 'covers':  # cobre as orelhas (ondulado médio)
        return table([(0, 0.34 * P), (0.5, 0.36 * P), (0.95, 0.41 * P), (1.25, 0.5 * P), (1.5, 0.6 * P), (1.8, 0.65 * P), (2.3, 0.72 * P), (P, 0.76 * P)])
    # curto normal: entradinhas, costeleta na frente da orelha, nuca
    return table([(0, 0.335 * P), (0.45, 0.35 * P), (0.85, 0.40 * P), (1.08, 0.53 * P), (1.25, 0.47 * P), (1.75, 0.47 * P), (2.3, 0.62 * P), (P, 0.70 * P)])


def hair_shell(name, kind, thick, ridge=0.012, nridge=24, zig=0.0, W=56, H=22, seed=1, lip=True, edge_fn=None):
    """Casca de cabelo sobre a cabeça esculpida, com a borda seguindo a linha do cabelo (sem serrilhado).
    thick(th, ph, dp) = volume em raios da cabeça. zig = pontinhas na franja (frente)."""
    import random
    rnd = random.Random(seed)
    jit = [rnd.uniform(-1, 1) for _ in range(nridge + 1)]
    hl = hairline(kind)
    verts, faces = [], []
    rows = H + 1 + (1 if lip else 0)
    for ix in range(W):
        ph = 2 * math.pi * ix / W
        dp = dphi(ph)
        edge = edge_fn(ph, dp) if edge_fn else hl(dp)
        if zig and dp < 1.05:
            edge += zig * (1 if ix % 2 else -0.6) * (1 - dp / 1.05)
        k = ph / (2 * math.pi) * nridge
        i0 = int(k) % nridge
        band = 0.5 - 0.5 * math.cos(2 * math.pi * (k - int(k)))
        rid = ridge * band * (1 + 0.6 * jit[i0])
        for iy in range(H + 1):
            u = iy / H
            th = edge * u
            t = (thick(th, ph, dp) + rid) * (0.35 + 0.65 * smooth01(1.0, 0.7, u))
            p = head_shape(th, ph)
            n = Vector((p.x / 0.93, p.y / 1.07, p.z)).normalized()
            verts.append(tuple(p + n * (0.012 + max(0.0, t))))
        if lip:  # fecha a ponta encostando na pele
            p = head_shape(edge + 0.004, ph)
            n = Vector((p.x / 0.93, p.y / 1.07, p.z)).normalized()
            verts.append(tuple(p + n * 0.006))
    for ix in range(W):
        ix2 = (ix + 1) % W
        for iy in range(rows - 1):
            a, b = ix * rows + iy, ix2 * rows + iy
            faces.append((a, b, b + 1, a + 1))
    ob = make(name, verts, faces, 'Hair')
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    orient_out(bm, Vector((0, 0, 0)))
    bm.to_mesh(ob.data)
    bm.free()
    for poly in ob.data.polygons:
        poly.use_smooth = True
    return ob


def curtain(name, th0, length, flare, wave=0.0, front_open=0.95, W=36, H=12, base=0.0, part_line=False):
    """Cabelo comprido caindo atrás e dos lados: anel em th0 descendo 'length' (raios), aberto na frente."""
    verts, faces = [], []
    cols = []
    for ix in range(W + 1):
        dp_min = front_open
        ph = math.pi / 2 + dp_min + (2 * math.pi - 2 * dp_min) * ix / W
        cols.append(ph)
    for iy in range(H + 1):
        u = iy / H
        for ph in cols:
            p = head_shape(th0, ph)
            n = Vector((p.x / 0.93, 0, p.z)).normalized()
            out = 0.16 + base + flare * u ** 1.3 + wave * math.sin(u * 9 + ph * 3) * u
            q = Vector((p.x, p.y, p.z)) + n * out
            q.y -= length * u
            verts.append((q.x, q.y, q.z))
    for iy in range(H):
        for ix in range(W):
            a = iy * (W + 1) + ix
            faces.append((a, a + 1, a + W + 2, a + W + 1))
    ob = make(name, verts, faces, 'Hair')
    return ob


def metaball_hair(name, centers, res=0.03):
    E = [{'type': 'BALL', 'co': c, 'r': r, 'stiff': 1.8} for (c, r) in centers]
    return meta(name, E, res=res, material='Hair', decimate=0.2)


def join_objs(name, obs):
    bm = bmesh.new()
    for o in obs:
        bm.from_mesh(o.data)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for o in obs:
        bpy.data.objects.remove(o, do_unlink=True)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat('Hair'))
    for p in me.polygons:
        p.use_smooth = True
    return ob


def on_head(th, ph, out):
    p = head_shape(th, ph)
    n = Vector((p.x / 0.93, p.y / 1.07, p.z)).normalized()
    q = p + n * out
    return (q.x, q.y, q.z)


def hairs():
    import random
    P = math.pi
    top = lambda th: smooth01(0.55 * P, 0.1 * P, th)
    # curto (Erik e a maioria)
    hair_shell('Hair_short', 'short', lambda th, ph, dp: 0.07 + 0.11 * top(th) + 0.03 * smooth01(1.2, 0.2, dp) * top(th), ridge=0.014, seed=2)
    # máquina
    hair_shell('Hair_buzz', 'short', lambda th, ph, dp: 0.022, ridge=0.003, nridge=24, seed=3)
    # tigelinha (Leandro)
    hair_shell('Hair_bowl', 'bowl', lambda th, ph, dp: 0.14 + 0.06 * top(th), ridge=0.01, nridge=24, seed=4)
    # Stein: liso, franja reta penteada pra frente, laterais retas
    hair_shell('Hair_stein', 'fringe', lambda th, ph, dp: 0.1 + 0.12 * top(th) + 0.04 * smooth01(0.42 * P, 0.30 * P, th) * smooth01(1.0, 0.3, dp), ridge=0.016, nridge=24, zig=0.012 * P, seed=5)
    # ondulado médio cobrindo as orelhas (+ pontas pintadas do Caletti)
    wav = lambda th, ph, dp: 0.12 + 0.1 * top(th) + 0.03 * math.sin(th * 14 + ph * 5)
    hair_shell('Hair_wavy', 'covers', wav, ridge=0.02, nridge=24, seed=6)
    tips = hair_shell('HairTips_wavy', 'covers', lambda th, ph, dp: wav(th, ph, dp) + 0.012, ridge=0.02, nridge=24, seed=6)
    # só a faixa das pontas
    me = tips.data
    bm = bmesh.new()
    bm.from_mesh(me)
    dead = []
    for f in bm.faces:
        c = f.calc_center_median()
        # c em Blender (x, -z, y): altura do jogo = c.z
        if c.z > -0.05:
            dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.to_mesh(me)
    bm.free()
    # ondulado comprido (Giovani): casca + volume caindo atrás até o ombro, com mechas dos lados
    def back_mass(name, wide, length, wavy, seed):
        r = random.Random(seed)
        E = []
        n = 9
        for k in range(n):
            u = k / (n - 1)
            y = 0.15 - length * u
            z = -0.72 - 0.42 * min(1.0, u * 1.6)
            sx = wide * (1 - 0.25 * u) + (r.uniform(-0.06, 0.06) if wavy else 0)
            E.append({'type': 'ELLIPSOID', 'co': (r.uniform(-0.04, 0.04) if wavy else 0, y, z), 'r': 0.95, 'size': (sx, 0.62, 0.42), 'stiff': 2.0})
        for sxn in (1, -1):  # mechas na frente dos ombros
            for k in range(4):
                u = k / 3
                E.append({'type': 'BALL', 'co': (sxn * (0.78 + 0.05 * u), -0.35 - 0.95 * u, -0.25 - 0.15 * u + (r.uniform(-0.05, 0.05) if wavy else 0)), 'r': 0.36 - 0.04 * u, 'stiff': 2.0})
        return meta(name, E, res=0.045, material='Hair', decimate=0.25)
    a = hair_shell('Hair_wavyLong_a', 'covers', lambda th, ph, dp: 0.13 + 0.1 * top(th) + 0.03 * math.sin(th * 12 + ph * 4), ridge=0.02, nridge=24, seed=7)
    b = back_mass('Hair_wavyLong_b', 0.95, 2.0, True, 7)
    join_objs('Hair_wavyLong', [a, b])
    # liso comprido (mulheres)
    a = hair_shell('Hair_long_a', 'covers', lambda th, ph, dp: 0.09 + 0.06 * top(th), ridge=0.01, nridge=24, seed=8)
    b = back_mass('Hair_long_b', 0.9, 2.5, False, 8)
    join_objs('Hair_long', [a, b])
    # rabo de cavalo e coque: puxado pra trás bem rente
    rnd = random.Random(9)
    a = hair_shell('Hair_ponytail_a', 'short', lambda th, ph, dp: 0.06 + 0.05 * top(th), ridge=0.008, nridge=24, seed=9)
    pts = [(on_head(0.5 * P, 3 * P / 2, 0.15), 0.5)]
    for k in range(8):
        y = 0.05 - k * 0.2
        pts.append(((0.0, y - 0.12, -1.16 - 0.04 * k), 0.46 - k * 0.03))
    b = metaball_hair('Hair_ponytail_b', pts, res=0.035)
    join_objs('Hair_ponytail', [a, b])
    a = hair_shell('Hair_bun_a', 'short', lambda th, ph, dp: 0.06 + 0.05 * top(th), ridge=0.008, nridge=24, seed=10)
    b = metaball_hair('Hair_bun_b', [(on_head(0.22 * P, 3 * P / 2, 0.22), 0.34), (on_head(0.18 * P, 3 * P / 2 + 0.3, 0.22), 0.2), (on_head(0.18 * P, 3 * P / 2 - 0.3, 0.22), 0.2)], res=0.035)
    join_objs('Hair_bun', [a, b])
    # Suminsky: laterais raspadas (degradê) e o topo cheio de cachos caindo na testa
    a = hair_shell('Hair_curlyTop_a', 'short', lambda th, ph, dp: 0.02 + 0.03 * top(th), ridge=0.004, nridge=24, seed=11)
    balls = []
    for i in range(160):
        th = 0.02 * P + 0.31 * P * math.sqrt(rnd.random())
        ph = rnd.uniform(0, 2 * P)
        dp = dphi(ph)
        if th > 0.24 * P and dp > 1.2:
            continue
        balls.append((on_head(th, ph, 0.13 + 0.06 * rnd.random()), 0.17 + 0.05 * rnd.random()))
    for i in range(9):  # cachos na testa
        ph = P / 2 + (i - 4) * 0.14 + rnd.uniform(-0.04, 0.04)
        balls.append((on_head(0.335 * P + rnd.uniform(0, 0.03) * P, ph, 0.1), 0.13 + 0.03 * rnd.random()))
    b = metaball_hair('Hair_curlyTop_b', balls, res=0.035)
    join_objs('Hair_curlyTop', [a, b])
    # Gacki: liso, jogado pra um lado (franja diagonal caindo sobre um olho)
    base_hl = hairline('short')

    def sweep_edge(ph, dp):
        e = base_hl(dp)
        if dp < 1.0:
            side = math.cos(ph)  # -1/+1 = lados da testa
            e += (0.07 * P) * max(0.0, -side) * (1 - dp)  # cai mais de um lado
        return e
    hair_shell('Hair_sweep', 'short', lambda th, ph, dp: 0.08 + 0.12 * top(th) + 0.05 * max(0.0, math.cos(ph + 0.4)) * top(th), ridge=0.014, zig=0.006 * P, seed=13, edge_fn=sweep_edge)
    # cacheado com degradê (menor)
    a = hair_shell('Hair_curlyFade_a', 'short', lambda th, ph, dp: 0.02 + 0.02 * top(th), ridge=0.004, nridge=24, seed=12)
    balls = [(on_head(0.02 * P + 0.26 * P * math.sqrt(rnd.random()), rnd.uniform(0, 2 * P), 0.1), 0.15 + 0.03 * rnd.random()) for _ in range(110)]
    b = metaball_hair('Hair_curlyFade_b', balls, res=0.03)
    join_objs('Hair_curlyFade', [a, b])


def build():
    clear()
    mat('Skin', (0.85, 0.62, 0.48))
    mat('Top', (0.2, 0.4, 0.8))
    mat('Bottom', (0.15, 0.17, 0.2))
    mat('Shoe', (0.15, 0.15, 0.15))
    mat('Sole', (0.95, 0.95, 0.95))
    mat('Face', (0.85, 0.62, 0.48))
    mat('Hair', (0.25, 0.17, 0.1))
    torso('Torso', 'm')
    torso('TorsoF', 'f')
    torso('TorsoHeavy', 'h')
    hips()
    limbs()
    hand()
    shoe()
    nose()
    ear()
    head()
    hairs()


def preview(path):
    """Monta um boneco de teste (proporções do jogo pra 1,72 m) e renderiza."""
    tr, tl = 0.16, 0.5
    leg = 0.86
    parts = []

    def inst(name, loc, scale=(1, 1, 1), mirror=False):
        o = bpy.data.objects[name].copy()
        o.data = bpy.data.objects[name].data
        bpy.context.scene.collection.objects.link(o)
        o.location = G(*loc)
        sx, sy, sz = scale
        o.scale = (sx * (-1 if mirror else 1), sz, sy)
        parts.append(o)
        return o
    inst('Torso', (0, leg + 0.02, 0), (tr, tl, tr))
    inst('Hips', (0, leg + 0.01, 0), (tr, tr, tr))
    for sx in (1, -1):
        sh = (sx * 0.2, leg + tl - 0.05, 0)
        inst('UpperArm', sh, mirror=sx < 0)
        el = (sh[0], sh[1] - 0.29, 0)
        inst('Forearm', el, mirror=sx < 0)
        inst('Hand', (el[0], el[1] - 0.29, 0), mirror=sx < 0)
        hip = (sx * 0.09, leg, 0)
        inst('Thigh', hip, mirror=sx < 0)
        kn = (hip[0], leg - 0.42, 0)
        inst('Shin', kn, mirror=sx < 0)
        inst('ShoeUpper', (kn[0], kn[1] - 0.40, 0), mirror=sx < 0)
        inst('ShoeSole', (kn[0], kn[1] - 0.40, 0), mirror=sx < 0)
        inst('Ear', (sx * 0.112 * 0.92, leg + tl + 0.07 + 0.106, -0.008), mirror=sx < 0)
    hr = 0.112
    inst('Head', (0, leg + tl + 0.07 + hr * 0.95, 0), (hr, hr, hr))
    inst('Nose', (0, leg + tl + 0.07 + hr * 0.95 - 0.015, hr * 0.98), )
    for n in ('Torso', 'TorsoF', 'TorsoHeavy', 'Hips', 'UpperArm', 'Forearm', 'Thigh', 'Shin', 'Hand', 'ShoeUpper', 'ShoeSole', 'Nose', 'Ear', 'Head'):
        bpy.data.objects[n].hide_render = True
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c')
    co = bpy.data.objects.new('C', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    co.location = (1.6, -2.6, 1.3)
    co.rotation_euler = (Vector((0, 0, 0.95)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    cam.lens = 45
    for rot, en in (((0.7, 0.2, 0.6), 3.0), ((1.0, 0, -2.4), 1.0)):
        l = bpy.data.lights.new('s', 'SUN')
        l.energy = en
        lo = bpy.data.objects.new('S', l)
        lo.rotation_euler = rot
        sc.collection.objects.link(lo)
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.color = (0.6, 0.65, 0.7)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 16
    sc.render.resolution_x, sc.render.resolution_y = 640, 720
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in parts:
        bpy.data.objects.remove(o, do_unlink=True)
    for n in ('Torso', 'TorsoF', 'TorsoHeavy', 'Hips', 'UpperArm', 'Forearm', 'Thigh', 'Shin', 'Hand', 'ShoeUpper', 'ShoeSole', 'Nose', 'Ear', 'Head'):
        bpy.data.objects[n].hide_render = False


def preview_heads(path):
    styles = ['stein', 'short', 'curlyTop', 'bowl', 'wavy', 'wavyLong', 'long', 'ponytail']
    sc = bpy.context.scene
    tmp = []
    for i, st in enumerate(styles):
        x = (i % 4) * 2.6 - 3.9
        y = -(i // 4) * 3.2
        for n in ('Head', 'Hair_' + st):
            o = bpy.data.objects[n].copy()
            o.data = bpy.data.objects[n].data
            sc.collection.objects.link(o)
            o.location = (x, 0, y)
            o.rotation_euler = (0, 0, 0.5)
            tmp.append(o)
    for o in bpy.data.objects:
        if o not in tmp and o.type == 'MESH':
            o.hide_render = True
    cam = bpy.data.cameras.new('c2')
    co = bpy.data.objects.new('C2', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    co.location = (0, -14, -1.6)
    co.rotation_euler = (math.pi / 2, 0, 0)
    cam.lens = 50
    if not any(o.type == 'LIGHT' for o in bpy.data.objects):
        for rot, en in (((0.7, 0.2, 0.6), 3.0), ((1.0, 0, -2.4), 1.0)):
            l = bpy.data.lights.new('s', 'SUN')
            l.energy = en
            lo = bpy.data.objects.new('S', l)
            lo.rotation_euler = rot
            sc.collection.objects.link(lo)
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.color = (0.6, 0.65, 0.7)
    mat('Hair').node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.12, 0.07, 0.04, 1)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 12
    sc.render.resolution_x, sc.render.resolution_y = 1100, 760
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in tmp:
        bpy.data.objects.remove(o, do_unlink=True)
    for o in bpy.data.objects:
        o.hide_render = False


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    out = args[0] if args else '/tmp/people.glb'
    build()
    if len(args) > 1 and args[1].endswith('.blend'):
        bpy.ops.wm.save_as_mainfile(filepath=args[1])
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_materials='EXPORT', export_normals=True)
    if 'preview' in args:
        preview('/tmp/people_preview.png')
    if 'heads' in args:
        preview_heads('/tmp/heads.png')
