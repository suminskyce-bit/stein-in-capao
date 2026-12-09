"""Detalhes do ESGOTO DE CAPÃO (capítulo do Whisky), nas coordenadas LOCAIS do capítulo
(o jogo posiciona a raiz longe do mapa). A física das plataformas é do jogo; aqui é o visual:
canos com flanges, válvulas, luminárias gradeadas, musgo, lixo boiando, grades no teto,
o laboratório do Dr. Kranz e as saídas de esgoto da arena dos ratos.

python3 tools/blender/esgoto.py public/models/esgoto.glb [esgoto.blend]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *  # noqa

random.seed(7)
ARENA_Z, ARENA_R = 142, 14.5


def main():
    out = sys.argv[-2] if sys.argv[-1].endswith('.blend') else sys.argv[-1]
    reset()
    mat('Cano', '#6b4a2f', metal=0.6, rough=0.45)
    mat('CanoVerde', '#3f5a3a', metal=0.5, rough=0.5)
    mat('Flange', '#8d8d8d', metal=0.85, rough=0.3)
    mat('Valvula', '#b5452a', metal=0.6, rough=0.4)
    mat('Grade', '#2f2f2f', metal=0.8, rough=0.4)
    mat('Lampada', '#fff0c8', emit='#ffd27a', estr=4.0)
    mat('Musgo', '#3f6b2b', rough=0.9, emit='#0f2a08', estr=0.3)
    mat('Lodo', '#59ff3a', rough=0.2, emit='#2fbf1a', estr=1.2)
    mat('Barril', '#1d6fb8', metal=0.3, rough=0.5)
    mat('Pneu', '#141414', rough=0.9)
    mat('Cone', '#ff6b00', rough=0.6)
    mat('Madeira', '#6b4a2f', rough=0.9)
    mat('Vidro', '#9fe6ff', rough=0.05, emit='#3fbfff', estr=0.4)
    mat('Soro', '#7bff6a', rough=0.1, emit='#3fff2a', estr=2.0)
    mat('Quadro', '#1f2a24', rough=0.9)
    mat('Giz', '#f4f1de', rough=0.9, emit='#f4f1de', estr=0.2)
    mat('Tijolo', '#4a3a30', rough=0.95)
    P = []
    # canos nas duas paredes, com flanges a cada 6 m
    for sx in (-1, 1):
        for (y, r, m) in ((2.45, 0.19, 'Cano'), (3.25, 0.12, 'CanoVerde')):
            P.append(cyl(f'cano{sx}{y}', m, (sx * 3.8, y, -8), (sx * 3.8, y, 128), r, seg=14))
            z = -6
            while z < 128:
                P.append(cyl(f'fl{sx}{y}{z}', 'Flange', (sx * 3.8, y, z - 0.06), (sx * 3.8, y, z + 0.06), r + 0.05, seg=14))
                z += 6
        # canos que descem até a água
        for z in (14, 44, 72, 96, 108):
            P.append(cyl(f'desce{sx}{z}', 'Cano', (sx * 3.7, 3.25, z), (sx * 3.7, -0.6, z), 0.1, seg=10))
        # luminárias gradeadas
        for z in (8, 38, 68, 100, 118):
            P.append(cyl(f'lumBase{sx}{z}', 'Grade', (sx * 3.95, 3.7, z), (sx * 3.6, 3.7, z), 0.08, seg=10))
            P.append(sphere(f'lum{sx}{z}', 'Lampada', (sx * 3.5, 3.7, z), 0.12))
            for k in range(4):
                a = k / 4 * math.tau
                P.append(cyl(f'gaiola{sx}{z}{k}', 'Grade', (sx * 3.5 + math.cos(a) * 0.16, 3.55, z + math.sin(a) * 0.16), (sx * 3.5 + math.cos(a) * 0.16, 3.85, z + math.sin(a) * 0.16), 0.012, seg=4))
        # musgo perto da água
        for i in range(14):
            z = random.uniform(-6, 126)
            P.append(sphere(f'musgo{sx}{i}', 'Musgo', (sx * 3.95, random.uniform(-0.3, 0.8), z), random.uniform(0.3, 0.7), (0.15, 0.6, 1.6)))
    # válvulas (volantes vermelhos)
    for (x, y, z) in ((-3.75, 1.6, 22), (3.75, 1.6, 58), (-3.75, 1.6, 90), (3.75, 1.6, 113)):
        sx = 1 if x > 0 else -1
        P.append(torus(f'val{z}', 'Valvula', (x - sx * 0.12, y, z), 0.28, 0.035, rot=(0, 0, math.pi / 2), seg=24, mseg=8))
        P.append(cyl(f'valEixo{z}', 'Flange', (x, y, z), (x - sx * 0.14, y, z), 0.05))
        for k in range(3):
            a = k / 3 * math.tau
            P.append(cyl(f'valRaio{z}{k}', 'Valvula', (x - sx * 0.12, y, z), (x - sx * 0.12, y + math.cos(a) * 0.27, z + math.sin(a) * 0.27), 0.018, seg=5))
    # grades no teto (luz de cima)
    for z in (18, 52, 86):
        P.append(box(f'gradeTeto{z}', 'Grade', (0, 6.75, z), (1.6, 0.06, 1.6)))
    # lixo boiando no canal (fora do caminho)
    junk = [(0.6, 9, 'barril'), (-0.8, 14, 'pneu'), (0.4, 40, 'cone'), (-0.5, 63, 'barril'), (0.9, 70, 'pneu'), (-0.3, 44, 'tabua'), (1.0, 33, 'tabua')]
    for x, z, k in junk:
        if k == 'barril':
            P.append(cyl(f'barril{z}', 'Barril', (x, -0.95, z), (x, -0.25, z + 0.2), 0.3, seg=16))
        elif k == 'pneu':
            P.append(torus(f'pneu{z}', 'Pneu', (x, -0.7, z), 0.32, 0.12, rot=(0.3, 0, 0), seg=20, mseg=8))
        elif k == 'cone':
            P.append(cyl(f'cone{z}', 'Cone', (x, -0.8, z), (x + 0.3, -0.5, z + 0.1), 0.25, 0.03, seg=12))
        else:
            P.append(box(f'tabua{z}', 'Madeira', (x, -0.72, z), (0.25, 0.05, 1.4), rot=(0, 0.4, 0)))
    # laboratório do Dr. Kranz
    P.append(box('estante', 'Madeira', (-3.7, 1.2, 113.2), (0.4, 2.4, 2.6)))
    for i in range(9):
        P.append(cyl(f'pote{i}', 'Vidro' if i % 3 else 'Soro', (-3.62, 0.55 + (i // 3) * 0.75, 112.3 + (i % 3) * 0.8), (-3.62, 0.85 + (i // 3) * 0.75, 112.3 + (i % 3) * 0.8), 0.13, seg=12))
    P.append(box('quadro', 'Quadro', (-3.95, 2.3, 118.5), (0.05, 1.4, 2.4)))
    P.append(text('formula', 'Giz', 'SORO X-12\nRATO × 10 = ?!', (-3.9, 2.35, 118.5), size=0.22, rot=(0, math.pi / 2, 0)))
    P.append(tube_path('fio', 'Pneu', [(-3.2, 1.1, 116), (-2.0, 0.05, 116.8), (0.5, 0.05, 117.2), (1.4, 0.3, 117.4)], 0.03))
    # arena: saídas de esgoto na parede e escorridos de lodo
    for i in range(6):
        a = i / 6 * math.tau + 0.3
        x = math.sin(a) * (ARENA_R + 0.8)
        z = ARENA_Z + math.cos(a) * (ARENA_R + 0.8)
        xi = math.sin(a) * (ARENA_R - 0.4)
        zi = ARENA_Z + math.cos(a) * (ARENA_R - 0.4)
        P.append(cyl(f'saida{i}', 'Cano', (x, 2.6, z), (xi, 2.4, zi), 0.75, seg=20, cap=False))
        P.append(box(f'escorre{i}', 'Lodo', (xi * 0.99, 1.25, ARENA_Z + (zi - ARENA_Z) * 0.99), (0.5, 2.4, 0.05), rot=(0, a, 0)))
    for i in range(10):
        a = i / 10 * math.tau
        P.append(box(f'ralo{i}', 'Grade', (math.sin(a) * 11.5, 0.02, ARENA_Z + math.cos(a) * 11.5), (0.9, 0.03, 0.9), rot=(0, a, 0)))
    apply_all(P)
    root = empty('Esgoto')
    for o in merge_by_material(P, 'Esgoto'):
        parent(o, root)
    if sys.argv[-1].endswith('.blend'):
        save_blend(sys.argv[-1])
    export(out)


if __name__ == '__main__':
    main()
