"""HB20 azul (2ª geração, linha 2023) modelado por script no Blender.

Roda no Blender (aba Scripting → Run Script) ou no bpy:  python3 tools/blender/hb20.py [saida.glb] [saida.blend]

Coordenadas do carro: x = lateral (+ = lado do motorista), s = frente (+), z = cima.
No Blender a frente fica em -Y (o exportador glTF converte pra +Z do jogo).
Peças com prefixo TG_ são da tampa traseira (o jogo pendura numa dobradiça).
"""
import bpy, bmesh, math, sys
from mathutils import Vector

L, W = 3.94, 1.72
HW = W / 2
FA, RA, WR = 1.27, -1.26, 0.31
HINGE_S, HINGE_Z = -1.44, 1.43


def V(x, s, z):
    return Vector((x, -s, z))


# ------------------------------------------------------------------ util
def pchip(pts):
    """Interpolação cúbica monotônica (não ultrapassa os pontos de controle)."""
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    n = len(xs)
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, n - 1):
        if d[i - 1] * d[i] <= 0:
            m[i] = 0
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])

    def f(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = 0
        while xs[i + 1] < x:
            i += 1
        t = (x - xs[i]) / h[i]
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]

    return f


def sstep(a, b, t):
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


# ------------------------------------------------------------------ perfil
Z_TOP = pchip([(-1.97, 0.90), (-1.955, 0.985), (-1.92, 1.05), (-1.80, 1.17), (-1.62, 1.33), (-1.50, 1.405), (-1.40, 1.435), (-1.10, 1.458), (-0.55, 1.472), (-0.30, 1.465), (-0.15, 1.445),
               (0.0, 1.385), (0.35, 1.20), (0.66, 1.06), (0.84, 0.99), (1.0, 0.962), (1.30, 0.932), (1.60, 0.895), (1.82, 0.865), (1.93, 0.83), (1.97, 0.785)])
Z_BOT = pchip([(-1.97, 0.37), (-1.92, 0.29), (-1.75, 0.24), (-1.45, 0.215), (-1.0, 0.19), (0.0, 0.18), (1.0, 0.19), (1.55, 0.21), (1.85, 0.24), (1.94, 0.27), (1.97, 0.31)])
Z_BELT = pchip([(-1.97, 0.86), (-1.88, 0.96), (-1.6, 1.035), (-1.1, 1.03), (-0.5, 1.012), (0.3, 0.99), (0.82, 0.96), (1.15, 0.92), (1.5, 0.875), (1.85, 0.82), (1.97, 0.77)])


def half_w(s):
    """Meia-largura máxima com cantos arredondados vistos de cima + para-lamas musculosos."""
    w = HW
    rf, rr = 0.19, 0.17
    df = s - (L / 2 - rf)
    if df > 0:
        w = HW - rf + math.sqrt(max(0.0, rf * rf - df * df))
    dr = (-L / 2 + rr) - s
    if dr > 0:
        w = HW - rr + math.sqrt(max(0.0, rr * rr - dr * dr))
    # traseira um tiquinho mais estreita que a frente
    w -= 0.012 * sstep(0.5, -1.6, s)
    return w


def flare(s, z):
    """Volume extra nos para-lamas sobre as rodas."""
    k = 0.0
    for a in (FA, RA):
        k = max(k, math.exp(-((s - a) / 0.42) ** 2))
    return 0.014 * k * math.exp(-((z - 0.66) / 0.16) ** 2)


def scoop(s, z):
    """Vinco côncavo da parte de baixo das portas, subindo em direção à roda traseira."""
    if s > 0.95 or s < -0.95:
        k = math.exp(-((abs(s) - 0.95) / 0.12) ** 2)
    else:
        k = 1.0
    zc = lerp(0.60, 0.44, (s + 0.95) / 1.9)
    return 0.013 * k * math.exp(-((z - zc) / 0.055) ** 2) * (1.0 if z < zc + 0.03 else 0.6)


NB, NC, NS1, NS2, NSH, NG, NR = 6, 4, 5, 6, 2, 12, 7  # pontos por trecho da meia-seção


