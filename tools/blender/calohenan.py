"""Interior da CALOHENAN, a loja roxa de roupas (Prompt Master §17), em coordenadas LOCAIS da sala
(14 x 10 m, centro em 0,0; porta no lado +x). Balcão com caixa registradora e letreiro neon,
araras com camisetas, mesa de acessórios (bonés, óculos, correntes e o cantinho PET do Whisky),
dois provadores com cortina roxa, paredes de exposição com roupas dobradas, manequins e trilhos de luz.

python3 tools/blender/calohenan.py public/models/calohenan.glb [calohenan.blend]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *  # noqa

random.seed(3)
CORES = ['Roxo', 'RoxoClaro', 'Preto', 'Branco', 'Lilas', 'Vinho']


def main():
    out = sys.argv[-2] if sys.argv[-1].endswith('.blend') else sys.argv[-1]
    reset()
    mat('Roxo', '#7b2cbf', rough=0.7)
    mat('RoxoClaro', '#c77dff', rough=0.7)
    mat('Lilas', '#e0aaff', rough=0.7)
    mat('Vinho', '#5a189a', rough=0.7)
    mat('Preto', '#1b1b1f', rough=0.7)
    mat('Branco', '#f1f3f5', rough=0.6)
    mat('Cromo', '#d6d8dc', metal=0.95, rough=0.15)
    mat('Tampo', '#f8f9fa', rough=0.25)
    mat('Neon', '#e0aaff', emit='#c77dff', estr=6.0)
    mat('Luz', '#fff6ff', emit='#f3e6ff', estr=4.0)
    mat('Tela', '#101820', emit='#3a86ff', estr=0.6)
    mat('Espelho', '#d9e2ec', metal=1.0, rough=0.02)
    mat('Tapete', '#3c096c', rough=0.95)
    mat('Pele', '#e9ecef', rough=0.4)
    mat('Vaso', '#240046', rough=0.5)
    mat('Folha', '#2d6a4f', rough=0.8)
    mat('Dourado', '#d4af37', metal=0.95, rough=0.2)
    P = []
    # tapete corredor
    P.append(box('tapete', 'Tapete', (0.5, 0.005, 0), (11, 0.01, 2.0)))
    # balcão do caixa + registradora + letreiro neon
    P.append(box('balcao', 'Roxo', (-6.1, 0.55, 0), (1.5, 1.1, 3.1), bevel=0.04))
    P.append(box('balcaoTampo', 'Tampo', (-6.1, 1.12, 0), (1.6, 0.05, 3.2)))
    P.append(box('caixa', 'Preto', (-6.0, 1.3, 0.7), (0.4, 0.3, 0.4), bevel=0.02))
    P.append(box('tela', 'Tela', (-5.85, 1.55, 0.7), (0.05, 0.22, 0.32), rot=(0, 0, -0.3)))
    P.append(text('neon', 'Neon', 'CALOHENAN', (-6.93, 2.55, 0), size=0.62, rot=(0, math.pi / 2, 0), extrude=0.03))
    P.append(box('neonFundo', 'Preto', (-6.97, 2.55, 0), (0.04, 0.95, 4.8)))
    # araras com camisetas
    for zr in (-2.7, 2.7):
        P.append(cyl(f'trilho{zr}', 'Cromo', (-3.4, 1.55, zr), (2.6, 1.55, zr), 0.025))
        for x in (-3.4, 2.6):
            P.append(cyl(f'perna{zr}{x}', 'Cromo', (x, 0, zr), (x, 1.55, zr), 0.025))
        for i in range(16):
            x = -3.15 + i * 0.36
            c = random.choice(CORES)
            P.append(box(f'camisa{zr}{i}', c, (x, 1.05, zr), (0.05, 0.8, 0.52), bevel=0.02))
            P.append(box(f'manga{zr}{i}', c, (x, 1.32, zr), (0.05, 0.22, 0.78)))
            P.append(torus(f'cabide{zr}{i}', 'Cromo', (x, 1.55, zr), 0.05, 0.008, rot=(0, math.pi / 2, 0), seg=10, mseg=4))
    # mesa de acessórios (centro): bonés, óculos, correntes e o cantinho PET
    P.append(box('mesa', 'Branco', (-0.2, 0.45, 0), (2.0, 0.9, 1.2), bevel=0.03))
    for i, c in enumerate(['Roxo', 'Preto', 'RoxoClaro', 'Vinho']):
        P.append(sphere(f'bone{i}', c, (-0.95 + i * 0.32, 0.92, -0.3), 0.13, (1, 0.6, 1.05)))
    for i in range(3):
        for sx in (-1, 1):
            P.append(sphere(f'lente{i}{sx}', 'Preto', (-0.1 + i * 0.3 + sx * 0.05, 0.93, 0.25), 0.04, (1, 0.8, 0.3)))
    for i in range(3):
        P.append(torus(f'corrente{i}', 'Dourado' if i == 1 else 'Cromo', (0.55, 0.91, -0.35 + i * 0.25), 0.09, 0.012, rot=(0, 0, 0), seg=16, mseg=6))
    P.append(text('pet', 'RoxoClaro', 'PET', (0.6, 1.25, 0.35), size=0.14, rot=(0, -math.pi / 2, 0)))
    P.append(torus('coleiraPet', 'Roxo', (0.55, 0.93, 0.35), 0.07, 0.015, seg=16, mseg=6))
    # provadores com cortina roxa e espelho
    for zs in (-1, 1):
        zc = zs * 3.95
        P.append(box(f'prov{zs}a', 'Branco', (5.75, 1.3, zc - zs * 0.95), (2.3, 2.6, 0.08)))
        P.append(box(f'prov{zs}b', 'Branco', (6.9, 1.3, zc), (0.08, 2.6, 1.9)))
        P.append(box(f'espProv{zs}', 'Espelho', (6.85, 1.3, zc), (0.02, 1.8, 1.0)))
        P.append(cyl(f'varao{zs}', 'Cromo', (4.6, 2.55, zc - zs * 0.95), (4.6, 2.55, zc + zs * 0.95), 0.02))
        for k in range(8):
            P.append(box(f'cortina{zs}{k}', 'Roxo', (4.6 + (0.04 if k % 2 else -0.04), 1.4, zc - zs * 0.85 + zs * k * 0.2), (0.05, 2.25, 0.22)))
    # paredes de exposição (nichos com roupa dobrada)
    for zw in (-4.72, 4.72):
        P.append(box(f'nicho{zw}', 'Branco', (-1.2, 1.5, zw), (11.0, 3.0, 0.4)))
        for col in range(9):
            for row in range(3):
                x = -6.0 + col * 1.15
                y = 0.55 + row * 0.85
                n = random.randint(2, 4)
                for k in range(n):
                    P.append(box(f'dobra{zw}{col}{row}{k}', random.choice(CORES), (x, y + k * 0.07, zw - math.copysign(0.36, zw)), (0.55, 0.06, 0.32)))
        P.append(box(f'espelhoParede{zw}', 'Espelho', (3.6, 1.4, zw * 0.985), (1.2, 2.2, 0.02)))
    # manequins na entrada
    for zm in (-1.6, 1.6):
        P.append(cyl(f'manBase{zm}', 'Cromo', (5.6, 0, zm), (5.6, 0.05, zm), 0.28))
        P.append(cyl(f'manHaste{zm}', 'Cromo', (5.6, 0.05, zm), (5.6, 0.9, zm), 0.025))
        P.append(sphere(f'manTronco{zm}', 'Roxo' if zm < 0 else 'Preto', (5.6, 1.25, zm), 0.26, (0.85, 1.35, 0.6)))
        P.append(sphere(f'manCabeca{zm}', 'Pele', (5.6, 1.78, zm), 0.13, (0.9, 1.15, 0.95)))
        P.append(sphere(f'manBone{zm}', 'RoxoClaro', (5.6, 1.88, zm), 0.14, (1, 0.55, 1.05)))
    # trilhos de luz no teto
    for z in (-2.7, 0, 2.7):
        P.append(box(f'trilhoLuz{z}', 'Preto', (0, 3.5, z), (12, 0.05, 0.08)))
        for x in (-4.5, -1.5, 1.5, 4.5):
            P.append(cyl(f'spot{z}{x}', 'Preto', (x, 3.48, z), (x, 3.3, z + 0.08), 0.07, 0.09, seg=10))
            P.append(sphere(f'lamp{z}{x}', 'Luz', (x, 3.28, z + 0.09), 0.05))
    # plantas
    for (x, z) in ((6.4, -0.7), (-6.4, 4.0), (-6.4, -4.0)):
        P.append(cyl(f'vaso{x}{z}', 'Vaso', (x, 0, z), (x, 0.5, z), 0.22, 0.28, seg=14))
        for k in range(6):
            a = k / 6 * math.tau
            P.append(sphere(f'folha{x}{z}{k}', 'Folha', (x + math.cos(a) * 0.15, 0.85, z + math.sin(a) * 0.15), 0.2, (0.5, 1.2, 0.5), rot=(math.cos(a) * 0.5, 0, math.sin(a) * 0.5)))
    apply_all(P)
    root = empty('Calohenan')
    for o in merge_by_material(P, 'Calo'):
        parent(o, root)
    if sys.argv[-1].endswith('.blend'):
        save_blend(sys.argv[-1])
    export(out)


if __name__ == '__main__':
    main()
