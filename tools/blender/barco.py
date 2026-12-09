"""Barco a remo da equipe JNV (missão do remo do JV): casco branco com faixa azul, interior de
madeira, 2 bancos, toletes de latão, boia salva-vidas, cabo enrolado e os dois remos como objetos
separados ('Remo_E' e 'Remo_D') com a origem no tolete (o jogo gira eles pra animar a remada).
Proa pra +z do jogo, quilha em y=0.

python3 tools/blender/barco.py public/models/barco.glb [barco.blend]
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *  # noqa
import bpy, bmesh

L = 4.2


def secao(z):
    """largura e altura da borda numa posição z (proa em +z)."""
    t = z / (L / 2)
    w = 0.72 * (1 - max(0, t) ** 2.2 * 0.92) * (1 - max(0, -t) ** 6 * 0.25)
    sheer = 0.62 + max(0, t) ** 2 * 0.28 + max(0, -t) ** 2 * 0.08
    keel = 0.0 + max(0, t) ** 3 * 0.25
    return w, sheer, keel


def casco(name, m, inset=0.0, flip=False):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    NZ, NA = 28, 12
    rings = []
    for i in range(NZ + 1):
        z = -L / 2 + L * i / NZ
        w, sheer, keel = secao(z)
        w = max(0.02, w - inset)
        ring = []
        for j in range(NA + 1):
            a = math.pi * j / NA  # 0 = borda esquerda, pi = borda direita
            x = -math.cos(a) * w
            y = keel + inset + (sheer - keel - inset) * (1 - math.sin(a) ** 0.8)
            ring.append(bm.verts.new(G(x, y, z)))
        rings.append(ring)
    for i in range(NZ):
        for j in range(NA):
            q = [rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]]
            bm.faces.new(q[::-1] if flip else q)
    # popa (espelho reto)
    bm.faces.new(rings[0] if flip else rings[0][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if flip:
        for f in bm.faces:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(MATS[m])
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def remo(name, sx):
    piv = (sx * 0.66, 0.66, 0.15)
    shaft = cyl(name + '_cabo', 'MadeiraEscura', piv, (sx * 2.0, 0.6, 0.15), 0.032, 0.03, seg=10)
    punho = cyl(name + '_punho', 'Couro', (sx * 0.5, 0.67, 0.15), (sx * 0.2, 0.68, 0.15), 0.036, 0.036, seg=10)
    pa = box(name + '_pa', 'AzulJNV', (sx * 2.3, 0.6, 0.15), (0.6, 0.025, 0.17), bevel=0.01)
    ob = join([shaft, punho, pa], name)
    bpy.context.scene.cursor.location = G(*piv)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return ob


def main():
    out = sys.argv[-2] if sys.argv[-1].endswith('.blend') else sys.argv[-1]
    reset()
    mat('CascoBranco', '#f4f6f6', rough=0.35)
    mat('AzulJNV', '#1d6fb8', rough=0.4)
    mat('Madeira', '#b88a55', rough=0.75)
    mat('MadeiraEscura', '#7a5230', rough=0.7)
    mat('Latao', '#b08d57', metal=0.85, rough=0.3)
    mat('Couro', '#2b2020', rough=0.6)
    mat('Laranja', '#ff6b00', rough=0.5)
    mat('Corda', '#c9a66b', rough=0.9)
    P = []
    out_hull = casco('casco', 'CascoBranco')
    inn = casco('dentro', 'Madeira', inset=0.05, flip=True)
    P += [out_hull, inn]
    # faixa azul e borda (alcatra)
    pts_e, pts_d = [], []
    for i in range(15):
        z = -L / 2 + 0.02 + (L - 0.1) * i / 14
        w, sheer, keel = secao(z)
        pts_e.append((-w, sheer, z))
        pts_d.append((w, sheer, z))
    P.append(tube_path('bordaE', 'AzulJNV', pts_e, 0.035))
    P.append(tube_path('bordaD', 'AzulJNV', pts_d, 0.035))
    faixa_e = [(-secao(p[2])[0] - 0.005, p[1] - 0.16, p[2]) for p in pts_e]
    faixa_d = [(secao(p[2])[0] + 0.005, p[1] - 0.16, p[2]) for p in pts_d]
    P.append(tube_path('faixaE', 'AzulJNV', faixa_e, 0.03))
    P.append(tube_path('faixaD', 'AzulJNV', faixa_d, 0.03))
    # bancos e assoalho
    for z in (-0.8, 0.6):
        w = secao(z)[0]
        P.append(box(f'banco{z}', 'Madeira', (0, 0.45, z), (w * 2 - 0.05, 0.05, 0.32), bevel=0.01))
    for i in range(3):
        P.append(box(f'tabua{i}', 'MadeiraEscura', (-0.15 + i * 0.15, 0.13, -0.1), (0.11, 0.02, 2.4)))
    # toletes
    for sx in (-1, 1):
        P.append(torus(f'tolete{sx}', 'Latao', (sx * 0.66, 0.72, 0.15), 0.05, 0.012, rot=(math.pi / 2, 0, 0), seg=16, mseg=6))
        P.append(cyl(f'pino{sx}', 'Latao', (sx * 0.66, 0.6, 0.15), (sx * 0.66, 0.7, 0.15), 0.015))
    # nome JNV nos dois lados
    for sx in (-1, 1):
        w, sheer, _ = secao(1.2)
        P.append(text(f'nome{sx}', 'AzulJNV', 'JNV', (sx * (w + 0.01), sheer - 0.3, 1.2), size=0.22, rot=(0, sx * math.pi / 2, 0)))
    # boia salva-vidas e cabo enrolado
    P.append(torus('boia', 'Laranja', (0.25, 0.14, -1.5), 0.22, 0.07, seg=24, mseg=10))
    for i in range(4):
        P.append(torus(f'corda{i}', 'Corda', (-0.25, 0.12 + i * 0.03, 1.15), 0.14 - i * 0.01, 0.018, seg=20, mseg=6))
    apply_all(P)
    root = empty('Barco')
    for o in merge_by_material(P, 'Barco'):
        parent(o, root)
    for sx, nm in ((1, 'Remo_E'), (-1, 'Remo_D')):
        r = remo(nm, sx)
        parent(r, root)
    if sys.argv[-1].endswith('.blend'):
        save_blend(sys.argv[-1])
    export(out)


if __name__ == '__main__':
    main()