def half_ring(s):
    zb, zt, zbe = Z_BOT(s), Z_TOP(s), Z_BELT(s)
    w = half_w(s)
    pts = []
    # fundo
    xb = max(0.05, w - 0.16)
    for i in range(NB):
        pts.append((xb * i / (NB - 1) * 0.999, zb))
    # canto de baixo (arco)
    r = 0.09
    cx, cz = w - r - 0.02, zb + r
    for i in range(1, NC + 1):
        a = -math.pi / 2 + (math.pi / 2) * i / NC
        pts.append((cx + (r + 0.02 * i / NC) * math.cos(a) + 0.0, cz + r * math.sin(a)))
    x0, z0 = pts[-1]
    # lateral de baixo até o bojo (z ~ 0.58), depois até o vinco da cintura
    zbul = lerp(z0, zbe, 0.42)
    for i in range(1, NS1 + 1):
        t = i / NS1
        z = lerp(z0, zbul, t)
        x = lerp(x0, w, math.sin(t * math.pi / 2)) + flare(s, z) - scoop(s, z)
        pts.append((x, z))
    for i in range(1, NS2 + 1):
        t = i / NS2
        z = lerp(zbul, zbe, t)
        x = w - 0.03 * t * t + flare(s, z) - scoop(s, z)
        pts.append((x, z))
    xbe = w - 0.03
    # ombro: vinco marcado e uma "prateleira" curtinha
    pts.append((xbe - 0.035, zbe + 0.018))
    pts.append((xbe - 0.075, zbe + 0.03))
    xsh, zsh = pts[-1]

    gh = zt - zsh
    f = sstep(0.05, 0.16, gh)  # 0 = capô/tampa, 1 = cabine com vidros
    # modo capô: superfície do ombro até o centro com uma leve coroa + vinco central do capô
    hood = []
    n_h = NG + NR
    for i in range(1, n_h + 1):
        t = i / n_h
        x = xsh * (1 - t)
        u = x / max(xsh, 1e-3)
        z = zt - (zt - zsh) * (u ** 2.2)
        if s > 0.8:
            z += 0.012 * math.exp(-(x / 0.11) ** 2) * sstep(0.8, 1.1, s)
        hood.append((x, z))
    # modo cabine: vidro lateral até a quina do teto, depois o teto até o centro
    cab = []
    tumble = 0.16 * min(1.0, gh / 0.42)
    xr = xsh - 0.03 - tumble
    zr = zt - 0.075
    xg0, zg0 = xsh - 0.025, zsh + 0.035
    for i in range(1, NG + 1):
        t = i / NG
        x = lerp(xg0, xr, t) + 0.018 * math.sin(math.pi * t)
        z = lerp(zg0, zr, t)
        cab.append((x, z))
    rr = 0.075
    ccx, ccz = xr - rr, zr
    for i in range(1, NR + 1):
        t = i / NR
        if t <= 0.5:
            a = (t / 0.5) * (math.pi / 2)
            cab.append((ccx + rr * math.cos(a), ccz + rr * math.sin(a)))
        else:
            tt = (t - 0.5) / 0.5
            x = (xr - rr) * (1 - tt)
            cab.append((x, zt + 0.004 * (1 - (x / max(xr, 1e-3)) ** 2) - 0.004))
    for a, b in zip(hood, cab):
        pts.append((lerp(a[0], b[0], f), lerp(a[1], b[1], f)))
    pts[-1] = (0.0, pts[-1][1])
    return pts


def stations(n=150):
    out = []
    for i in range(n):
        u = i / (n - 1)
        s = 0.62 * L * (u - 0.5) + 0.38 * (L / 2) * math.sin(math.pi * (u - 0.5))
        out.append(s)
    out[0], out[-1] = -L / 2, L / 2
    return out


# ------------------------------------------------------------------ materiais
MATS = {}


