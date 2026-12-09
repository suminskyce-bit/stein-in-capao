"""Estação Rodoviária de Capão da Canoa + ônibus (inspirados na foto do documento).

Roda no Blender (Scripting → Run Script) ou com bpy:
  python3 tools/blender/rodoviaria.py public/models/rodoviaria.glb public/models/onibus.glb [arquivo.blend]

Tudo é modelado em coordenadas do MUNDO do jogo (x = leste/praia, y = cima, z = norte) e convertido
pro Blender (x, -z, y). A rodoviária fica no fim da Av. Paraguassú, a oeste da cidade.
"""
import bpy, bmesh, math, sys
from mathutils import Vector

# ---------------------------------------------------------------- planta (mundo do jogo)
BX0, BX1 = -200.0, -186.0      # prédio (fachada em x = -186, virada pro leste)
ZN, ZS = 32.0, -32.0           # comprimento do prédio
CX1 = -166.0                   # frente da cobertura
PLAT = -177.0                  # meio-fio amarelo da plataforma
LOT = (-205.0, -150.0, -46.0, 46.0)


def G(x, y, z):
    return Vector((x, -z, y))


MATS = {}


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def mat(name, hexc, metal=0.0, rough=0.6, emit=None, estr=1.0, alpha=1.0):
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
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
    MATS[name] = m
    return m


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def box(name, m, x0, x1, y0, y1, z0, z1, bevel=0.0):
    """Caixa alinhada aos eixos em coordenadas do jogo."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        gx = x0 + (v.co.x + 0.5) * (x1 - x0)
        gy = y0 + (v.co.z + 0.5) * (y1 - y0)
        gz = z0 + (v.co.y + 0.5) * (z1 - z0)
        v.co = G(gx, gy, gz)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    me.materials.append(MATS[m] if isinstance(m, str) else m)
    if bevel:
        md = ob.modifiers.new('bv', 'BEVEL')
        md.width = bevel
        md.segments = 2
    return ob


def cyl(name, m, x, y0, y1, z, r, seg=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=y1 - y0, location=G(x, (y0 + y1) / 2, z))
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(MATS[m])
    return ob


def text(name, s, m, x, y, z, size, face='+x', depth=0.03, align='CENTER'):
    """Letreiro em 3D (fonte padrão do Blender convertida em malha)."""
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = s
    cu.size = size
    cu.extrude = depth
    cu.align_x = align
    cu.align_y = 'CENTER'
    ob = link(bpy.data.objects.new(name, cu))
    ob.data.materials.append(MATS[m])
    # texto nasce no plano XY do Blender olhando pra +Z; gira pra ficar em pé virado pra direção pedida
    ob.rotation_euler = (math.pi / 2, 0, {'+x': math.pi / 2, '-x': -math.pi / 2, '+z': math.pi, '-z': 0}[face])
    ob.location = G(x, y, z)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob.select_set(False)
    return bpy.context.active_object


def corrugated(name, m, x0, x1, z0, z1, ya, yb, pitch=0.18, amp=0.035):
    """Telha de metal ondulada (ondas correndo de x0 pra x1), inclinada de ya (x0) até yb (x1)."""
    nx = 2  # a inclinação é reta: 2 faixas bastam
    nz = int((z1 - z0) / (pitch / 4))
    verts, faces = [], []
    for i in range(nx + 1):
        gx = x0 + (x1 - x0) * i / nx
        gy = ya + (yb - ya) * i / nx
        for k in range(nz + 1):
            gz = z0 + (z1 - z0) * k / nz
            verts.append(G(gx, gy + amp * math.sin(2 * math.pi * gz / pitch), gz))
    for i in range(nx):
        for k in range(nz):
            a = i * (nz + 1) + k
            faces.append((a, a + 1, a + nz + 2, a + nz + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(MATS[m])
    for p in me.polygons:
        p.use_smooth = True
    return link(bpy.data.objects.new(name, me))


def materials():
    mat('Asfalto', '#3a3c40', 0, 0.92)
    mat('Concreto', '#b9b4aa', 0, 0.9)
    mat('Calcada', '#c9c3b6', 0, 0.85)
    mat('Amarelo', '#f2c230', 0, 0.6)
    mat('Bege', '#e8dcc0', 0, 0.85)
    mat('Marrom', '#5b3a2a', 0, 0.55)
    mat('Branco', '#f1f1ee', 0, 0.5)
    mat('Telha', '#a9adb2', 0.8, 0.45)
    mat('Viga', '#d9dcdf', 0.6, 0.4)
    mat('Escuro', '#1e1f22', 0, 0.8)
    mat('Vidro', '#24343f', 0.3, 0.08)
    mat('Vermelho', '#b8202a', 0, 0.55)
    mat('Letra', '#2a2620', 0, 0.6)
    mat('LetraBranca', '#ffffff', 0, 0.5)
    mat('Luz', '#fff6dc', 0, 0.3, emit='#fff1c9', estr=2.0)
    mat('Painel', '#0d1014', 0.2, 0.2)
    mat('LedAmarelo', '#ffcc33', 0, 0.3, emit='#ffcc33', estr=3.0)
    mat('Banco', '#7b8189', 0.7, 0.35)
    mat('Lixeira', '#2f6b3a', 0.3, 0.5)
    mat('Planta', '#2f7d3a', 0, 0.8)
    mat('Terra', '#5a4632', 0, 0.95)
    mat('Pintura', '#f4f4f4', 0, 0.7)


# ---------------------------------------------------------------- rodoviária
def rodoviaria():
    x0, x1, z0, z1 = LOT
    box('chao_lote', 'Asfalto', x0, x1, -0.02, 0.012, z0, z1)
    # Av. Paraguassú continuando até a rodoviária + calçadas
    box('rua_extensao', 'Asfalto', -150.5, -111.5, -0.02, 0.012, -4.5, 4.5)
    for s in (-1, 1):
        box('calcada_rua', 'Calcada', -150.5, -111.5, 0, 0.13, 4.5 * s if s > 0 else -7, 7 if s > 0 else -4.5)
    # plataforma (calçada alta) com meio-fio amarelo
    box('plataforma', 'Concreto', BX1 - 0.2, PLAT, 0, 0.2, ZS - 2, ZN + 2)
    box('meiofio', 'Amarelo', PLAT - 0.25, PLAT, 0, 0.21, ZS - 2, ZN + 2)
    # faixas pintadas das baias
    for z in range(-30, 31, 15):
        box('baia', 'Pintura', PLAT + 0.2, CX1 + 2, 0.013, 0.02, z - 0.06, z + 0.06)
    box('faixa_onibus', 'Amarelo', PLAT + 0.6, CX1 + 1.5, 0.013, 0.02, ZS - 1.5, ZS - 1.3)
    # ---- prédio: barra marrom embaixo, bege em cima, platibanda
    box('predio_base', 'Marrom', BX0, BX1, 0, 1.25, ZS, ZN)
    box('predio', 'Bege', BX0, BX1 - 0.02, 1.25, 4.6, ZS, ZN)
    box('platibanda', 'Bege', BX0 - 0.2, BX1 + 0.25, 4.6, 5.4, ZS - 0.2, ZN + 0.2)
    box('rufo', 'Viga', BX0 - 0.25, BX1 + 0.3, 5.4, 5.48, ZS - 0.25, ZN + 0.25)
    # lojas e portas na fachada (aberturas escuras com vitrine e placa vermelha)
    lojas = ['LANCHERIA', 'PASSAGENS', 'BILHETERIA', '', 'GUARDA-VOLUMES', 'FARMÁCIA', 'BANCA', 'SANITÁRIOS']
    w = (ZN - ZS) / len(lojas)
    for i, nome in enumerate(lojas):
        zc = ZS + w * (i + 0.5)
        if nome == '':
            # entrada principal com o letreiro em cima
            box('entrada', 'Escuro', BX1 - 0.05, BX1 + 0.02, 0.2, 3.0, zc - 2.6, zc + 2.6)
            continue
        box('porta_' + str(i), 'Escuro', BX1 - 0.05, BX1 + 0.02, 0.2, 2.6, zc - 1.1, zc + 1.1)
        box('vitrine_' + str(i), 'Vidro', BX1 - 0.04, BX1 + 0.03, 0.9, 2.5, zc - 2.6, zc - 1.25)
        box('placa_' + str(i), 'Vermelho', BX1, BX1 + 0.12, 2.75, 3.25, zc - 2.0, zc + 2.0)
        text('txt_' + str(i), nome, 'LetraBranca', BX1 + 0.14, 2.98, zc, 0.3, face='+x', depth=0.01)
    # letreiro grande (como na foto: letras escuras na parede bege)
    text('letreiro', 'ESTAÇÃO RODOVIÁRIA DE CAPÃO DA CANOA', 'Letra', BX1 + 0.04, 3.75, 0.0, 0.62, face='+x', depth=0.05)
    # ---- cobertura metálica ondulada sobre a plataforma e as baias
    for zc in [z for z in range(-32, 33, 8)]:
        for xc in (-178.0, -167.5):
            box('pilar', 'Branco', xc - 0.18, xc + 0.18, 0, 5.6 if xc < -170 else 5.1, zc - 0.18, zc + 0.18)
        box('viga', 'Viga', BX1, CX1 - 0.6, 5.45, 5.75, zc - 0.12, zc + 0.12)
    for xc, yy in ((-178.0, 5.62), (-167.5, 5.12)):
        box('longarina', 'Viga', xc - 0.15, xc + 0.15, yy - 0.3, yy, ZS - 2, ZN + 2)
    corrugated('cobertura', 'Telha', BX1 - 0.3, CX1 - 0.8, ZS - 2, ZN + 2, 5.85, 5.2)
    box('calha', 'Viga', CX1 - 1.0, CX1 - 0.7, 4.95, 5.25, ZS - 2, ZN + 2)
    # luminárias embaixo da cobertura
    for zc in range(-28, 29, 8):
        for xc in (-182.0, -172.5):
            box('luz', 'Luz', xc - 0.6, xc + 0.6, 5.2 if xc < -175 else 4.95, 5.26 if xc < -175 else 5.0, zc - 0.12, zc + 0.12)
    # placas das plataformas penduradas
    for k, zc in enumerate((-22.5, -7.5, 7.5, 22.5)):
        box('placa_plat', 'Painel', -177.6, -177.4, 4.2, 4.75, zc - 1.1, zc + 1.1)
        text('txt_plat', f'PLATAFORMA {k + 1}', 'LedAmarelo', -177.36, 4.48, zc, 0.26, face='+x', depth=0.005)
        for cx in (-177.55, -177.45):
            box('haste', 'Viga', cx - 0.02, cx + 0.02, 4.75, 5.55, zc - 0.9, zc - 0.86)
            box('haste', 'Viga', cx - 0.02, cx + 0.02, 4.75, 5.55, zc + 0.86, zc + 0.9)
    # painel de partidas
    box('painel', 'Painel', BX1 + 0.05, BX1 + 0.25, 2.9, 4.2, 12.0, 16.0)
    linhas = ['PARTIDAS', 'PORTO ALEGRE   14:30', 'ALVORADA      15:10', 'TRAMANDAI     15:40', 'TORRES        16:20']
    for i, l in enumerate(linhas):
        text('partidas', l, 'LedAmarelo', BX1 + 0.27, 4.0 - i * 0.24, 14.0, 0.17 if i else 0.2, face='+x', depth=0.004)
    # bilheteria (quiosque na plataforma)
    box('bilheteria', 'Bege', -184.5, -181.5, 0.2, 2.7, -4.0, -1.0, bevel=0.03)
    box('bilheteria_vidro', 'Vidro', -181.52, -181.45, 1.05, 2.2, -3.7, -1.3)
    box('bilheteria_balcao', 'Marrom', -181.5, -181.1, 1.0, 1.08, -3.7, -1.3)
    box('bilheteria_placa', 'Vermelho', -181.45, -181.35, 2.25, 2.62, -3.8, -1.2)
    text('txt_bil', 'BILHETERIA', 'LedAmarelo', -181.33, 2.44, -2.5, 0.22, face='+x', depth=0.004)
    # bancos de metal, lixeiras e floreiras
    for zc in range(-28, 29, 7):
        if -5 < zc < 0:
            continue
        bx = -183.2
        box('banco_assento', 'Banco', bx - 0.25, bx + 0.25, 0.62, 0.68, zc - 0.9, zc + 0.9)
        box('banco_encosto', 'Banco', bx - 0.3, bx - 0.24, 0.68, 1.1, zc - 0.9, zc + 0.9)
        for dz in (-0.75, 0.75):
            box('banco_pe', 'Escuro', bx - 0.2, bx + 0.2, 0.2, 0.62, zc + dz - 0.04, zc + dz + 0.04)
        if zc % 14 == 0:
            cyl('lixeira', 'Lixeira', -179.0, 0.2, 1.05, zc + 2.5, 0.25, 12)
    for zc in (-38.0, 38.0):
        box('floreira', 'Concreto', -184.0, -179.0, 0, 0.55, zc - 1.0, zc + 1.0)
        box('terra', 'Terra', -183.8, -179.2, 0.55, 0.58, zc - 0.8, zc + 0.8)
        for k in range(5):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.45, location=G(-183.4 + k * 0.95, 0.95, zc + (0.3 if k % 2 else -0.3)))
            ob = bpy.context.active_object
            ob.name = 'arbusto'
            ob.data.materials.append(MATS['Planta'])
    # estacionamento de táxi na praça
    for zc in range(-36, 37, 4):
        if -9 < zc < 9:
            continue
        box('vaga', 'Pintura', -157.0, -152.0, 0.013, 0.02, zc - 0.05, zc + 0.05)
    box('placa_taxi', 'Amarelo', -151.2, -151.0, 1.8, 2.3, 10.5, 11.5)
    text('txt_taxi', 'TÁXI', 'Letra', -150.98, 2.05, 11.0, 0.28, face='+x', depth=0.004)
    box('poste_taxi', 'Viga', -151.15, -151.05, 0, 1.8, 10.95, 11.05)


# ---------------------------------------------------------------- ônibus (frente em +z, porta do lado direito = -x)
def onibus():
    L, W, H = 12.4, 2.55, 3.45
    hz = L / 2
    parts = []
    mat('Lataria', '#f4f4f2', 0.4, 0.35)
    mat('Verde', '#1f7a3e', 0.3, 0.4)
    mat('AmareloOn', '#f1c232', 0.3, 0.4)
    mat('VidroOn', '#121b22', 0.4, 0.06)
    mat('Pneu', '#161616', 0, 0.9)
    mat('Roda', '#c8ccd2', 0.9, 0.3)
    mat('Farol', '#ffffff', 0.2, 0.1, emit='#fff6d8', estr=1.5)
    mat('Lanterna', '#b01818', 0.1, 0.3, emit='#ff2020', estr=1.0)
    mat('Placa', '#ffcc33', 0, 0.3, emit='#ffcc33', estr=2.0)

    def b(name, m, x0, x1, y0, y1, z0, z1, bevel=0.0):
        parts.append(box(name, m, x0, x1, y0, y1, z0, z1, bevel))
    b('carroceria', 'Lataria', -W / 2, W / 2, 0.45, H, -hz, hz, bevel=0.12)
    b('faixa_verde', 'Verde', -W / 2 - 0.01, W / 2 + 0.01, 0.75, 1.05, -hz + 0.2, hz - 0.2)
    b('faixa_amarela', 'AmareloOn', -W / 2 - 0.012, W / 2 + 0.012, 1.05, 1.15, -hz + 0.2, hz - 0.2)
    b('janelas', 'VidroOn', -W / 2 - 0.015, W / 2 + 0.015, 1.6, 2.85, -hz + 1.2, hz - 1.6)
    b('parabrisa', 'VidroOn', -W / 2 + 0.12, W / 2 - 0.12, 1.25, 3.2, hz - 0.03, hz + 0.02)
    b('vidro_tras', 'VidroOn', -W / 2 + 0.25, W / 2 - 0.25, 2.1, 3.1, -hz - 0.02, -hz + 0.03)
    b('porta', 'VidroOn', -W / 2 - 0.02, -W / 2 + 0.01, 0.5, 2.9, hz - 1.45, hz - 0.45)
    b('para_choque_f', 'Escuro', -W / 2, W / 2, 0.35, 0.7, hz - 0.05, hz + 0.12)
    b('para_choque_t', 'Escuro', -W / 2, W / 2, 0.35, 0.7, -hz - 0.12, -hz + 0.05)
    b('letreiro_on', 'Painel', -0.9, 0.9, 3.0, 3.3, hz + 0.02, hz + 0.05)
    for sx in (-1, 1):
        b('farol', 'Farol', sx * 0.85 - 0.25, sx * 0.85 + 0.25, 0.75, 0.95, hz + 0.02, hz + 0.08)
        b('lanterna', 'Lanterna', sx * 0.95 - 0.15, sx * 0.95 + 0.15, 0.8, 1.6, -hz - 0.08, -hz - 0.02)
        b('retrovisor', 'Escuro', sx * (W / 2 + 0.1) - 0.06, sx * (W / 2 + 0.1) + 0.06, 2.2, 2.7, hz - 0.1, hz + 0.2)
    parts.append(text('destino', 'CAPÃO DA CANOA', 'Placa', 0, 3.15, hz + 0.06, 0.2, face='+z', depth=0.004))
    for zc in (hz - 2.3, -hz + 3.0, -hz + 1.8):
        for sx in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.52, depth=0.32, location=G(sx * (W / 2 - 0.2), 0.52, zc), rotation=(0, math.pi / 2, 0))
            t = bpy.context.active_object
            t.name = 'pneu'
            t.data.materials.append(MATS['Pneu'])
            parts.append(t)
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.3, depth=0.34, location=G(sx * (W / 2 - 0.2), 0.52, zc), rotation=(0, math.pi / 2, 0))
            r = bpy.context.active_object
            r.name = 'roda'
            r.data.materials.append(MATS['Roda'])
            parts.append(r)
    return parts


def merge_by_material(objs, prefix):
    """Junta as peças estáticas por material (poucas chamadas de desenho no jogo)."""
    groups = {}
    for o in objs:
        if o.type != 'MESH' or not o.data.materials:
            continue
        groups.setdefault(o.data.materials[0].name, []).append(o)
    out = []
    for name, obs in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        bpy.ops.object.convert(target='MESH')  # aplica bevel etc.
        if len(obs) > 1:
            bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = f'{prefix}_{name}'
        out.append(ob)
    return out


def export(path, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)


def preview(path, eye, target):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c')
    co = link(bpy.data.objects.new('C', cam))
    sc.camera = co
    co.location = G(*eye)
    co.rotation_euler = (G(*target) - co.location).to_track_quat('-Z', 'Y').to_euler()
    cam.lens = 24
    for rot, en in (((0.8, 0.3, 2.2), 3.5), ((1.0, 0, -1.0), 1.0)):
        l = bpy.data.lights.new('s', 'SUN')
        l.energy = en
        lo = link(bpy.data.objects.new('S', l))
        lo.rotation_euler = rot
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.color = (0.55, 0.65, 0.8)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 16
    sc.render.resolution_x, sc.render.resolution_y = 1100, 620
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    out_r = args[0] if args else '/tmp/rodoviaria.glb'
    out_b = args[1] if len(args) > 1 else '/tmp/onibus.glb'
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    materials()
    rodoviaria()
    rod = merge_by_material([o for o in bpy.data.objects], 'rod')
    bus = merge_by_material(onibus(), 'bus')
    export(out_r, rod)
    export(out_b, bus)
    if len(args) > 2:
        bpy.ops.wm.save_as_mainfile(filepath=args[2])
    if 'preview' in args:
        for o in bus:
            o.location.x += -172.0
            o.location.y += 6.0  # ônibus parado na baia (Blender y = -z do jogo)
        preview('/tmp/rod_prev.png', (-150.0, 7.0, -24.0), (-186.0, 2.5, 4.0))

