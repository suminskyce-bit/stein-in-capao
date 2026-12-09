"""A FERA — a transformação monstruosa do Whisky (Prompt Master §11 e §19).

Não é um cachorro aumentado: é um chihuahua deformado de 4 patas compridas, costelas aparentes,
espinhos na coluna, orelhas de morcego gigantes, olhos esbugalhados vermelhos, mandíbula cheia de
dentes e rachaduras brilhando no couro. Esqueleto (armature) com peças rígidas presas nos ossos e
4 animações: idle, walk, run, attack. Focinho pra +z do jogo, patas em y=0, ~4,6 m de comprimento.

python3 tools/blender/fera.py public/models/fera.glb [fera.blend]
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *  # noqa
import bpy
from mathutils import Vector

FPS = 24


def materiais():
    mat('Couro', '#1d1615', rough=0.82)
    mat('CouroClaro', '#3a2420', rough=0.85)
    mat('Brasa', '#ff3a1a', rough=0.4, emit='#ff2a00', estr=3.0)
    mat('OlhoFera', '#ff2010', rough=0.1, emit='#ff1a00', estr=6.0)
    mat('Pupila', '#0a0000', rough=0.1)
    mat('Osso', '#e8dcc0', rough=0.5)
    mat('Garra', '#0f0b0a', rough=0.35, metal=0.2)
    mat('Gengiva', '#5a1418', rough=0.6)
    mat('OrelhaFera', '#4a1d18', rough=0.8)
    mat('Espinho', '#2a1f1c', rough=0.5)


# ossos (coordenadas do jogo): nome -> (cabeça, cauda, pai)
BONES = {
    'raiz': ((0, 0, 0), (0, 0.4, 0), None),
    'quadril': ((0, 1.95, -1.15), (0, 2.1, -0.1), 'raiz'),
    'peito': ((0, 2.1, -0.1), (0, 2.25, 0.9), 'quadril'),
    'pescoco': ((0, 2.25, 0.9), (0, 2.6, 1.6), 'peito'),
    'cabeca': ((0, 2.6, 1.6), (0, 2.6, 2.6), 'pescoco'),
    'mandibula': ((0, 2.42, 1.75), (0, 2.2, 2.5), 'cabeca'),
    'rabo1': ((0, 2.0, -1.5), (0, 2.25, -2.5), 'quadril'),
    'rabo2': ((0, 2.25, -2.5), (0, 2.0, -3.4), 'rabo1'),
}
for sx, side in ((1, 'E'), (-1, 'D')):
    BONES[f'bracoSup{side}'] = ((sx * 0.62, 2.0, 0.75), (sx * 0.72, 1.05, 1.05), 'peito')
    BONES[f'bracoInf{side}'] = ((sx * 0.72, 1.05, 1.05), (sx * 0.72, 0.08, 0.85), f'bracoSup{side}')
    BONES[f'pernaSup{side}'] = ((sx * 0.6, 1.85, -1.35), (sx * 0.68, 1.0, -1.75), 'quadril')
    BONES[f'pernaInf{side}'] = ((sx * 0.68, 1.0, -1.75), (sx * 0.68, 0.08, -1.3), f'pernaSup{side}')


def armature():
    arm_d = bpy.data.armatures.new('FeraRig')
    arm = bpy.data.objects.new('Fera', arm_d)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_d.edit_bones
    for name, (h, t, par) in BONES.items():
        b = eb.new(name)
        b.head = G(*h)
        b.tail = G(*t)
        if par:
            b.parent = eb[par]
            b.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def prende(obs, arm, bone):
    for o in obs:
        if o is None:
            continue
        mw = o.matrix_world.copy()
        o.parent = arm
        o.parent_type = 'BONE'
        o.parent_bone = bone
        o.matrix_world = mw


def corpo(arm):
    parts = {}
    # tronco: quadril e peito (costelas aparentes)
    q = [subsurf(sphere('quadril', 'Couro', (0, 1.95, -1.0), 0.62, (0.82, 0.8, 1.35)))]
    for i in range(5):
        z = -0.55 + i * 0.26
        q.append(torus(f'costela{i}', 'Osso', (0, 2.02, z + 0.2), 0.56 - abs(i - 2) * 0.03, 0.05, rot=(math.pi / 2, 0, 0), seg=24))
    parts['quadril'] = q
    p = [subsurf(sphere('peito', 'Couro', (0, 2.15, 0.45), 0.72, (0.92, 0.95, 1.15)))]
    p.append(sphere('peitoBrasa', 'Brasa', (0, 1.75, 0.6), 0.35, (0.6, 0.3, 1.0)))
    for i in range(7):
        z = -1.4 + i * 0.4
        y = 2.55 + math.sin(i / 6 * math.pi) * 0.25
        p.append(cyl(f'espinho{i}', 'Espinho', (0, y - 0.15, z), (0, y + 0.45 + (0.2 if i in (2, 3, 4) else 0), z - 0.25), 0.09, 0.0, seg=8))
    parts['peito'] = p
    parts['pescoco'] = [cyl('pescoco', 'Couro', (0, 2.2, 0.85), (0, 2.6, 1.65), 0.36, 0.3, seg=18), cyl('pescocoBrasa', 'Brasa', (0, 2.08, 1.0), (0, 2.42, 1.62), 0.06, 0.04, seg=8)]
    # cabeça de chihuahua monstruoso: crânio bojudo, olhos esbugalhados, orelhas enormes
    h = [subsurf(sphere('cranio', 'Couro', (0, 2.78, 1.95), 0.5, (1.05, 0.95, 1.0)))]
    h.append(cyl('focinho', 'CouroClaro', (0, 2.62, 2.2), (0, 2.5, 2.85), 0.3, 0.14, seg=18))
    h.append(sphere('nariz', 'Pupila', (0, 2.53, 2.88), 0.09))
    for sx in (-1, 1):
        h.append(sphere(f'olho{sx}', 'OlhoFera', (sx * 0.27, 2.86, 2.28), 0.15))
        h.append(sphere(f'pupila{sx}', 'Pupila', (sx * 0.3, 2.87, 2.41), 0.05, (1, 1.6, 0.5)))
        # orelhas de morcego (gigantes, viradas pra fora)
        h.append(cyl(f'orelha{sx}', 'OrelhaFera', (sx * 0.32, 3.1, 1.85), (sx * 0.95, 3.95, 1.55), 0.32, 0.02, seg=4))
        h.append(cyl(f'orelhaBrasa{sx}', 'Brasa', (sx * 0.36, 3.12, 1.92), (sx * 0.86, 3.75, 1.66), 0.14, 0.0, seg=4))
        for j in range(4):
            h.append(cyl(f'dentecima{sx}{j}', 'Osso', (sx * (0.08 + j * 0.05), 2.46, 2.45 + j * 0.08 * 0 + 0.1 * j), (sx * (0.08 + j * 0.05), 2.28, 2.47 + 0.1 * j), 0.035, 0.0, seg=6))
    h.append(sphere('gengiva', 'Gengiva', (0, 2.48, 2.45), 0.24, (1, 0.35, 1.6)))
    parts['cabeca'] = h
    j = [cyl('mandibula', 'CouroClaro', (0, 2.38, 1.85), (0, 2.22, 2.65), 0.24, 0.1, seg=16)]
    for sx in (-1, 1):
        for k in range(4):
            j.append(cyl(f'dentebaixo{sx}{k}', 'Osso', (sx * (0.07 + k * 0.04), 2.28, 2.05 + k * 0.13), (sx * (0.07 + k * 0.04), 2.46, 2.07 + k * 0.13), 0.03, 0.0, seg=6))
    parts['mandibula'] = j
    parts['rabo1'] = [cyl('rabo1', 'Couro', (0, 2.0, -1.5), (0, 2.25, -2.5), 0.2, 0.13, seg=14), cyl('raboEsp', 'Espinho', (0, 2.3, -2.0), (0, 2.65, -2.25), 0.07, 0, seg=6)]
    parts['rabo2'] = [cyl('rabo2', 'Couro', (0, 2.25, -2.5), (0, 2.0, -3.4), 0.13, 0.03, seg=12), sphere('raboPonta', 'Brasa', (0, 2.0, -3.4), 0.08)]
    for sx, side in ((1, 'E'), (-1, 'D')):
        parts[f'bracoSup{side}'] = [cyl(f'bs{side}', 'Couro', (sx * 0.62, 2.0, 0.75), (sx * 0.72, 1.05, 1.05), 0.26, 0.14, seg=14), sphere(f'cotovelo{side}', 'CouroClaro', (sx * 0.72, 1.05, 1.05), 0.17)]
        parts[f'bracoInf{side}'] = [cyl(f'bi{side}', 'Couro', (sx * 0.72, 1.05, 1.05), (sx * 0.72, 0.12, 0.88), 0.13, 0.1, seg=12), sphere(f'mao{side}', 'CouroClaro', (sx * 0.72, 0.12, 0.95), 0.17, (1, 0.55, 1.3))]
        parts[f'bracoInf{side}'] += [cyl(f'garraM{side}{k}', 'Garra', (sx * 0.72 + (k - 1) * 0.09, 0.1, 1.08), (sx * 0.72 + (k - 1) * 0.12, 0.0, 1.38), 0.04, 0.0, seg=6) for k in range(3)]
        parts[f'pernaSup{side}'] = [cyl(f'ps{side}', 'Couro', (sx * 0.6, 1.85, -1.35), (sx * 0.68, 1.0, -1.75), 0.3, 0.15, seg=14), sphere(f'joelho{side}', 'CouroClaro', (sx * 0.68, 1.0, -1.75), 0.17)]
        parts[f'pernaInf{side}'] = [cyl(f'pi{side}', 'Couro', (sx * 0.68, 1.0, -1.75), (sx * 0.68, 0.12, -1.32), 0.13, 0.1, seg=12), sphere(f'pe{side}', 'CouroClaro', (sx * 0.68, 0.12, -1.22), 0.17, (1, 0.55, 1.3))]
        parts[f'pernaInf{side}'] += [cyl(f'garraP{side}{k}', 'Garra', (sx * 0.68 + (k - 1) * 0.09, 0.1, -1.1), (sx * 0.68 + (k - 1) * 0.12, 0.0, -0.84), 0.04, 0.0, seg=6) for k in range(3)]
    allp = [o for v in parts.values() for o in v]
    apply_all(allp)
    for bone, obs in parts.items():
        merged = merge_by_material(obs, 'Fera_' + bone)
        prende(merged, arm, bone)


def anima(arm):
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    pb = arm.pose.bones
    for b in pb:
        b.rotation_mode = 'XYZ'
    ad = arm.animation_data_create()
    S = math.sin

    def clip(name, frames, fn):
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        ad.action = act
        for f in range(frames + 1):
            t = f / frames
            for b in pb:
                b.rotation_euler = (0, 0, 0)
                b.location = (0, 0, 0)
            fn(t, pb)
            for b in pb:
                b.keyframe_insert('rotation_euler', frame=f + 1)
                if b.name in ('quadril', 'raiz'):
                    b.keyframe_insert('location', frame=f + 1)
        tr = ad.nla_tracks.new()
        tr.name = name
        tr.strips.new(name, 1, act)
        tr.mute = True
        ad.action = None

    def legs(pb, t, amp, lift, phases):
        for side, ph in phases.items():
            a = t * math.tau + ph
            up = 'bracoSup' if side in ('FE', 'FD') else 'pernaSup'
            lo = 'bracoInf' if side in ('FE', 'FD') else 'pernaInf'
            sd = side[1]
            pb[up + sd].rotation_euler[0] = S(a) * amp
            pb[lo + sd].rotation_euler[0] = -max(0.0, S(a + 1.2)) * lift

    def idle(t, pb):
        a = t * math.tau
        pb['peito'].rotation_euler[0] = S(a) * 0.04
        pb['pescoco'].rotation_euler[0] = S(a + 0.5) * 0.05
        pb['cabeca'].rotation_euler[2] = S(a * 2) * 0.12
        pb['mandibula'].rotation_euler[0] = 0.08 + max(0, S(a * 2)) * 0.12
        pb['rabo1'].rotation_euler[2] = S(a * 2) * 0.35
        pb['rabo2'].rotation_euler[2] = S(a * 2 - 0.7) * 0.45
        pb['quadril'].location[2] = S(a) * 0.03

    def walk(t, pb):
        legs(pb, t, 0.45, 0.7, {'FE': 0, 'FD': math.pi, 'TE': math.pi, 'TD': 0})
        a = t * math.tau
        pb['quadril'].location[2] = abs(S(a)) * 0.06
        pb['peito'].rotation_euler[2] = S(a) * 0.05
        pb['cabeca'].rotation_euler[0] = S(a * 2) * 0.06
        pb['rabo1'].rotation_euler[2] = S(a) * 0.4
        pb['rabo2'].rotation_euler[2] = S(a - 0.8) * 0.5
        pb['mandibula'].rotation_euler[0] = 0.15

    def run(t, pb):
        legs(pb, t, 0.85, 1.1, {'FE': 0, 'FD': 0.35, 'TE': math.pi, 'TD': math.pi + 0.35})
        a = t * math.tau
        pb['quadril'].location[2] = S(a) * 0.14
        pb['peito'].rotation_euler[0] = S(a) * 0.12
        pb['pescoco'].rotation_euler[0] = -S(a) * 0.1
        pb['rabo1'].rotation_euler[0] = 0.3 + S(a) * 0.2
        pb['mandibula'].rotation_euler[0] = 0.35

    def attack(t, pb):
        # empina, abre a bocarra e dá o bote
        k = math.sin(min(1, t * 1.6) * math.pi)
        bite = max(0.0, math.sin(t * math.pi * 2.2))
        pb['peito'].rotation_euler[0] = -0.35 * k
        pb['pescoco'].rotation_euler[0] = -0.4 * k + 0.5 * max(0, t - 0.55)
        pb['cabeca'].rotation_euler[0] = 0.25 * k
        pb['mandibula'].rotation_euler[0] = 0.15 + 0.75 * bite
        pb['bracoSupE'].rotation_euler[0] = -0.9 * k
        pb['bracoSupD'].rotation_euler[0] = -0.7 * k
        pb['bracoInfE'].rotation_euler[0] = 0.8 * k
        pb['bracoInfD'].rotation_euler[0] = 0.6 * k
        pb['rabo1'].rotation_euler[0] = 0.5 * k
        pb['quadril'].location[2] = 0.25 * k

    clip('idle', 48, idle)
    clip('walk', 24, walk)
    clip('run', 14, run)
    clip('attack', 30, attack)
    bpy.ops.object.mode_set(mode='OBJECT')


def main():
    out = sys.argv[-2] if sys.argv[-1].endswith('.blend') else sys.argv[-1]
    reset()
    bpy.context.scene.render.fps = FPS
    materiais()
    arm = armature()
    corpo(arm)
    anima(arm)
    if sys.argv[-1].endswith('.blend'):
        save_blend(sys.argv[-1])
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_animations=True, export_animation_mode='ACTIONS', export_yup=True)
    print('exportado', out)


if __name__ == '__main__':
    main()