def mat(name, color, metal=0.0, rough=0.5, emit=None, alpha=1.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = 0.35
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    MATS[name] = m
    return m


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def materials():
    mat('Paint', srgb('#1f4fa8'), 0.55, 0.28)
    mat('Black', srgb('#141619'), 0.1, 0.45)
    mat('Matte', srgb('#25282d'), 0.0, 0.8)
    mat('Glass', srgb('#0c141b'), 0.3, 0.04, alpha=0.78)
    mat('Chrome', srgb('#d8dce1'), 1.0, 0.15)
    mat('HeadLamp', srgb('#eef3fb'), 0.4, 0.12, emit=srgb('#dfe9ff'))
    mat('LampInner', srgb('#9aa3ad'), 1.0, 0.2)
    mat('TailLamp', srgb('#a3101b'), 0.1, 0.22, emit=srgb('#ff1428'))
    mat('Amber', srgb('#e08a12'), 0.1, 0.3)
    mat('Grille', srgb('#101215'), 0.3, 0.35)
    mat('Interior', srgb('#1d1f23'), 0.0, 0.85)
    mat('Seat', srgb('#2c2f34'), 0.0, 0.9)
    mat('Screen', srgb('#0b0e12'), 0.2, 0.1, emit=srgb('#1b3550'))
    mat('Tire', srgb('#18191b'), 0.0, 0.92)
    mat('Rim', srgb('#cfd4da'), 0.95, 0.2)
    mat('RimDark', srgb('#2f3339'), 0.6, 0.4)
    mat('Disc', srgb('#7d8187'), 0.9, 0.35)
    mat('Plate', srgb('#f2f2f2'), 0.0, 0.5)
    mat('CUT', (1, 0, 1), 0, 1)


# ------------------------------------------------------------------ malha
def mesh_obj(name, verts, faces, material):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if material:
        me.materials.append(MATS[material] if isinstance(material, str) else material)
    return ob


def build_body():
    ss = stations()
    rings = []
    for s in ss:
        h = half_ring(s)
        full = h + [(-x, z) for (x, z) in reversed(h[1:-1])]
        rings.append([V(x, s, z) for (x, z) in full])
    n = len(rings[0])
    verts = [v for r in rings for v in r]
    faces = []
    for j in range(len(rings) - 1):
        a, b = j * n, (j + 1) * n
        for i in range(n):
            i2 = (i + 1) % n
            faces.append((a + i, a + i2, b + i2, b + i))
    # tampas das pontas
    faces.append(tuple(range(n))[::-1])
    last = (len(rings) - 1) * n
    faces.append(tuple(range(last, last + n)))
    ob = mesh_obj('Body', verts, faces, 'Paint')
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    big = [f for f in bm.faces if len(f.verts) > 4]
    bmesh.ops.triangulate(bm, faces=big, quad_method='BEAUTY', ngon_method='BEAUTY')
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def prism(name, poly, axis, a0, a1):
    """Prisma fechado: polígono 2D extrudado ao longo de um eixo do carro.
    axis 'x': poly em (s, z); 's': poly em (x, z); 'z': poly em (x, s)."""
    verts = []
    for a in (a0, a1):
        for (p, q) in poly:
            if axis == 'x':
                verts.append(V(a, p, q))
            elif axis == 's':
                verts.append(V(p, a, q))
            else:
                verts.append(V(p, q, a))
    n = len(poly)
    faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    for i in range(n):
        i2 = (i + 1) % n
        faces.append((i, i2, n + i2, n + i))
    ob = mesh_obj(name, verts, faces, 'CUT')
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def join(name, obs):
    obs = [o for o in obs if o]
    if not obs:
        return None
    bm = bmesh.new()
    mats = []
    for o in obs:
        me = o.data.copy()
        me.transform(o.matrix_world)
        # remapeia materiais
        idx = []
        for m in me.materials:
            if m not in mats:
                mats.append(m)
            idx.append(mats.index(m))
        for p in me.polygons:
            p.material_index = idx[p.material_index] if idx else 0
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    for o in obs:
        bpy.data.objects.remove(o, do_unlink=True)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def boolean(base, cutter, op, name=None, keep_base=True):
    """Booleano EXACT; as faces vindas do cortador ficam com o material dele (CUT ou outro)."""
    tmp = base.copy()
    tmp.data = base.data.copy()
    bpy.context.scene.collection.objects.link(tmp)
    mod = tmp.modifiers.new('b', 'BOOLEAN')
    mod.operation = op
    mod.solver = 'EXACT'
    mod.object = cutter
    try:
        mod.material_mode = 'TRANSFER'
    except Exception:
        pass
    dg = bpy.context.evaluated_depsgraph_get()
    ev = tmp.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    bpy.data.objects.remove(tmp, do_unlink=True)
    ob = bpy.data.objects.new(name or base.name + '_' + op, me)
    bpy.context.scene.collection.objects.link(ob)
    if not keep_base:
        bpy.data.objects.remove(base, do_unlink=True)
    return ob


def drop_cut(ob):
    """Apaga as faces que vieram de cortadores (material CUT)."""
    me = ob.data
    cut = [i for i, m in enumerate(me.materials) if m and m.name.startswith('CUT')]
    if not cut:
        return ob
    bm = bmesh.new()
    bm.from_mesh(me)
    dead = [f for f in bm.faces if f.material_index in cut]
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.to_mesh(me)
    bm.free()
    return ob


def set_mat(ob, name):
    me = ob.data
    me.materials.clear()
    me.materials.append(MATS[name])
    for p in me.polygons:
        p.material_index = 0


def offset(ob, d):
    me = ob.data
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    for v in bm.verts:
        if v.link_faces:
            n = Vector((0, 0, 0))
            for f in v.link_faces:
                n += f.normal * f.calc_area()
            if n.length > 0:
                v.co += n.normalized() * d
    bm.to_mesh(me)
    bm.free()


def decal(src, poly, axis, a0, a1, material, name, d=0.0025, extra_drop=()):
    c = prism('cut_' + name, poly, axis, a0, a1)
    ob = boolean(src, c, 'INTERSECT', name)
    bpy.data.objects.remove(c, do_unlink=True)
    drop_cut(ob)
    if not ob.data.polygons:
        bpy.data.objects.remove(ob, do_unlink=True)
        return None
    set_mat(ob, material)
    offset(ob, d)
    return ob


def mirror_poly_x(poly):
    return [(-x, z) for (x, z) in reversed(poly)]


def outline(poly, grow):
    """Desloca um polígono convexo-ish pra fora (grow>0) pelo centróide (simples e suficiente aqui)."""
    cx = sum(p[0] for p in poly) / len(poly)
    cy = sum(p[1] for p in poly) / len(poly)
    out = []
    for (x, y) in poly:
        dx, dy = x - cx, y - cy
        l = math.hypot(dx, dy) or 1
        out.append((x + dx / l * grow, y + dy / l * grow))
    return out


def band(poly, grow):
    """Faixa em volta de um polígono: anel entre o polígono e ele aumentado (como 2 prismas)."""
    return outline(poly, grow)


# ------------------------------------------------------------------ carro
def build():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    materials()
    body = build_body()

    # caixas de roda: cilindros só pela lateral (a parede de dentro vira forro preto)
    arch = []
    for a in (FA, RA):
        for sx in (1, -1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.362, depth=0.62, location=V(sx * 0.93, a, WR + 0.005), rotation=(0, math.pi / 2, 0))
            c = bpy.context.active_object
            c.data.materials.append(MATS['Black'])
            arch.append(c)
    arches = join('arches', arch)
    b2 = boolean(body, arches, 'DIFFERENCE', 'Body2', keep_base=False)
    bpy.data.objects.remove(arches, do_unlink=True)
    body = b2

    # ---- vidros (polígonos)
    side_f = [(0.76, 0.998), (0.45, 0.995), (-0.37, 1.012), (-0.37, 1.374), (-0.11, 1.392), (0.18, 1.28), (0.56, 1.09)]
    side_r = [(-0.47, 1.014), (-1.02, 1.03), (-1.17, 1.06), (-1.12, 1.24), (-0.95, 1.36), (-0.47, 1.388)]
    ws = [(-0.72, 0.80), (0.72, 0.80), (0.60, -0.125), (-0.60, -0.125)]  # (x, s) vista de cima
    rw = [(-0.54, -1.50), (0.54, -1.50), (0.6, -2.1), (-0.6, -2.1)]
    glass_cut = []
    for poly in (side_f, side_r):
        glass_cut.append(prism('g', poly, 'x', 0.42, 1.2))
        glass_cut.append(prism('g', poly, 'x', -1.2, -0.42))
    wsc = prism('g', ws, 'z', 1.0, 1.7)
    rwc = prism('g', rw, 'z', 1.06, 1.7)

    # ---- tampa traseira primeiro (fresta de 4 mm), direto da carroceria limpa
    tgp = [(-0.60, 0.585), (0.60, 0.585), (0.62, 0.70), (0.585, 1.46), (0.0, 1.55), (-0.585, 1.46), (-0.62, 0.70)]
    tgc = prism('tg', tgp, 's', -2.3, HINGE_S)
    tgc_small = prism('tg2', outline(tgp, -0.004), 's', -2.3, HINGE_S - 0.004)
    tg0 = boolean(body, tgc_small, 'INTERSECT', 'TG_Body0')
    bodyT = boolean(body, tgc, 'DIFFERENCE', 'BodyT')
    bpy.data.objects.remove(body, do_unlink=True)
    for o in (tgc, tgc_small):
        bpy.data.objects.remove(o, do_unlink=True)
    # vidro traseiro sai da tampa
    tg_glass = boolean(tg0, rwc, 'INTERSECT', 'TG_Glass')
    drop_cut(tg_glass)
    set_mat(tg_glass, 'Glass')
    offset(tg_glass, -0.006)
    tg = boolean(tg0, rwc, 'DIFFERENCE', 'TG_Body')
    bpy.data.objects.remove(tg0, do_unlink=True)
    bpy.data.objects.remove(rwc, do_unlink=True)

    # vidro = pedaço da carroceria dentro do recorte, um pouquinho pra dentro
    gl = []
    for c in glass_cut + [wsc]:
        g = boolean(bodyT, c, 'INTERSECT', 'gl')
        drop_cut(g)
        gl.append(g)
    glass = join('Glass', gl)
    set_mat(glass, 'Glass')
    offset(glass, -0.006)
    # um corte de cada vez (cortadores sobrepostos num objeto só confundem o booleano)
    body_f = bodyT
    for c in glass_cut + [wsc]:
        nb = boolean(body_f, c, 'DIFFERENCE', 'BodyW')
        bpy.data.objects.remove(body_f, do_unlink=True)
        body_f = nb
        bpy.data.objects.remove(c, do_unlink=True)

    parts = []
    tgparts = [tg_glass]
    # ---- frisos pretos dos vidros e coluna B preta
    for poly in (side_f, side_r):
        for sx in (1, -1):
            a0, a1 = (0.42, 1.2) if sx > 0 else (-1.2, -0.42)
            parts.append(decal(body_f, outline(poly, 0.022), 'x', a0, a1, 'Black', 'trim', 0.0015))
    parts.append(decal(body_f, [(-0.36, 1.0), (-0.48, 1.0), (-0.48, 1.40), (-0.36, 1.40)], 'x', 0.42, 1.2, 'Black', 'pillarB', 0.002))
    parts.append(decal(body_f, [(-0.36, 1.0), (-0.48, 1.0), (-0.48, 1.40), (-0.36, 1.40)], 'x', -1.2, -0.42, 'Black', 'pillarB', 0.002))
    parts.append(decal(body_f, outline(ws, 0.03), 'z', 0.98, 1.7, 'Black', 'wsTrim', 0.0015))
    tgparts.append(decal(tg, outline(rw, 0.03), 'z', 1.05, 1.7, 'Black', 'rwTrim', 0.0015))

    # ---- frente (vista de frente: poly em (x, z), extrudado em s)
    hl = [(0.36, 0.735), (0.60, 0.752), (0.80, 0.80), (0.80, 0.835), (0.56, 0.81), (0.36, 0.79)]
    for sx in (1, -1):
        p = hl if sx > 0 else mirror_poly_x(hl)
        parts.append(decal(body_f, outline(p, 0.012), 's', 1.55, 2.2, 'Black', 'hlRim', 0.002))
        parts.append(decal(body_f, p, 's', 1.58, 2.2, 'HeadLamp', 'HeadLamp', 0.004))
        # DRL fininho em cima do farol
        drl = [(q[0], q[1]) for q in [(0.38, 0.783), (0.58, 0.80), (0.79, 0.83), (0.79, 0.838), (0.57, 0.811), (0.38, 0.792)]]
        parts.append(decal(body_f, drl if sx > 0 else mirror_poly_x(drl), 's', 1.6, 2.2, 'HeadLamp', 'DRL', 0.006))
    gr_up = [(-0.34, 0.745), (0.34, 0.745), (0.40, 0.69), (0.42, 0.655), (-0.42, 0.655), (-0.40, 0.69)]
    gr_lo = [(-0.46, 0.615), (0.46, 0.615), (0.52, 0.52), (0.44, 0.33), (-0.44, 0.33), (-0.52, 0.52)]
    parts.append(decal(body_f, gr_up, 's', 1.85, 2.2, 'Grille', 'Grille', 0.004))
    parts.append(decal(body_f, gr_lo, 's', 1.85, 2.2, 'Grille', 'Grille', 0.004))
    parts.append(decal(body_f, outline(gr_lo, 0.018), 's', 1.85, 2.2, 'Chrome', 'grRim', 0.002))
    for sx in (1, -1):
        sig = [(0.56, 0.55), (0.70, 0.555), (0.74, 0.585), (0.57, 0.58)]
        parts.append(decal(body_f, sig if sx > 0 else mirror_poly_x(sig), 's', 1.7, 2.2, 'Amber', 'sig', 0.004))
        fog = [(0.56, 0.38), (0.70, 0.38), (0.73, 0.46), (0.56, 0.47)]
        parts.append(decal(body_f, fog if sx > 0 else mirror_poly_x(fog), 's', 1.7, 2.2, 'Black', 'fogBox', 0.003))
        fogl = [(0.59, 0.40), (0.67, 0.40), (0.68, 0.44), (0.59, 0.445)]
        parts.append(decal(body_f, fogl if sx > 0 else mirror_poly_x(fogl), 's', 1.7, 2.2, 'HeadLamp', 'fog', 0.006))
    lip = [(-0.9, 0.17), (0.9, 0.17), (0.9, 0.285), (-0.9, 0.285)]
    parts.append(decal(body_f, lip, 's', 1.60, 2.2, 'Matte', 'lipF', 0.002))

    # ---- traseira: lanternas em L invertido, faixa ligando as duas, para-choque fosco
    tl = [(0.40, 0.875), (0.84, 0.895), (0.85, 0.955), (0.40, 0.94)]
    tl_leg = [(0.73, 0.74), (0.85, 0.74), (0.86, 0.95), (0.73, 0.93)]
    for sx in (1, -1):
        for p in (tl, tl_leg):
            pp = p if sx > 0 else mirror_poly_x(p)
            parts.append(decal(body_f, pp, 's', -2.3, -1.86, 'TailLamp', 'TailLamp', 0.004))
            tgparts.append(decal(tg, pp, 's', -2.3, -1.86, 'TailLamp', 'TG_TailLamp', 0.004))
    strip = [(-0.62, 0.896), (0.62, 0.896), (0.62, 0.915), (-0.62, 0.915)]
    tgparts.append(decal(tg, strip, 's', -2.3, -1.8, 'TailLamp', 'TG_Strip', 0.005))
    rb = [(-0.92, 0.18), (0.92, 0.18), (0.92, 0.40), (-0.92, 0.40)]
    parts.append(decal(body_f, rb, 's', -2.3, -1.72, 'Matte', 'rbump', 0.002))
    for sx in (1, -1):
        refl = [(0.66, 0.43), (0.84, 0.43), (0.84, 0.455), (0.66, 0.455)]
        parts.append(decal(body_f, refl if sx > 0 else mirror_poly_x(refl), 's', -2.3, -1.8, 'TailLamp', 'refl', 0.004))

    # ---- frisos das portas (frestas escuras) e saia lateral
    seams = []
    def seg(p, q, wdt=0.005):
        dx, dy = q[0] - p[0], q[1] - p[1]
        l = math.hypot(dx, dy)
        nx, ny = -dy / l * wdt, dx / l * wdt
        return [(p[0] + nx, p[1] + ny), (q[0] + nx, q[1] + ny), (q[0] - nx, q[1] - ny), (p[0] - nx, p[1] - ny)]
    door = [[(0.80, 0.97), (0.82, 0.62), (0.78, 0.30)], [(-0.42, 1.0), (-0.42, 0.28)], [(-1.10, 1.03), (-1.13, 0.78), (-0.98, 0.62), (-0.90, 0.30)], [(0.78, 0.29), (-0.90, 0.29)]]
    for path in door:
        for p, q in zip(path, path[1:]):
            seams.append(seg(p, q))
    for sx in (1, -1):
        a0, a1 = (0.5, 1.2) if sx > 0 else (-1.2, -0.5)
        for sp in seams:
            parts.append(decal(body_f, sp, 'x', a0, a1, 'Black', 'seam', 0.0015))
        parts.append(decal(body_f, [(0.92, 0.14), (-0.92, 0.14), (-0.92, 0.235), (0.92, 0.235)], 'x', a0, a1, 'Matte', 'skirt', 0.002))

    drop_cut(body_f)
    drop_cut(tg)
    body_f.name = 'Body'
    tg.name = 'TG_Body'

    extras(parts, tgparts)
    hinge = bpy.data.objects.new('TG_Hinge', None)
    hinge.location = V(0, HINGE_S, HINGE_Z)
    bpy.context.scene.collection.objects.link(hinge)
    interior()
    wheel()
    body_parts = join('Trim', [p for p in parts if p])
    tg_extra = join('TG_Parts', [p for p in tgparts[1:] if p])
    for o in bpy.data.objects:
        if o.type == 'MESH':
            for p in o.data.polygons:
                p.use_smooth = True
    for o in (body_f, tg, glass, tg_glass, body_parts, tg_extra):
        if o:
            sharp(o, 0.6)
    return body_f


def sharp(ob, ang):
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0) < ang
    bm.to_mesh(me)
    bm.free()


