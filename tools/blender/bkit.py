"""Kit comum dos scripts do Blender do Stein in Capão.

Coordenadas: o jogo usa (x, y, z) com y pra cima e z = "pra frente". O Blender usa z pra cima.
G(x, y, z) converte do jogo pro Blender: (x, -z, y). O exportador glTF faz o caminho de volta.
Funciona tanto no Blender de verdade (aba Scripting / MCP) quanto no módulo bpy do Python.
"""
import bpy, bmesh, math
from mathutils import Vector, Matrix, Euler

MATS = {}


def G(x, y, z):
    return Vector((x, -z, y))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()


def srgb(h):
    h = h.lstrip('#')
    return tuple((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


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
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    MATS[name] = m
    return m


def _link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _finish(ob, m, smooth=True, name=None):
    if name:
        ob.name = name
    if m:
        ob.data.materials.clear()
        ob.data.materials.append(MATS[m] if isinstance(m, str) else m)
    if smooth and hasattr(ob.data, 'polygons'):
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


def sphere(name, m, c, r, scale=(1, 1, 1), seg=24, rings=16, rot=(0, 0, 0)):
    """Elipsoide no ponto c (coord. do jogo). scale em (x, y, z) do jogo."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    bm.to_mesh(me)
    bm.free()
    ob = _link(bpy.data.objects.new(name, me))
    ob.location = G(*c)
    ob.scale = (scale[0], scale[2], scale[1])
    ob.rotation_euler = Euler((rot[0], -rot[2], rot[1]), 'XYZ')
    return _finish(ob, m)


def cyl(name, m, a, b, r1, r2=None, seg=16, cap=True, smooth=True):
    """Cilindro/cone entre dois pontos do jogo."""
    r2 = r1 if r2 is None else r2
    A, B = G(*a), G(*b)
    d = B - A
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=d.length)
    bm.to_mesh(me)
    bm.free()
    ob = _link(bpy.data.objects.new(name, me))
    ob.location = (A + B) / 2
    ob.rotation_euler = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_euler()
    return _finish(ob, m, smooth)


def box(name, m, c, size, rot=(0, 0, 0), bevel=0.0):
    """Caixa centrada em c (jogo), size = (x, y, z) do jogo."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bm.to_mesh(me)
    bm.free()
    ob = _link(bpy.data.objects.new(name, me))
    ob.location = G(*c)
    ob.scale = (size[0], size[2], size[1])
    ob.rotation_euler = Euler((rot[0], -rot[2], rot[1]), 'XYZ')
    _finish(ob, m, smooth=False)
    if bevel > 0:
        mod = ob.modifiers.new('bv', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'NONE'
    return ob


def torus(name, m, c, R, r, rot=(0, 0, 0), seg=32, mseg=10, arc=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=mseg, location=G(*c))
    ob = bpy.context.active_object
    ob.rotation_euler = Euler((rot[0], -rot[2], rot[1]), 'XYZ')
    return _finish(ob, m, True, name)


def tube_path(name, m, pts, r, seg=10, taper=None):
    """Tubo suave passando pelos pontos (rabo, canos, cabos)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    sp = cu.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        v = G(*p)
        sp.points[i].co = (v.x, v.y, v.z, 1)
        if taper:
            sp.points[i].radius = taper[i]
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(pts))
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    cu.resolution_u = seg
    cu.use_fill_caps = True
    ob = _link(bpy.data.objects.new(name, cu))
    ob.data.materials.append(MATS[m])
    return to_mesh(ob)


def to_mesh(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def subsurf(ob, lv=1):
    mod = ob.modifiers.new('ss', 'SUBSURF')
    mod.levels = lv
    mod.render_levels = lv
    return ob


def apply_all(objs=None):
    objs = objs or [o for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVE')]
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for x in bpy.context.selected_objects:
            x.select_set(False)
        o.select_set(True)
        for mod in list(o.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except Exception:
                pass


def join(objs, name):
    objs = [o for o in objs if o and o.type == 'MESH']
    if not objs:
        return None
    for x in bpy.context.selected_objects:
        x.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name
    return ob


def merge_by_material(objs, prefix):
    """Junta as peças por material (menos draw calls no jogo)."""
    groups = {}
    for o in objs:
        if o.type != 'MESH' or not o.data.materials:
            continue
        groups.setdefault(o.data.materials[0].name, []).append(o)
    out = []
    for mname, lst in groups.items():
        out.append(join(lst, f'{prefix}_{mname}'))
    return out


def parent(child, par, keep=True):
    mw = child.matrix_world.copy()
    child.parent = par
    if keep:
        child.matrix_world = mw
    return child


def empty(name, c=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = G(*c)
    return _link(e)


def text(name, m, s, c, size=0.3, rot=(0, 0, 0), extrude=0.01):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = s
    cu.size = size
    cu.extrude = extrude
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    ob = _link(bpy.data.objects.new(name, cu))
    ob.location = G(*c)
    ob.rotation_euler = Euler((math.pi / 2 + rot[0], -rot[2], rot[1]), 'XYZ')
    ob.data.materials.append(MATS[m])
    return to_mesh(ob)


def export(path, anim=False):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_animations=anim, export_yup=True, export_extras=False)
    print('exportado', path)


def save_blend(path):
    bpy.ops.wm.save_as_mainfile(filepath=path)
