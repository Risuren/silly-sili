"""Blender: put meshes on a stage and take a picture."""
import bpy, sys, numpy as np
def stage(w, h, at, to, wide, bg=(.62, .62, .72)):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'BLENDER_EEVEE'; s.render.resolution_x, s.render.resolution_y = w, h; s.eevee.taa_render_samples = 24
    s.view_settings.view_transform = 'Standard'
    try: s.eevee.use_raytracing = True
    except Exception: pass
    W = bpy.data.worlds.new('w'); s.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (*[c ** 2.2 for c in bg], 1); W.node_tree.nodes['Background'].inputs[1].default_value = .75
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = wide
    look(cam, at, to)
    for pos, e, col, size in (((-4, 5, 6), 420, (1, .90, .78), 2.5), ((5, 2, 4), 110, (.75, .82, 1), 4), ((2, 5, -6), 300, (1, .8, .65), 3)):
        L = bpy.data.lights.new('l', 'AREA'); L.energy = e; L.color = col; L.size = size; o = bpy.data.objects.new('l', L); s.collection.objects.link(o); look(o, (pos[0] + to[0], pos[1] + to[1], pos[2]), to)
def look(o, at, to):
    from mathutils import Vector, Matrix
    z = (Vector(at) - Vector(to)).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); o.matrix_world = Matrix(((x.x, y.x, z.x, at[0]), (x.y, y.y, z.y, at[1]), (x.z, y.z, z.z, at[2]), (0, 0, 0, 1)))
mats = {}
def mat(tag):
    name = tag if tag in ('eye', 'glint', 'hair', 'cloth', 'teeth') else 'skin'
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; a = m.node_tree.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'col'; g = m.node_tree.nodes.new('ShaderNodeGamma'); g.inputs[1].default_value = 2.2
    m.node_tree.links.new(a.outputs['Color'], g.inputs[0]); m.node_tree.links.new(g.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = dict(eye=.15, hair=.42, cloth=.95, teeth=.3).get(name, .55); b.inputs['Specular IOR Level'].default_value = dict(eye=.6, hair=.5, cloth=.1).get(name, .3)
    if name == 'skin': b.inputs['Subsurface Weight'].default_value = .25; b.inputs['Subsurface Radius'].default_value = (.12, .04, .02); b.inputs['Subsurface Scale'].default_value = .4
    if name == 'glint': m.node_tree.links.new(a.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
    return m
def show(M, morph={}, shift=(0, 0, 0), turn=None, scale=1):
    v = M.v.copy()
    for k, w in morph.items():
        if k in M.morph: v = v + M.morph[k] * w
    if turn is not None: v = v @ turn.T
    v = v * scale + np.array(shift, float); me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], [list(f) for f in M.f]); me.update()
    a = me.attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([np.clip(M.c, 0, 1), np.ones((len(M.v), 1))], 1).astype('f').ravel()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(mat(M.tag))
    o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); return o
def shoot(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