def add_prim(kind, name, mat_name, loc, scale=(1, 1, 1), rot=(0, 0, 0), **kw):
    fn = {'cube': bpy.ops.mesh.primitive_cube_add, 'cyl': bpy.ops.mesh.primitive_cylinder_add, 'sph': bpy.ops.mesh.primitive_uv_sphere_add, 'torus': bpy.ops.mesh.primitive_torus_add}[kind]
    fn(location=loc, rotation=rot, **kw)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.data.materials.append(MATS[mat_name])
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


def rounded_box(name, mat_name, cx, cs, cz, sx, ss, sz, bevel=0.03, seg=3):
    """Caixa arredondada (bevel) em coordenadas do carro."""
    bpy.ops.mesh.primitive_cube_add(location=V(cx, cs, cz))
    o = bpy.context.active_object
    o.name = name
    o.scale = (sx / 2, ss / 2, sz / 2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    m = o.modifiers.new('bv', 'BEVEL')
    m.width = bevel
    m.segments = seg
    m.limit_method = 'NONE'
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    old = o.data
    o.data = me
    bpy.data.meshes.remove(old)
    me.materials.clear()
    me.materials.append(MATS[mat_name])
    return o


def extras(parts, tgparts):
    # retrovisores: concha na cor do carro + base preta + espelho
    for sx in (1, -1):
        b = rounded_box('mirBase', 'Black', sx * 0.80, 0.70, 1.0, 0.12, 0.16, 0.05, 0.015)
        parts.append(b)
        sh = rounded_box('mirror', 'Paint', sx * 0.92, 0.67, 1.06, 0.19, 0.10, 0.11, 0.035, 3)
        parts.append(sh)
        gl = rounded_box('mirGlass', 'Chrome', sx * 0.925, 0.618, 1.06, 0.16, 0.008, 0.085, 0.003, 1)
        parts.append(gl)
        # maçanetas cromadas
        for s in (-0.05, -0.92):
            h = add_prim('sph', 'handle', 'Chrome', V(sx * (half_w(s) - 0.008), s, 0.925), scale=(0.018, 0.075, 0.016), segments=16, ring_count=8)
            parts.append(h)
    # antena barbatana
    ant = add_prim('sph', 'antenna', 'Paint', V(0, -1.32, 1.47), scale=(0.035, 0.12, 0.05), segments=16, ring_count=8)
    parts.append(ant)
    # palhetas do para-brisa
    for x0 in (0.05, -0.55):
        w = rounded_box('wiper', 'Black', x0 + 0.25, 0.86, 0.978, 0.55, 0.02, 0.012, 0.004, 1)
        w.rotation_euler = (0.25, 0, 0.12)
        parts.append(w)
    # aerofólio de teto (na tampa)
    sp = rounded_box('TG_Spoiler', 'Paint', 0, -1.50, 1.43, 1.0, 0.17, 0.03, 0.012)
    sp.rotation_euler = (-0.18, 0, 0)
    tgparts.append(sp)
    wpr = rounded_box('TG_Wiper', 'Black', 0.05, -1.84, 1.12, 0.40, 0.015, 0.012, 0.004, 1)
    wpr.rotation_euler = (0.5, 0, 0.45)
    tgparts.append(wpr)
    # placas Mercosul (o jogo aplica a textura nos objetos 'Plate*')
    for name, s, z, face in (('PlateF', 1.975, 0.40, 1), ('PlateR', -1.975, 0.47, -1)):
        bpy.ops.mesh.primitive_plane_add(size=1, location=V(0, s + face * 0.012, z))
        p = bpy.context.active_object
        p.name = name
        p.scale = (0.40, 0.13, 1)
        p.rotation_euler = (math.pi / 2, 0, 0 if face > 0 else math.pi)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        p.data.materials.append(MATS['Plate'])
        uv(p)
    bpy.ops.mesh.primitive_plane_add(size=1, location=V(-0.42, -1.975, 0.78))
    t = bpy.context.active_object
    t.name = 'TG_Tag'
    t.scale = (0.22, 0.05, 1)
    t.rotation_euler = (math.pi / 2, 0, math.pi)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    t.data.materials.append(MATS['Chrome'])
    uv(t)
    # emblema oval na faixa da grade (sem logotipo)
    e = add_prim('torus', 'Badge', 'Chrome', V(0, 1.985, 0.637), rot=(math.pi / 2, 0, 0), major_radius=0.055, minor_radius=0.009, major_segments=24, minor_segments=8)
    e.scale = (1.45, 1, 1)
    bpy.ops.object.transform_apply(scale=True)
    parts.append(e)


def uv(ob):
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new()
    lay = me.uv_layers.active.data
    xs = [v.co.x for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            u = (v.x - x0) / max(1e-6, x1 - x0)
            # textura de canvas do jogo vem com flipY: o V entra invertido e a traseira espelha o U
            if ob.name in ('PlateR', 'TG_Tag'):
                u = 1 - u
            lay[li].uv = (u, 1 - (v.z - z0) / max(1e-6, z1 - z0))


def interior():
    obs = []
    obs.append(rounded_box('dash', 'Interior', 0, 0.62, 0.86, 1.50, 0.40, 0.20, 0.05))
    obs.append(rounded_box('dashTop', 'Interior', 0, 0.58, 0.965, 1.40, 0.30, 0.06, 0.03))
    obs.append(rounded_box('binnacle', 'Interior', 0.38, 0.44, 1.02, 0.34, 0.12, 0.07, 0.03))
    obs.append(rounded_box('cluster', 'Screen', 0.38, 0.378, 1.005, 0.28, 0.01, 0.08, 0.005, 1))
    obs.append(rounded_box('screen', 'Screen', 0.0, 0.46, 1.04, 0.24, 0.012, 0.15, 0.006, 1))
    obs.append(rounded_box('console', 'Interior', 0, 0.05, 0.47, 0.22, 0.80, 0.22, 0.04))
    obs.append(rounded_box('floor', 'Interior', 0, -0.35, 0.26, 1.50, 2.30, 0.04, 0.01))
    for sx in (1, -1):
        obs.append(rounded_box('seatF', 'Seat', sx * 0.38, -0.02, 0.48, 0.48, 0.50, 0.12, 0.05))
        b = rounded_box('seatFb', 'Seat', sx * 0.38, -0.31, 0.80, 0.48, 0.12, 0.60, 0.05)
        b.rotation_euler = (0.18, 0, 0)
        obs.append(b)
        obs.append(rounded_box('head', 'Seat', sx * 0.38, -0.38, 1.18, 0.26, 0.10, 0.18, 0.04))
        obs.append(rounded_box('doorIn', 'Interior', sx * 0.80, -0.30, 0.72, 0.05, 1.70, 0.36, 0.02))
    obs.append(rounded_box('seatR', 'Seat', 0, -0.98, 0.50, 1.30, 0.48, 0.12, 0.05))
    b = rounded_box('seatRb', 'Seat', 0, -1.24, 0.80, 1.30, 0.12, 0.56, 0.05)
    b.rotation_euler = (0.22, 0, 0)
    obs.append(b)
    shelf = rounded_box('shelf', 'Interior', 0, -1.55, 1.0, 1.30, 0.35, 0.02, 0.01)
    obs.append(shelf)
    interior_ob = join('Interior', obs)
    # volante (separado pra virar junto com o esterço, se o jogo quiser)
    bpy.ops.mesh.primitive_torus_add(location=V(0.38, 0.34, 0.94), rotation=(math.pi / 2 - 0.42, 0, 0), major_radius=0.165, minor_radius=0.017, major_segments=36, minor_segments=10)
    ring = bpy.context.active_object
    ring.data.materials.append(MATS['Interior'])
    hub = add_prim('cyl', 'hub', 'Interior', V(0.38, 0.34, 0.94), rot=(math.pi / 2 - 0.42, 0, 0), vertices=24, radius=0.06, depth=0.05)
    spk = rounded_box('spoke', 'Interior', 0.38, 0.34, 0.925, 0.31, 0.02, 0.035, 0.008, 1)
    spk.rotation_euler = (-0.42, 0, 0)
    col = add_prim('cyl', 'column', 'Interior', V(0.38, 0.44, 0.88), rot=(math.pi / 2 - 0.42, 0, 0), vertices=16, radius=0.035, depth=0.22)
    j = join('SteeringWheel', [ring, hub, spk, col])
    return interior_ob


def lathe(name, profile, mat_name, seg=48, x_off=0.0):
    """Gira um perfil (r, x) em volta do eixo X (roda)."""
    verts, faces = [], []
    n = len(profile)
    for k in range(seg):
        a = 2 * math.pi * k / seg
        for (r, x) in profile:
            verts.append(Vector((x + x_off, r * math.cos(a), r * math.sin(a))))
    for k in range(seg):
        k2 = (k + 1) % seg
        for i in range(n - 1):
            faces.append((k * n + i, k * n + i + 1, k2 * n + i + 1, k2 * n + i))
    return mesh_obj(name, verts, faces, mat_name)


def wheel():
    """Roda 16" diamantada de dois tons + pneu 185/60. Eixo = X, face de fora em +X."""
    tw = 0.195
    tire_prof = [(0.205, -tw / 2 + 0.01), (0.235, -tw / 2), (0.285, -tw / 2 - 0.004), (0.302, -tw / 2 + 0.012), (0.31, -tw / 2 + 0.04),
                 (0.311, 0), (0.31, tw / 2 - 0.04), (0.302, tw / 2 - 0.012), (0.285, tw / 2 + 0.004), (0.235, tw / 2), (0.205, tw / 2 - 0.01)]
    tire = lathe('tire', tire_prof, 'Tire', 56)
    barrel = lathe('barrel', [(0.205, tw / 2 - 0.01), (0.198, tw / 2 - 0.03), (0.19, 0.0), (0.19, -tw / 2 + 0.02), (0.205, -tw / 2 + 0.01)][::-1], 'RimDark', 48)
    lip = lathe('lip', [(0.198, tw / 2 - 0.005), (0.205, tw / 2 - 0.004), (0.207, tw / 2 - 0.012)], 'Rim', 48)
    dish = lathe('dish', [(0.0, tw / 2 - 0.035), (0.05, tw / 2 - 0.036), (0.07, tw / 2 - 0.03)], 'RimDark', 32)
    cap = lathe('cap', [(0.0, tw / 2 - 0.018), (0.032, tw / 2 - 0.02), (0.04, tw / 2 - 0.03)], 'Rim', 24)
    disc = lathe('disc', [(0.06, -0.01), (0.15, -0.01), (0.15, 0.01), (0.06, 0.01)], 'Disc', 40)
    spokes = []
    for k in range(5):
        for side in (-1, 1):
            a = 2 * math.pi * k / 5 + side * 0.11
            # raio com dois tons: frente diamantada, laterais escuras
            r0, r1 = 0.06, 0.195
            w0, w1 = 0.024, 0.016
            x_out = tw / 2 - 0.022
            vs = []
            for (r, w) in ((r0, w0), (r1, w1)):
                for dw in (-w, w):
                    for dx in (0.0, -0.03):
                        ca, sa = math.cos(a), math.sin(a)
                        y = r * ca - dw * sa
                        z = r * sa + dw * ca
                        xx = x_out + dx - (0.012 if r == r1 else 0.0)
                        vs.append(Vector((xx, y, z)))
            f = [(0, 2, 6, 4), (1, 5, 7, 3), (0, 4, 5, 1), (2, 3, 7, 6), (0, 1, 3, 2), (4, 6, 7, 5)]
            sp = mesh_obj('spoke', vs, f, 'Rim')
            bm = bmesh.new()
            bm.from_mesh(sp.data)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            # faces laterais escuras
            sp.data.materials.append(MATS['RimDark'])
            bm.to_mesh(sp.data)
            bm.free()
            for p in sp.data.polygons:
                p.material_index = 0 if p.normal.x > 0.7 else 1
            spokes.append(sp)
    cal = rounded_box('caliper', 'RimDark', 0.0, 0.0, 0.0, 0.05, 0.08, 0.10, 0.01, 2)
    cal.location = Vector((-0.005, -0.12, 0.05))
    bpy.ops.object.select_all(action='DESELECT')
    cal.select_set(True)
    bpy.context.view_layer.objects.active = cal
    bpy.ops.object.transform_apply(location=True)
    wh = join('Wheel', [tire, barrel, lip, dish, cap, disc, cal] + spokes)
    wh.location = V(0, 0, 0) + Vector((0, 0, 0))
    return wh


def preview_scene():
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam')
    co = bpy.data.objects.new('Cam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 3.5
    so = bpy.data.objects.new('Sun', sun)
    so.rotation_euler = (0.8, 0.2, 0.9)
    sc.collection.objects.link(so)
    fill = bpy.data.lights.new('fill', 'SUN')
    fill.energy = 1.2
    fo = bpy.data.objects.new('Fill', fill)
    fo.rotation_euler = (1.0, 0.0, -2.4)
    sc.collection.objects.link(fo)
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.65, 0.8, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    sc.world = w
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
    g = bpy.context.active_object
    g.name = 'PREVIEW_ground'
    g.data.materials.append(mat('Ground', srgb('#8a8d91'), 0, 0.9))
    # rodas de preview nas 4 posições
    wh = bpy.data.objects['Wheel']
    for (sx, a) in ((1, FA), (-1, FA), (1, RA), (-1, RA)):
        o = wh.copy()
        o.name = 'PREVIEW_wheel'
        o.location = V(sx * 0.76, a, WR)
        if sx < 0:
            o.scale = (-1, 1, 1)
        sc.collection.objects.link(o)
    wh.hide_render = True


def render(path, eye, target=(0, 0, 0.7), res=(960, 540)):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 24
    sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = res
    co = sc.camera
    co.location = Vector(eye)
    d = Vector(target) - co.location
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    co.data.lens = 40
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    out = args[0] if args else '/tmp/hb20.glb'
    build()
    if len(args) > 1:
        bpy.ops.wm.save_as_mainfile(filepath=args[1])
    # exporta só o carro
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        if o.type in ('MESH', 'EMPTY') and not o.name.startswith('PREVIEW'):
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_materials='EXPORT')
    if '--preview' in sys.argv or (len(args) > 2 and args[2] == 'preview'):
        preview_scene()
        render('/tmp/hb20_34.png', (5.2, -5.2, 2.3))
        render('/tmp/hb20_rear.png', (-4.0, 5.0, 2.0))
        render('/tmp/hb20_side.png', (7.5, 0.0, 1.3))
