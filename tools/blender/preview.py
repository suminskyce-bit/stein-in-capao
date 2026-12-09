"""Renderiza uma prévia rápida de um .glb (Workbench) — uso: python3 tools/blender/preview.py arquivo.glb saida.png [dist] [alvo_y] [yaw_graus]"""
import bpy, sys, math
from mathutils import Vector
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
glb, out = args[0], args[1]
dist = float(args[2]) if len(args) > 2 else 8
ty = float(args[3]) if len(args) > 3 else 1
yaw = math.radians(float(args[4])) if len(args) > 4 else math.radians(35)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'
sc.display.shading.color_type = 'MATERIAL'
sc.display.shading.show_shadows = True
sc.display.shading.show_cavity = True
sc.render.resolution_x = 900
sc.render.resolution_y = 600
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam)
sc.camera = cam
# glTF y-up vira z-up no Blender: o "pra frente" do jogo (+z) é -y aqui
cam.location = Vector((math.sin(yaw) * dist, -math.cos(yaw) * dist, ty + dist * 0.35))
d = Vector((0, 0, ty)) - cam.location
cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
sc.world = bpy.data.worlds.new('w')
sc.world.color = (0.75, 0.8, 0.85)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('ok', out)
