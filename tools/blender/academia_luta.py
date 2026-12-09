"""Academia do Felipe na NOITE DA LUTA (investigação com os três protagonistas), coordenadas LOCAIS
do capítulo: grade do octógono, refletores no teto, placar, aparelhos (supino, rack de halteres,
anilhas, espelhos), assentos coloridos na arquibancada, armários detalhados e a grade do duto.

python3 tools/blender/academia_luta.py public/models/academia_luta.glb [academia_luta.blend]
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *  # noqa


def main():
    out = sys.argv[-2] if sys.argv[-1].endswith('.blend') else sys.argv[-1]
    reset()
    mat('Ferro', '#2b2d31', metal=0.8, rough=0.35)
    mat('Cromo', '#cfd4d8', metal=0.95, rough=0.15)
    mat('Tela', '#9aa0a6', metal=0.7, rough=0.4)
    mat('Acolchoado', '#7a1f1f', rough=0.6)
    mat('Preto', '#141414', rough=0.7)
    mat('Amarelo', '#ffb703', rough=0.5)
    mat('Espelho', '#c8d6e5', metal=1.0, rough=0.02)
    mat('Placar', '#0b0b0b', rough=0.6)
    mat('LedVermelho', '#ff2a1a', emit='#ff2a1a', estr=3.0)
    mat('LedAzul', '#3a86ff', emit='#3a86ff', estr=3.0)
    mat('Refletor', '#fff6d8', emit='#fff1c0', estr=5.0)
    mat('Assento1', '#e63946', rough=0.5)
    mat('Assento2', '#1d3557', rough=0.5)
    P = []
    # grade do octógono (8 painéis de tela)
    R = 3.4
    for i in range(8):
        a0 = (i / 8) * math.tau + math.pi / 8
        a1 = ((i + 1) / 8) * math.tau + math.pi / 8
        x0, z0 = math.cos(a0) * R, 1 + math.sin(a0) * R
        x1, z1 = math.cos(a1) * R, 1 + math.sin(a1) * R
        for k in range(7):
            t = k / 6
            P.append(cyl(f'telaV{i}{k}', 'Tela', (x0 + (x1 - x0) * t, 0.35, z0 + (z1 - z0) * t), (x0 + (x1 - x0) * t, 1.95, z0 + (z1 - z0) * t), 0.008, seg=4))
        for y in (0.6, 1.0, 1.4, 1.8):
            P.append(cyl(f'telaH{i}{y}', 'Tela', (x0, y, z0), (x1, y, z1), 0.008, seg=4))
        P.append(cyl(f'topo{i}', 'Acolchoado', (x0, 1.98, z0), (x1, 1.98, z1), 0.06, seg=8))
    # refletores no teto (treliça + 4 canhões apontando pro tatame)
    for sx in (-1, 1):
        P.append(cyl(f'trelica{sx}', 'Ferro', (sx * 4.5, 4.9, -3), (sx * 4.5, 4.9, 5), 0.06, seg=8))
        for z in (-1.5, 3.5):
            P.append(cyl(f'canhao{sx}{z}', 'Ferro', (sx * 4.5, 4.75, z), (sx * 3.9, 4.35, z * 0.7 + 0.3), 0.18, 0.24, seg=14))
            P.append(sphere(f'luz{sx}{z}', 'Refletor', (sx * 3.85, 4.3, z * 0.7 + 0.3), 0.17, (1, 1, 0.4)))
    # placar
    P.append(box('placar', 'Placar', (0, 4.0, 7.9), (5, 1.2, 0.15)))
    P.append(text('placarTxt1', 'LedVermelho', 'PEREIRA 0', (-1.25, 4.05, 7.8), size=0.36, rot=(0, math.pi, 0)))
    P.append(text('placarTxt2', 'LedAzul', '0 HOLFAKER', (1.25, 4.05, 7.8), size=0.36, rot=(0, math.pi, 0)))
    # assentos da arquibancada
    for row in range(3):
        for i in range(14):
            x = -7 + i * 1.08
            P.append(box(f'assento{row}{i}', 'Assento1' if (i + row) % 2 else 'Assento2', (x, 0.55 + row * 0.5 + 0.05, 6.25 + row * 0.6), (0.9, 0.08, 0.42), bevel=0.02))
    # aparelhos: supino e rack de halteres nos cantos do salão
    for sx in (-1, 1):
        cx = sx * 7.8
        P.append(box(f'banco{sx}', 'Acolchoado', (cx, 0.45, 4.2), (0.35, 0.12, 1.3), bevel=0.03))
        P.append(cyl(f'pe{sx}', 'Ferro', (cx, 0, 4.2), (cx, 0.4, 4.2), 0.05))
        for dz in (-0.55, 0.55):
            P.append(cyl(f'suporte{sx}{dz}', 'Ferro', (cx + 0.3 * sx * 0, 0, 3.6 + (dz + 0.55)), (cx, 1.1, 3.6 + (dz + 0.55)), 0.035))
        P.append(cyl(f'barra{sx}', 'Cromo', (cx - 0.9, 1.1, 3.6), (cx + 0.9, 1.1, 3.6), 0.02))
        for e in (-0.75, 0.75):
            P.append(cyl(f'anilha{sx}{e}', 'Preto', (cx + e - 0.04, 1.1, 3.6), (cx + e + 0.04, 1.1, 3.6), 0.24, seg=20))
        P.append(box(f'rack{sx}', 'Ferro', (cx, 0.5, -2.5), (0.6, 0.05, 2.4)))
        for k in range(6):
            z = -3.5 + k * 0.4
            P.append(cyl(f'halter{sx}{k}', 'Cromo', (cx - 0.18, 0.62, z), (cx + 0.18, 0.62, z), 0.018))
            for e in (-0.16, 0.16):
                P.append(cyl(f'halterP{sx}{k}{e}', 'Preto', (cx + e - 0.03, 0.62, z), (cx + e + 0.03, 0.62, z), 0.06 + k * 0.006, seg=12))
    # espelhos na parede sul e faixas amarelas no chão
    for x in (-6, 6):
        P.append(box(f'espelho{x}', 'Espelho', (x, 1.6, -7.95), (3.2, 2, 0.03)))
    P.append(box('faixa1', 'Amarelo', (0, 0.006, -6.5), (18, 0.01, 0.08)))
    # armários dos vestiários: puxadores e ventilação
    for sx in (-1, 1):
        cx = sx * 14.2
        zf = -3.28 if sx < 0 else 3.28
        for i in range(4):
            lx = cx + (i - 1.5) * 1.5
            P.append(box(f'puxador{sx}{i}', 'Cromo', (lx + 0.45, 1.05, zf * 1.0), (0.04, 0.22, 0.05)))
            for k in range(4):
                P.append(box(f'vent{sx}{i}{k}', 'Preto', (lx, 1.75 - k * 0.07, zf), (0.6, 0.025, 0.02)))
    # grade do duto nos fundos e a boca do duto no vestiário A
    P.append(box('gradeDuto', 'Ferro', (-4, 0.04, -10.6), (0.95, 0.06, 0.95)))
    for k in range(5):
        P.append(box(f'gradeDutoR{k}', 'Cromo', (-4.38 + k * 0.19, 0.08, -10.6), (0.04, 0.03, 0.9)))
    P.append(box('bocaDuto', 'Ferro', (-14, 3.0, 0.5), (0.9, 0.06, 0.9)))
    apply_all(P)
    root = empty('AcademiaLuta')
    for o in merge_by_material(P, 'Acad'):
        parent(o, root)
    if sys.argv[-1].endswith('.blend'):
        save_blend(sys.argv[-1])
    export(out)


if __name__ == '__main__':
    main()
