"""A festa na LAJE DO CAPÃO maior (Prompt Master §5): dois nós no mesmo .glb, em coordenadas
LOCAIS das salas do jogo.
- 'Pista' (sala 20 x 14): cabine de DJ com toca-discos e telão de LED, paredes de caixas de som,
  bar com banquetas e garrafas, sofás de lounge, letreiro neon LAJE DO CAPÃO e a escada pra laje.
- 'Laje' (terraço 18 x 12, céu aberto): guarda-corpo de vidro, sofás de palete com almofadas,
  bar de praia com guarda-sol, vasos com palmeiras, uma mesa de som pequena e a escada.

python3 tools/blender/festa.py public/models/festa.glb [festa.blend]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *  # noqa

random.seed(11)


def materiais():
    mat('Preto', '#121214', rough=0.6)
    mat('Metal', '#3a3d44', metal=0.8, rough=0.3)
    mat('Cromo', '#d6d8dc', metal=0.95, rough=0.15)
    mat('Neon', '#ff3df2', emit='#ff3df2', estr=6.0)
    mat('NeonAzul', '#3df2ff', emit='#3df2ff', estr=5.0)
    mat('Led', '#7b2cbf', emit='#c77dff', estr=3.0)
    mat('Madeira', '#6b4a2f', rough=0.8)
    mat('Palete', '#c8a165', rough=0.9)
    mat('Almofada1', '#ff5d8f', rough=0.9)
    mat('Almofada2', '#ffd23f', rough=0.9)
    mat('Almofada3', '#2ec4b6', rough=0.9)
    mat('Sofa', '#2a1748', rough=0.8)
    mat('Vidro', '#bde0fe', metal=0.1, rough=0.05, alpha=0.35)
    mat('Garrafa1', '#2fbf71', rough=0.1, emit='#0f5a33', estr=0.6)
    mat('Garrafa2', '#e63946', rough=0.1, emit='#5a0f14', estr=0.6)
    mat('Garrafa3', '#ffd23f', rough=0.1, emit='#5a4a0f', estr=0.6)
    mat('Lona', '#f1faee', rough=0.8)
    mat('Listra', '#ff7b00', rough=0.8)
    mat('Vaso', '#3d2b1f', rough=0.7)
    mat('Folha', '#2d6a4f', rough=0.8)
    mat('Tela', '#0b0b14', emit='#3a86ff', estr=1.2)


def caixa_som(P, x, y, z, s=1.0, rot=0):
    P.append(box(f'cx{x}{y}{z}', 'Preto', (x, y + 0.45 * s, z), (0.7 * s, 0.9 * s, 0.6 * s), rot=(0, rot, 0), bevel=0.02))
    for k, yy in enumerate((0.25, 0.65)):
        r = (0.2 if k == 0 else 0.11) * s
        ox = -math.sin(rot) * 0
        P.append(cyl(f'cone{x}{y}{z}{k}', 'Metal', (x + math.sin(rot) * 0.31 * s, y + yy * s, z + math.cos(rot) * 0.31 * s), (x + math.sin(rot) * 0.33 * s, y + yy * s, z + math.cos(rot) * 0.33 * s), r, seg=16))


def escada(P, x0, z, n=8, dirx=1):
    for k in range(n):
        P.append(box(f'degrau{x0}{z}{k}', 'Metal', (x0 + dirx * k * 0.32, 0.1 + k * 0.32, z), (0.34, 0.06, 1.2)))
    P.append(cyl(f'corrimao{x0}{z}', 'Cromo', (x0, 1.0, z + 0.62), (x0 + dirx * (n - 1) * 0.32, 1.0 + (n - 1) * 0.32, z + 0.62), 0.025))


def pista():
    P = []
    # cabine do DJ (onde o jogo já tem o balcão do DJ: x=5, z=-6)
    P.append(box('djBase', 'Preto', (5, 0.6, -6.2), (3.2, 1.2, 1.3), bevel=0.03))
    P.append(box('djFrente', 'Led', (5, 0.6, -5.53), (3.0, 0.9, 0.03)))
    for sx in (-0.7, 0.7):
        P.append(cyl(f'disco{sx}', 'Metal', (5 + sx, 1.21, -6.2), (5 + sx, 1.24, -6.2), 0.3, seg=24))
        P.append(cyl(f'vinil{sx}', 'Preto', (5 + sx, 1.24, -6.2), (5 + sx, 1.26, -6.2), 0.27, seg=24))
    P.append(box('mixer', 'Metal', (5, 1.25, -6.2), (0.5, 0.06, 0.4)))
    P.append(box('telao', 'Tela', (5, 2.6, -6.9), (4.2, 2.2, 0.08)))
    P.append(text('telaoTxt', 'NeonAzul', 'LAJE DO CAPÃO', (5, 2.7, -6.84), size=0.42, rot=(0, 0, 0)))
    # paredes de caixas de som dos dois lados do DJ
    for x in (2.3, 7.7):
        for row in range(3):
            caixa_som(P, x, row * 0.9, -6.4, 1.0, 0)
    # bar (o jogo tem o balcão em x=-8.5): banquetas, prateleira de garrafas, neon
    for k in range(6):
        z = -2.6 + k * 1.05
        P.append(cyl(f'banqueta{k}', 'Cromo', (-7.6, 0, z), (-7.6, 0.75, z), 0.03))
        P.append(cyl(f'assento{k}', 'Almofada1' if k % 2 else 'Almofada3', (-7.6, 0.75, z), (-7.6, 0.82, z), 0.2, seg=16))
    P.append(box('prateleira', 'Madeira', (-9.8, 1.7, 0), (0.3, 0.05, 6)))
    P.append(box('prateleira2', 'Madeira', (-9.8, 2.2, 0), (0.3, 0.05, 6)))
    for k in range(16):
        z = -2.8 + k * 0.37
        y = 1.73 if k % 2 else 2.23
        P.append(cyl(f'garrafa{k}', random.choice(['Garrafa1', 'Garrafa2', 'Garrafa3']), (-9.8, y, z), (-9.8, y + 0.3, z), 0.045, 0.03, seg=10))
    P.append(text('neonBar', 'Neon', 'BAR', (-9.95, 3.0, 0), size=0.5, rot=(0, math.pi / 2, 0), extrude=0.03))
    # sofás de lounge no canto
    for (x, z, r) in ((-4, 6.2, math.pi), (-1, 6.2, math.pi)):
        P.append(box(f'sofa{x}', 'Sofa', (x, 0.3, z), (2.4, 0.5, 0.9), rot=(0, r, 0), bevel=0.06))
        P.append(box(f'encosto{x}', 'Sofa', (x, 0.75, z + 0.4), (2.4, 0.6, 0.2), bevel=0.05))
    # letreiro neon e faixas de luz nas paredes
    P.append(text('neonLaje', 'Neon', 'LAJE DO CAPÃO', (0, 3.2, 6.95), size=0.6, rot=(0, math.pi, 0), extrude=0.03))
    for z in (-6.95, 6.95):
        P.append(box(f'faixaLed{z}', 'NeonAzul', (0, 3.9, z), (19, 0.06, 0.04)))
    # escada pra laje (canto nordeste)
    escada(P, 7.4, 5.6, 8, 1)
    apply_all(P)
    root = empty('Pista')
    for o in merge_by_material(P, 'Pista'):
        parent(o, root)


def laje():
    P = []
    # guarda-corpo de vidro com corrimão (só na borda do mar = lado -x... todas as bordas)
    for (x0, z0, x1, z1) in ((-9, -6, 9, -6), (-9, 6, 9, 6), (-9, -6, -9, 6)):
        L = math.hypot(x1 - x0, z1 - z0)
        P.append(box(f'vidro{x0}{z0}', 'Vidro', ((x0 + x1) / 2, 1.1 + 0.55, (z0 + z1) / 2), (abs(x1 - x0) + 0.05 if z0 == z1 else 0.05, 1.1, abs(z1 - z0) + 0.05 if x0 == x1 else 0.05)))
        P.append(cyl(f'corr{x0}{z0}', 'Cromo', (x0, 2.22, z0), (x1, 2.22, z1), 0.035))
    # sofás de palete com almofadas
    for k, (x, z, r) in enumerate(((-6, 4.6, math.pi), (-2.5, 4.6, math.pi), (1, 4.6, math.pi), (-6.5, -1, math.pi / 2))):
        P.append(box(f'palete{k}', 'Palete', (x, 0.18, z), (2.2, 0.36, 1.0), rot=(0, r, 0)))
        P.append(box(f'colchao{k}', 'Sofa', (x, 0.42, z), (2.1, 0.14, 0.95), rot=(0, r, 0), bevel=0.04))
        for j in range(3):
            P.append(sphere(f'almofada{k}{j}', ['Almofada1', 'Almofada2', 'Almofada3'][j], (x + (j - 1) * 0.6 * math.cos(r) * 0 + ((j - 1) * 0.6 if r == math.pi else 0), 0.65, z + (0.35 if r == math.pi else 0) + ((j - 1) * 0.6 if r != math.pi else 0)), 0.22, (1, 0.8, 0.5)))
    # bar de praia com guarda-sol (o jogo vende bebidas em x=-7.4, z=-3.6)
    P.append(box('barLaje', 'Madeira', (-8, 0.55, -3.6), (1.0, 1.1, 3.0), bevel=0.03))
    P.append(cyl('mastro', 'Cromo', (-6.6, 0, -1.6), (-6.6, 2.6, -1.6), 0.04))
    P.append(cyl('guardaSol', 'Lona', (-6.6, 2.4, -1.6), (-6.6, 2.9, -1.6), 1.6, 0.05, seg=12, cap=False))
    for k in range(6):
        a = k / 6 * math.tau
        P.append(cyl(f'listra{k}', 'Listra', (-6.6, 2.4, -1.6), (-6.6 + math.cos(a) * 1.55, 2.42, -1.6 + math.sin(a) * 1.55), 0.06, seg=4))
    # palmeiras em vasos
    for (x, z) in ((8, 4.8), (8, -4.8), (-8.4, 5.2)):
        P.append(cyl(f'vaso{x}{z}', 'Vaso', (x, 0, z), (x, 0.6, z), 0.35, 0.45, seg=14))
        P.append(cyl(f'tronco{x}{z}', 'Madeira', (x, 0.6, z), (x + 0.15, 2.2, z), 0.08, 0.06, seg=8))
        for j in range(7):
            a = j / 7 * math.tau
            P.append(sphere(f'palma{x}{z}{j}', 'Folha', (x + 0.15 + math.cos(a) * 0.6, 2.25, z + math.sin(a) * 0.6), 0.5, (1.4, 0.12, 0.35), rot=(0, -a, -0.35)))
    # mesinha de som
    caixa_som(P, 4.5, 0, -4.8, 0.8, 0)
    caixa_som(P, 6.0, 0, -4.8, 0.8, 0)
    P.append(box('mesaSom', 'Preto', (5.25, 0.5, -4.2), (1.0, 1.0, 0.6)))
    # escada de volta (canto sudeste)
    escada(P, 7.6, -4.6, 3, -1)
    apply_all(P)
    root = empty('Laje')
    for o in merge_by_material(P, 'Laje'):
        parent(o, root)


def main():
    out = sys.argv[-2] if sys.argv[-1].endswith('.blend') else sys.argv[-1]
    reset()
    materiais()
    pista()
    laje()
    if sys.argv[-1].endswith('.blend'):
        save_blend(sys.argv[-1])
    export(out)


if __name__ == '__main__':
    main()
