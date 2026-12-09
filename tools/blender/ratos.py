"""Os dois ratos-chefes do esgoto (criação original do Stein in Capão):
- BOLOTA: grandalhão, gordo, marrom-acinzentado, capacete de tampinha de garrafa e coleira de espinhos.
- DOUTOR ROEDOR: magrelo, pelo claro, óculos de laboratório de latão, jaleco e mochila de frascos verdes.

Cada um sai como um nó raiz ('Bolota' / 'Roedor') com os pés em y=0 e o focinho pra +z do jogo.
python3 tools/blender/ratos.py public/models/ratos.glb [ratos.blend]
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *  # noqa


def materiais():
    mat('PeloBolota', '#7a6a5c', rough=0.95)
    mat('BarrigaBolota', '#cdbba7', rough=0.95)
    mat('PeloRoedor', '#c9c3bb', rough=0.95)
    mat('BarrigaRoedor', '#ece6dd', rough=0.95)
    mat('Rosa', '#e39aa3', rough=0.7)
    mat('OrelhaDentro', '#f1b3bb', rough=0.8)
    mat('Olho', '#120a0a', rough=0.2, emit='#ff2a1a', estr=0.6)
    mat('OlhoRoedor', '#101810', rough=0.2, emit='#7bff6a', estr=0.8)
    mat('Dente', '#f4efd8', rough=0.4)
    mat('Garra', '#2b2420', rough=0.5)
    mat('Tampinha', '#c1121f', metal=0.6, rough=0.35)
    mat('Couro', '#1b1b1b', rough=0.6)
    mat('Espinho', '#c9ced3', metal=0.9, rough=0.25)
    mat('Latao', '#b08d57', metal=0.85, rough=0.3)
    mat('Lente', '#7bff6a', metal=0.1, rough=0.05, emit='#3fff2a', estr=1.2)
    mat('Jaleco', '#f1f3f5', rough=0.8)
    mat('Mochila', '#3a3f48', rough=0.7)
    mat('Soro', '#7bff6a', rough=0.1, emit='#3fff2a', estr=2.0)
    mat('Bigode', '#e9e4dc', rough=0.6)
    mat('Cicatriz', '#5a3f3a', rough=0.9)


def garras(prefix, base, dirz=1, n=3, s=1.0):
    out = []
    bx, by, bz = base
    for i in range(n):
        dx = (i - (n - 1) / 2) * 0.07 * s
        out.append(cyl(f'{prefix}_garra{i}', 'Garra', (bx + dx, by, bz), (bx + dx * 1.2, by - 0.05 * s, bz + 0.14 * s * dirz), 0.025 * s, 0.002, seg=6))
    return out


def bolota():
    P = []
    k = 1.0
    body = sphere('b_corpo', 'PeloBolota', (0, 1.25, -0.1), 1.0, (1.05, 0.95, 1.35))
    P.append(subsurf(body))
    P.append(sphere('b_barriga', 'BarrigaBolota', (0, 1.02, 0.38), 0.78, (0.86, 0.82, 0.85)))
    P.append(subsurf(sphere('b_cabeca', 'PeloBolota', (0, 1.98, 1.12), 0.56, (0.98, 0.86, 1.22))))
    P.append(cyl('b_focinho', 'PeloBolota', (0, 1.88, 1.55), (0, 1.74, 2.18), 0.33, 0.12, seg=20))
    P.append(sphere('b_nariz', 'Rosa', (0, 1.76, 2.2), 0.1))
    for sx in (-1, 1):
        P.append(box(f'b_dente{sx}', 'Dente', (sx * 0.055, 1.6, 2.04), (0.085, 0.17, 0.04), bevel=0.01))
        P.append(sphere(f'b_orelha{sx}', 'PeloBolota', (sx * 0.44, 2.46, 0.95), 0.32, (1, 1, 0.22), rot=(0, sx * 0.3, 0)))
        P.append(sphere(f'b_orelhaIn{sx}', 'OrelhaDentro', (sx * 0.44, 2.45, 1.0), 0.24, (1, 1, 0.12), rot=(0, sx * 0.3, 0)))
        P.append(sphere(f'b_olho{sx}', 'Olho', (sx * 0.26, 2.1, 1.56), 0.095))
        # sobrancelha brava
        P.append(box(f'b_sobr{sx}', 'Couro', (sx * 0.26, 2.22, 1.56), (0.2, 0.04, 0.05), rot=(0, 0, sx * 0.35)))
        # bigodes
        for j in range(3):
            P.append(cyl(f'b_bigode{sx}{j}', 'Bigode', (sx * 0.18, 1.8 - j * 0.04, 1.95), (sx * 0.75, 1.88 - j * 0.12, 1.9 + j * 0.05), 0.008, 0.003, seg=4))
        # braços e mãos
        P.append(cyl(f'b_braco{sx}', 'PeloBolota', (sx * 0.78, 1.55, 0.55), (sx * 0.98, 0.95, 1.12), 0.19, 0.14))
        P.append(sphere(f'b_mao{sx}', 'Rosa', (sx * 0.99, 0.9, 1.18), 0.16, (1, 0.8, 1.1)))
        P += garras(f'b_mao{sx}', (sx * 0.99, 0.86, 1.3), 1, 3, 1.4)
        # pernas e pés
        P.append(subsurf(sphere(f'b_coxa{sx}', 'PeloBolota', (sx * 0.72, 0.72, -0.35), 0.48, (0.9, 1, 1.1))))
        P.append(sphere(f'b_pe{sx}', 'Rosa', (sx * 0.78, 0.12, 0.12), 0.26, (0.9, 0.45, 1.8)))
        P += garras(f'b_pe{sx}', (sx * 0.78, 0.1, 0.55), 1, 3, 1.6)
        # cicatriz no braço
    P.append(box('b_cicatriz', 'Cicatriz', (0.55, 1.95, 1.58), (0.03, 0.28, 0.02), rot=(0, 0, 0.5)))
    # rabo
    P.append(tube_path('b_rabo', 'Rosa', [(0, 0.9, -1.35), (0, 0.45, -2.0), (0.3, 0.25, -2.7), (0.9, 0.35, -3.2), (1.4, 0.7, -3.3)], 0.11, taper=[1, 0.9, 0.7, 0.5, 0.25]))
    # capacete de tampinha (com a borda serrilhada)
    P.append(cyl('b_tampa', 'Tampinha', (0, 2.36, 1.02), (0, 2.5, 1.02), 0.46, 0.44, seg=28))
    for i in range(21):
        a = i / 21 * math.tau
        P.append(box(f'b_serr{i}', 'Tampinha', (math.cos(a) * 0.47, 2.4, 1.02 + math.sin(a) * 0.47), (0.06, 0.1, 0.06), rot=(0, -a, 0)))
    P.append(torus('b_alca', 'Couro', (0, 2.1, 1.05), 0.5, 0.025, rot=(0, 0, math.pi / 2)))
    # coleira de espinhos
    P.append(torus('b_coleira', 'Couro', (0, 1.72, 0.72), 0.6, 0.075, rot=(math.pi / 2 - 0.35, 0, 0)))
    for i in range(10):
        a = i / 10 * math.tau
        x = math.cos(a) * 0.62
        y = 1.72 + math.sin(a) * 0.62 * math.cos(0.35)
        z = 0.72 + math.sin(a) * 0.62 * math.sin(0.35)
        P.append(cyl(f'b_esp{i}', 'Espinho', (x, y, z), (x * 1.35, 1.72 + (y - 1.72) * 1.35, z + (z - 0.72) * 0.35), 0.05, 0.0, seg=8))
    apply_all(P)
    root = empty('Bolota')
    for o in merge_by_material(P, 'Bolota'):
        parent(o, root)
    return root


def roedor():
    P = []
    P.append(subsurf(sphere('r_corpo', 'PeloRoedor', (0, 0.62, 0), 0.4, (0.78, 1.12, 0.85))))
    P.append(sphere('r_barriga', 'BarrigaRoedor', (0, 0.58, 0.16), 0.3, (0.75, 0.95, 0.7)))
    P.append(subsurf(sphere('r_cabeca', 'PeloRoedor', (0, 1.14, 0.16), 0.27, (0.92, 0.86, 1.18))))
    P.append(cyl('r_focinho', 'PeloRoedor', (0, 1.1, 0.36), (0, 1.04, 0.66), 0.15, 0.05, seg=16))
    P.append(sphere('r_nariz', 'Rosa', (0, 1.04, 0.68), 0.045))
    for sx in (-1, 1):
        P.append(box(f'r_dente{sx}', 'Dente', (sx * 0.024, 0.97, 0.62), (0.04, 0.08, 0.02)))
        P.append(sphere(f'r_orelha{sx}', 'PeloRoedor', (sx * 0.24, 1.42, 0.06), 0.21, (1, 1, 0.2), rot=(0, sx * 0.4, 0)))
        P.append(sphere(f'r_orelhaIn{sx}', 'OrelhaDentro', (sx * 0.24, 1.41, 0.1), 0.15, (1, 1, 0.1), rot=(0, sx * 0.4, 0)))
        # óculos de laboratório
        P.append(torus(f'r_aro{sx}', 'Latao', (sx * 0.1, 1.2, 0.43), 0.085, 0.022, rot=(math.pi / 2, 0, 0)))
        P.append(sphere(f'r_lente{sx}', 'Lente', (sx * 0.1, 1.2, 0.43), 0.075, (1, 1, 0.35)))
        P.append(sphere(f'r_olho{sx}', 'OlhoRoedor', (sx * 0.1, 1.2, 0.4), 0.04))
        for j in range(3):
            P.append(cyl(f'r_bigode{sx}{j}', 'Bigode', (sx * 0.08, 1.06 - j * 0.02, 0.58), (sx * 0.42, 1.1 - j * 0.06, 0.55 + j * 0.03), 0.005, 0.002, seg=4))
        # braços finos
        P.append(cyl(f'r_braco{sx}', 'Jaleco', (sx * 0.27, 0.9, 0.08), (sx * 0.33, 0.58, 0.32), 0.07, 0.06))
        P.append(sphere(f'r_mao{sx}', 'Rosa', (sx * 0.33, 0.55, 0.36), 0.06))
        P.append(sphere(f'r_coxa{sx}', 'PeloRoedor', (sx * 0.2, 0.3, -0.05), 0.17, (0.9, 1, 1.1)))
        P.append(sphere(f'r_pe{sx}', 'Rosa', (sx * 0.22, 0.05, 0.08), 0.11, (0.9, 0.4, 1.8)))
    P.append(torus('r_elastico', 'Couro', (0, 1.2, 0.2), 0.27, 0.015, rot=(math.pi / 2 - 0.15, 0, 0)))
    # frasco na mão direita
    P.append(sphere('r_frasco', 'Soro', (0.35, 0.52, 0.46), 0.08))
    P.append(cyl('r_gargalo', 'Lente', (0.35, 0.58, 0.46), (0.35, 0.68, 0.46), 0.025))
    # jaleco
    P.append(cyl('r_jaleco', 'Jaleco', (0, 0.28, 0), (0, 0.98, 0.02), 0.4, 0.3, seg=24, cap=False))
    P.append(box('r_bolso', 'Jaleco', (0.18, 0.55, 0.33), (0.12, 0.12, 0.02)))
    P.append(cyl('r_caneta', 'Tampinha', (0.16, 0.6, 0.34), (0.16, 0.7, 0.34), 0.012))
    # mochila de frascos
    P.append(box('r_mochila', 'Mochila', (0, 0.72, -0.38), (0.36, 0.42, 0.2), bevel=0.03))
    for i, x in enumerate((-0.11, 0, 0.11)):
        P.append(cyl(f'r_vidro{i}', 'Soro', (x, 0.94, -0.38), (x, 1.16, -0.38), 0.045))
        P.append(cyl(f'r_tampa{i}', 'Latao', (x, 1.16, -0.38), (x, 1.2, -0.38), 0.05))
    P.append(tube_path('r_mangueira', 'Lente', [(0.12, 0.95, -0.36), (0.32, 1.0, -0.2), (0.4, 0.8, 0.1), (0.35, 0.6, 0.4)], 0.018))
    # rabo
    P.append(tube_path('r_rabo', 'Rosa', [(0, 0.35, -0.35), (0, 0.12, -0.8), (-0.3, 0.08, -1.3), (-0.7, 0.2, -1.6)], 0.04, taper=[1, 0.8, 0.5, 0.25]))
    apply_all(P)
    root = empty('Roedor')
    for o in merge_by_material(P, 'Roedor'):
        parent(o, root)
    return root


def main():
    out = sys.argv[-2] if sys.argv[-1].endswith('.blend') else sys.argv[-1]
    reset()
    materiais()
    bolota()
    roedor()
    if sys.argv[-1].endswith('.blend'):
        save_blend(sys.argv[-1])
    export(out)


if __name__ == '__main__':
    main()
