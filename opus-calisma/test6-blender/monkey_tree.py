# Tek agac + dala asili maymun -- tamamen proseduerel sahne (Blender 5.3)
# Kullanim: blender -b -P monkey_tree.py -- --mode preview|final --cam main|hand|monkey --out x.png [--save 1]
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix, Quaternion, Euler, noise
from mathutils.bvhtree import BVHTree

OUT = r"C:\Users\kullanici\Documents\Kanal-Video\deneme\opus-calisma\test6-blender"
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default):
    return argv[argv.index(name) + 1] if name in argv else default
CAM = arg('--cam', 'main')
IMG = arg('--out', os.path.join(OUT, 'preview.png'))
SAVE = arg('--save', '0') == '1'
RES = float(arg('--res', '0.5'))
SAMPLES = int(arg('--samples', '64'))
FUR = arg('--fur', '1') == '1'

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = random.Random(11)
R = math.radians

def link(ob):
    scene.collection.objects.link(ob)
    return ob

# ---------------------------------------------------------------- helpers
def resample(ctrl, rads, step):
    ctrl = [Vector(c) for c in ctrl]
    pts, rs = [ctrl[0]], [rads[0]]
    n = len(ctrl)
    for i in range(n - 1):
        p0, p1, p2, p3 = ctrl[max(i - 1, 0)], ctrl[i], ctrl[i + 1], ctrl[min(i + 2, n - 1)]
        k = max(1, math.ceil((p2 - p1).length / step))
        for j in range(1, k + 1):
            t = j / k; t2 = t * t; t3 = t2 * t
            p = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
            pts.append(p); rs.append(rads[i] + (rads[i + 1] - rads[i]) * t)
    return pts, rs

class Skel:
    """Kenar iskeleti + yaricap -> Skin modifier ile organik govde."""
    def __init__(self):
        self.co, self.r, self.edges, self.roots = [], [], [], []
    def add(self, p, r, parent=None):
        self.co.append(Vector(p)); self.r.append(r)
        i = len(self.co) - 1
        if parent is not None:
            self.edges.append((parent, i))
        return i
    def chain(self, ctrl, rads, step, parent=None):
        pts, rs = resample(ctrl, rads, step)
        ids = []
        if parent is None:
            idx = self.add(pts[0], rs[0])
        else:
            idx = parent
        ids.append(idx)
        for p, r in zip(pts[1:], rs[1:]):
            idx = self.add(p, r, idx); ids.append(idx)
        return ids
    def nearest(self, p, ids):
        return min(ids, key=lambda i: (self.co[i] - Vector(p)).length)
    def build(self, name, root, sub=2, smooth=0.6):
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        sk = bm.verts.layers.skin.verify()
        vs = [bm.verts.new(c) for c in self.co]
        for a, b in self.edges:
            bm.edges.new((vs[a], vs[b]))
        for v, r in zip(vs, self.r):
            v[sk].radius = (r, r)
        for i in [root] + self.roots:
            vs[i][sk].use_root = True
        bm.to_mesh(me); bm.free()
        ob = link(bpy.data.objects.new(name, me))
        m = ob.modifiers.new('Skin', 'SKIN')
        m.branch_smoothing = smooth
        m.use_smooth_shade = True
        s = ob.modifiers.new('Subsurf', 'SUBSURF')
        s.levels = sub; s.render_levels = sub
        return ob

def node(nt, kind, loc=(0, 0), **props):
    n = nt.nodes.new(kind)
    n.location = loc
    for k, v in props.items():
        setattr(n, k, v)
    return n

def sock(sockets, name, typ=None):
    for s in sockets:
        if s.name == name and (typ is None or s.type == typ) and getattr(s, 'enabled', True):
            return s
    raise KeyError(name)

# ---------------------------------------------------------------- materials
def new_mat(name):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    return m, m.node_tree

def mat_bark():
    m, nt = new_mat('Bark')
    N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']; out = N['Material Output']
    tc = node(nt, 'ShaderNodeTexCoord', (-1400, 0))
    mp = node(nt, 'ShaderNodeMapping', (-1200, 0))
    mp.inputs['Scale'].default_value = (1.0, 1.0, 1.0)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    vor = node(nt, 'ShaderNodeTexVoronoi', (-950, 200), feature='DISTANCE_TO_EDGE')
    vor.inputs['Scale'].default_value = 13.0
    vor.inputs['Randomness'].default_value = 0.9
    nz = node(nt, 'ShaderNodeTexNoise', (-950, -100))
    nz.inputs['Scale'].default_value = 18.0; nz.inputs['Detail'].default_value = 10.0
    nz.inputs['Roughness'].default_value = 0.65
    nz2 = node(nt, 'ShaderNodeTexNoise', (-950, -400))
    nz2.inputs['Scale'].default_value = 4.0; nz2.inputs['Detail'].default_value = 4.0
    L.new(mp.outputs['Vector'], vor.inputs['Vector'])
    L.new(mp.outputs['Vector'], nz.inputs['Vector'])
    L.new(mp.outputs['Vector'], nz2.inputs['Vector'])
    # warp the voronoi with noise for stringy bark plates
    add = node(nt, 'ShaderNodeVectorMath', (-1100, 200), operation='ADD')
    L.new(mp.outputs['Vector'], add.inputs[0]); L.new(nz2.outputs['Color'], add.inputs[1])
    L.new(add.outputs['Vector'], vor.inputs['Vector'])
    cr = node(nt, 'ShaderNodeValToRGB', (-700, 200))
    cr.color_ramp.elements[0].position = 0.02; cr.color_ramp.elements[0].color = (0.05, 0.037, 0.028, 1)
    cr.color_ramp.elements[1].position = 0.09; cr.color_ramp.elements[1].color = (0.13, 0.095, 0.07, 1)
    L.new(vor.outputs['Distance'], cr.inputs['Fac'])
    mix = node(nt, 'ShaderNodeMix', (-450, 200), data_type='RGBA', blend_type='MULTIPLY')
    mix.inputs['Factor'].default_value = 0.55
    L.new(cr.outputs['Color'], mix.inputs['A']); L.new(nz.outputs['Color'], mix.inputs['B'])
    # moss on upward-facing surfaces
    geo = node(nt, 'ShaderNodeNewGeometry', (-950, -700))
    sep = node(nt, 'ShaderNodeSeparateXYZ', (-750, -700))
    L.new(geo.outputs['Normal'], sep.inputs['Vector'])
    mr = node(nt, 'ShaderNodeMapRange', (-550, -700))
    mr.inputs['From Min'].default_value = 0.55; mr.inputs['From Max'].default_value = 0.95
    L.new(sep.outputs['Z'], mr.inputs['Value'])
    mm = node(nt, 'ShaderNodeMath', (-350, -700), operation='MULTIPLY')
    L.new(mr.outputs['Result'], mm.inputs[0]); L.new(nz2.outputs['Fac'], mm.inputs[1])
    mm2 = node(nt, 'ShaderNodeMath', (-200, -700), operation='MULTIPLY'); mm2.inputs[1].default_value = 1.1
    L.new(mm.outputs[0], mm2.inputs[0])
    moss = node(nt, 'ShaderNodeMix', (-200, 200), data_type='RGBA')
    moss.inputs['B'].default_value = (0.10, 0.11, 0.035, 1)
    L.new(mm2.outputs[0], moss.inputs['Factor'])
    L.new(mix.outputs['Result'], moss.inputs['A'])
    # pale lichen blotches
    lz = node(nt, 'ShaderNodeTexNoise', (-450, 500)); lz.inputs['Scale'].default_value = 3.5; lz.inputs['Detail'].default_value = 8
    L.new(mp.outputs['Vector'], lz.inputs['Vector'])
    lr = node(nt, 'ShaderNodeMapRange', (-250, 500))
    lr.inputs['From Min'].default_value = 0.6; lr.inputs['From Max'].default_value = 0.72
    lr.inputs['To Max'].default_value = 0.55
    L.new(lz.outputs['Fac'], lr.inputs['Value'])
    lich = node(nt, 'ShaderNodeMix', (0, 300), data_type='RGBA')
    lich.inputs['B'].default_value = (0.24, 0.23, 0.17, 1)
    L.new(lr.outputs['Result'], lich.inputs['Factor']); L.new(moss.outputs['Result'], lich.inputs['A'])
    L.new(lich.outputs['Result'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.85
    bump = node(nt, 'ShaderNodeBump', (-200, -300))
    bump.inputs['Strength'].default_value = 0.85; bump.inputs['Distance'].default_value = 0.012
    bm2 = node(nt, 'ShaderNodeMath', (-450, -300), operation='ADD')
    L.new(vor.outputs['Distance'], bm2.inputs[0])
    sc = node(nt, 'ShaderNodeMath', (-600, -300), operation='MULTIPLY'); sc.inputs[1].default_value = 0.15
    L.new(nz.outputs['Fac'], sc.inputs[0]); L.new(sc.outputs[0], bm2.inputs[1])
    L.new(bm2.outputs[0], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m

def mat_leaf():
    m, nt = new_mat('Leaf')
    N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']; out = N['Material Output']
    oi = node(nt, 'ShaderNodeObjectInfo', (-900, 200))
    cr = node(nt, 'ShaderNodeValToRGB', (-650, 200))
    els = cr.color_ramp.elements
    els[0].position = 0.0; els[0].color = (0.035, 0.07, 0.012, 1)
    els[1].position = 0.7; els[1].color = (0.08, 0.12, 0.02, 1)
    e = els.new(0.93); e.color = (0.16, 0.15, 0.03, 1)
    e = els.new(1.0); e.color = (0.26, 0.13, 0.03, 1)
    L.new(oi.outputs['Random'], cr.inputs['Fac'])
    L.new(cr.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.45
    tr = node(nt, 'ShaderNodeBsdfTranslucent', (-300, -200))
    hs = node(nt, 'ShaderNodeHueSaturation', (-500, -200))
    hs.inputs['Value'].default_value = 1.6; hs.inputs['Saturation'].default_value = 1.3
    L.new(cr.outputs['Color'], hs.inputs['Color']); L.new(hs.outputs['Color'], tr.inputs['Color'])
    mx = node(nt, 'ShaderNodeMixShader', (100, 0)); mx.inputs['Fac'].default_value = 0.35
    L.new(bsdf.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])
    return m

def mat_simple(name, color, rough=0.6, sss=0.0, sss_radius=(1, 0.4, 0.25), coat=0.0, spec=0.5):
    m, nt = new_mat(name)
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Subsurface Radius'].default_value = sss_radius
    b.inputs['Subsurface Scale'].default_value = 0.01
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Specular IOR Level'].default_value = spec
    return m

def mat_fur(name, melanin, redness, rough=0.38):
    # fur strands are thin meshes: root->tip gradient from the stored 'tip' attribute,
    # plus per-position colour noise and translucency so backlight glows through the coat
    m, nt = new_mat(name)
    N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; out = N['Material Output']
    at = node(nt, 'ShaderNodeAttribute', (-900, 0)); at.attribute_name = 'tip'
    tc = node(nt, 'ShaderNodeTexCoord', (-1100, -300))
    nz = node(nt, 'ShaderNodeTexNoise', (-900, -300)); nz.inputs['Scale'].default_value = 60
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    ad = node(nt, 'ShaderNodeMath', (-700, 0), operation='MULTIPLY_ADD')
    ad.inputs[1].default_value = 0.8
    L.new(at.outputs['Fac'], ad.inputs[0])
    sub = node(nt, 'ShaderNodeMath', (-850, -150), operation='MULTIPLY'); sub.inputs[1].default_value = 0.35
    L.new(nz.outputs['Fac'], sub.inputs[0]); L.new(sub.outputs[0], ad.inputs[2])
    cr = node(nt, 'ShaderNodeValToRGB', (-500, 0))
    e = cr.color_ramp.elements
    e[0].position = 0.1; e[0].color = (0.03, 0.015, 0.008, 1)
    e[1].position = 0.95; e[1].color = (0.36, 0.16, 0.06, 1)
    L.new(ad.outputs[0], cr.inputs['Fac'])
    L.new(cr.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.5
    b.inputs['Specular IOR Level'].default_value = 0.45
    b.inputs['Sheen Weight'].default_value = 0.6
    b.inputs['Sheen Tint'].default_value = (1.0, 0.75, 0.55, 1)
    tr = node(nt, 'ShaderNodeBsdfTranslucent', (-200, -300))
    hs = node(nt, 'ShaderNodeHueSaturation', (-350, -300)); hs.inputs['Value'].default_value = 2.2
    L.new(cr.outputs['Color'], hs.inputs['Color']); L.new(hs.outputs['Color'], tr.inputs['Color'])
    mx = node(nt, 'ShaderNodeMixShader', (100, 0)); mx.inputs['Fac'].default_value = 0.3
    L.new(b.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs['Surface'])
    return m

def mat_ground():
    m, nt = new_mat('Ground')
    N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']; out = N['Material Output']
    tc = node(nt, 'ShaderNodeTexCoord', (-1200, 0))
    nz = node(nt, 'ShaderNodeTexNoise', (-1000, 0))
    nz.inputs['Scale'].default_value = 0.35; nz.inputs['Detail'].default_value = 8
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    cr = node(nt, 'ShaderNodeValToRGB', (-750, 0))
    cr.color_ramp.elements[0].color = (0.10, 0.085, 0.035, 1)
    cr.color_ramp.elements[1].color = (0.32, 0.22, 0.08, 1)
    cr.color_ramp.elements[0].position = 0.35; cr.color_ramp.elements[1].position = 0.7
    L.new(nz.outputs['Fac'], cr.inputs['Fac'])
    L.new(cr.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.95
    bsdf.inputs['Specular IOR Level'].default_value = 0.2
    nz2 = node(nt, 'ShaderNodeTexNoise', (-1000, -300))
    nz2.inputs['Scale'].default_value = 40; nz2.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], nz2.inputs['Vector'])
    bump = node(nt, 'ShaderNodeBump', (-400, -300)); bump.inputs['Strength'].default_value = 0.4
    L.new(nz2.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    aerial(nt, bsdf, out)
    return m

HAZE = (1.0, 0.50, 0.24)

def mat_eye():
    # radial pupil / amber iris / dark limbal ring, glossy cornea
    m, nt = new_mat('MonkeyEye')
    N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    tc = node(nt, 'ShaderNodeTexCoord', (-900, 0))
    sp = node(nt, 'ShaderNodeSeparateXYZ', (-700, 0)); L.new(tc.outputs['Object'], sp.inputs[0])
    cx = node(nt, 'ShaderNodeCombineXYZ', (-550, 0)); L.new(sp.outputs['X'], cx.inputs['X']); L.new(sp.outputs['Z'], cx.inputs['Z'])
    ln = node(nt, 'ShaderNodeVectorMath', (-400, 0), operation='LENGTH'); L.new(cx.outputs[0], ln.inputs[0])
    dv = node(nt, 'ShaderNodeMath', (-250, 0), operation='DIVIDE'); dv.inputs[1].default_value = 0.0128
    L.new(ln.outputs['Value'], dv.inputs[0])
    cr = node(nt, 'ShaderNodeValToRGB', (-100, 0)); e = cr.color_ramp.elements
    cr.color_ramp.interpolation = 'EASE'
    e[0].position = 0.30; e[0].color = (0.004, 0.003, 0.002, 1)
    e[1].position = 0.80; e[1].color = (0.03, 0.012, 0.004, 1)
    x = e.new(0.42); x.color = (0.22, 0.09, 0.02, 1)
    x = e.new(0.62); x.color = (0.12, 0.05, 0.012, 1)
    L.new(dv.outputs[0], cr.inputs['Fac']); L.new(cr.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.35; b.inputs['Coat Weight'].default_value = 1.0
    b.inputs['Coat Roughness'].default_value = 0.02
    return m

def skin_bump(m):
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    tc = node(nt, 'ShaderNodeTexCoord', (-900, -400))
    nz = node(nt, 'ShaderNodeTexNoise', (-700, -400)); nz.inputs['Scale'].default_value = 900; nz.inputs['Detail'].default_value = 4
    wv = node(nt, 'ShaderNodeTexNoise', (-700, -650)); wv.inputs['Scale'].default_value = 140; wv.inputs['Detail'].default_value = 2
    L.new(tc.outputs['Object'], nz.inputs['Vector']); L.new(tc.outputs['Object'], wv.inputs['Vector'])
    ad = node(nt, 'ShaderNodeMath', (-500, -500), operation='ADD'); L.new(nz.outputs['Fac'], ad.inputs[0]); L.new(wv.outputs['Fac'], ad.inputs[1])
    bp = node(nt, 'ShaderNodeBump', (-300, -500)); bp.inputs['Strength'].default_value = 0.2; bp.inputs['Distance'].default_value = 0.0008
    L.new(ad.outputs[0], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
def aerial(nt, shader, out, dist=110.0, strength=0.55):
    """Fake aerial perspective: blend toward a warm haze with camera distance."""
    N = nt.nodes; L = nt.links
    cd = node(nt, 'ShaderNodeCameraData', (-400, 500))
    dv = node(nt, 'ShaderNodeMath', (-200, 500), operation='DIVIDE'); dv.inputs[1].default_value = -dist
    L.new(cd.outputs['View Distance'], dv.inputs[0])
    ex = node(nt, 'ShaderNodeMath', (-50, 500), operation='EXPONENT'); L.new(dv.outputs[0], ex.inputs[0])
    inv = node(nt, 'ShaderNodeMath', (100, 500), operation='SUBTRACT'); inv.inputs[0].default_value = 1.0
    L.new(ex.outputs[0], inv.inputs[1])
    em = node(nt, 'ShaderNodeEmission', (100, 300))
    em.inputs['Color'].default_value = (*HAZE, 1); em.inputs['Strength'].default_value = strength
    mx = node(nt, 'ShaderNodeMixShader', (300, 100))
    L.new(inv.outputs[0], mx.inputs['Fac']); L.new(shader.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])

# ---------------------------------------------------------------- geometry-node scatterers
def gn_hair(ob, name, density, length, bend, radius, material, sel=None, keep_mesh=True,
            gravity=(0, 0, -1), scale=(0.7, 1.3), twist=0.6, seed=0, tilt_up=0.0, profile='tube'):
    ng = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    L = ng.links
    gi = node(ng, 'NodeGroupInput', (-1400, 0)); go = node(ng, 'NodeGroupOutput', (900, 0))
    # strand prototype: a short line bending toward +X
    ln = node(ng, 'GeometryNodeCurvePrimitiveLine', (-900, -500))
    ln.inputs['Start'].default_value = (0, 0, 0); ln.inputs['End'].default_value = (0, 0, length)
    rs = node(ng, 'GeometryNodeResampleCurve', (-700, -500))
    try: rs.inputs['Mode'].default_value = 'Count'
    except Exception: pass
    rs.inputs['Count'].default_value = 5
    L.new(ln.outputs['Curve'], rs.inputs['Curve'])
    sp = node(ng, 'GeometryNodeSplineParameter', (-900, -750))
    pw = node(ng, 'ShaderNodeMath', (-700, -750), operation='POWER'); pw.inputs[1].default_value = 1.6
    L.new(sp.outputs['Factor'], pw.inputs[0])
    mb = node(ng, 'ShaderNodeMath', (-550, -750), operation='MULTIPLY'); mb.inputs[1].default_value = bend
    L.new(pw.outputs[0], mb.inputs[0])
    mz = node(ng, 'ShaderNodeMath', (-550, -900), operation='MULTIPLY'); mz.inputs[1].default_value = -bend * 0.45
    L.new(pw.outputs[0], mz.inputs[0])
    cx = node(ng, 'ShaderNodeCombineXYZ', (-400, -750))
    L.new(mb.outputs[0], cx.inputs['X']); L.new(mz.outputs[0], cx.inputs['Z'])
    setp = node(ng, 'GeometryNodeSetPosition', (-250, -500))
    L.new(rs.outputs['Curve'], setp.inputs['Geometry']); L.new(cx.outputs['Vector'], setp.inputs['Offset'])
    tap = node(ng, 'ShaderNodeMapRange', (-250, -750))
    tap.inputs['To Min'].default_value = radius; tap.inputs['To Max'].default_value = radius * 0.25
    L.new(sp.outputs['Factor'], tap.inputs['Value'])
    scr0 = node(ng, 'GeometryNodeSetCurveRadius', (-50, -500))
    L.new(setp.outputs['Geometry'], scr0.inputs['Curve']); L.new(tap.outputs['Result'], scr0.inputs['Radius'])
    # store root->tip factor for the shader (Cycles here does not render curves: they become thin meshes)
    sna = node(ng, 'GeometryNodeStoreNamedAttribute', (100, -500), data_type='FLOAT', domain='POINT')
    sna.inputs['Name'].default_value = 'tip'
    L.new(scr0.outputs['Curve'], sna.inputs['Geometry']); L.new(sp.outputs['Factor'], sock(sna.inputs, 'Value'))
    class _W: pass
    scr = _W(); scr.outputs = {'Curve': sna.outputs['Geometry']}
    # distribution
    dist = node(ng, 'GeometryNodeDistributePointsOnFaces', (-900, 0))
    dist.inputs['Density'].default_value = density
    dist.inputs['Seed'].default_value = seed
    L.new(gi.outputs[0], dist.inputs['Mesh'])
    if sel is not None:
        so = sel(ng, gi)
        if so.type == 'VALUE':       # density field (random mode): scale the factor by the density
            dm = node(ng, 'ShaderNodeMath', (-1050, 150), operation='MULTIPLY'); dm.inputs[1].default_value = density
            L.new(so, dm.inputs[0]); L.new(dm.outputs[0], dist.inputs['Density'])
        else:
            L.new(so, dist.inputs['Selection'])
    # orientation: Z along normal (optionally blended toward up), X toward gravity
    nrm = dist.outputs['Normal']
    if tilt_up > 0:
        vm = node(ng, 'ShaderNodeVectorMath', (-700, 200), operation='ADD')
        vm.inputs[1].default_value = (0, 0, tilt_up)
        L.new(nrm, vm.inputs[0]); nrm = vm.outputs['Vector']
    ax = node(ng, 'FunctionNodeAxesToRotation', (-500, 200), primary_axis='Z', secondary_axis='X')
    L.new(nrm, ax.inputs['Primary Axis'])
    ax.inputs['Secondary Axis'].default_value = gravity
    rv = node(ng, 'FunctionNodeRandomValue', (-700, 400), data_type='FLOAT')
    sock(rv.inputs, 'Min', 'VALUE').default_value = -twist; sock(rv.inputs, 'Max', 'VALUE').default_value = twist
    sock(rv.inputs, 'Seed', 'INT').default_value = seed + 3
    ce = node(ng, 'ShaderNodeCombineXYZ', (-500, 400))
    L.new(sock(rv.outputs, 'Value', 'VALUE'), ce.inputs['Z'])
    e2r = node(ng, 'FunctionNodeEulerToRotation', (-350, 400))
    L.new(ce.outputs['Vector'], e2r.inputs['Euler'])
    rr = node(ng, 'FunctionNodeRotateRotation', (-200, 250), rotation_space='LOCAL')
    L.new(ax.outputs['Rotation'], rr.inputs['Rotation']); L.new(e2r.outputs['Rotation'], rr.inputs['Rotate By'])
    rsz = node(ng, 'FunctionNodeRandomValue', (-500, 600), data_type='FLOAT')
    sock(rsz.inputs, 'Min', 'VALUE').default_value = scale[0]; sock(rsz.inputs, 'Max', 'VALUE').default_value = scale[1]
    sock(rsz.inputs, 'Seed', 'INT').default_value = seed + 7
    iop = node(ng, 'GeometryNodeInstanceOnPoints', (100, 0))
    L.new(dist.outputs['Points'], iop.inputs['Points']); L.new(scr.outputs['Curve'], iop.inputs['Instance'])
    L.new(rr.outputs['Rotation'], iop.inputs['Rotation'])
    L.new(sock(rsz.outputs, 'Value', 'VALUE'), iop.inputs['Scale'])
    real = node(ng, 'GeometryNodeRealizeInstances', (300, 0))
    L.new(iop.outputs['Instances'], real.inputs['Geometry'])
    if profile == 'ribbon':
        pr = node(ng, 'GeometryNodeCurvePrimitiveLine', (300, -300))
        pr.inputs['Start'].default_value = (-1, 0, 0); pr.inputs['End'].default_value = (1, 0, 0)
    else:
        pr = node(ng, 'GeometryNodeCurvePrimitiveCircle', (300, -300))
        pr.inputs['Resolution'].default_value = 3; pr.inputs['Radius'].default_value = 1.0
    c2m = node(ng, 'GeometryNodeCurveToMesh', (450, 0))
    L.new(real.outputs['Geometry'], c2m.inputs['Curve']); L.new(pr.outputs['Curve'], c2m.inputs['Profile Curve'])
    rad = node(ng, 'GeometryNodeInputRadius', (300, -450))
    L.new(rad.outputs[0], c2m.inputs['Scale'])
    sm = node(ng, 'GeometryNodeSetMaterial', (600, 0))
    sm.inputs['Material'].default_value = material
    L.new(c2m.outputs['Mesh'], sm.inputs['Geometry'])
    if keep_mesh:
        j = node(ng, 'GeometryNodeJoinGeometry', (700, 0))
        L.new(sm.outputs['Geometry'], j.inputs['Geometry']); L.new(gi.outputs[0], j.inputs['Geometry'])
        L.new(j.outputs['Geometry'], go.inputs[0])
    else:
        L.new(sm.outputs['Geometry'], go.inputs[0])
    mod = ob.modifiers.new(name, 'NODES'); mod.node_group = ng
    return mod

def gn_scatter(ob, name, inst_obj, density, scale=(0.6, 1.2), seed=0):
    ng = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    L = ng.links
    gi = node(ng, 'NodeGroupInput', (-1000, 0)); go = node(ng, 'NodeGroupOutput', (600, 0))
    dist = node(ng, 'GeometryNodeDistributePointsOnFaces', (-700, 0))
    dist.inputs['Density'].default_value = density; dist.inputs['Seed'].default_value = seed
    L.new(gi.outputs[0], dist.inputs['Mesh'])
    oi = node(ng, 'GeometryNodeObjectInfo', (-700, -300)); oi.inputs['Object'].default_value = inst_obj
    oi.transform_space = 'ORIGINAL'
    rv = node(ng, 'FunctionNodeRandomValue', (-700, 300), data_type='FLOAT_VECTOR')
    sock(rv.inputs, 'Min', 'VECTOR').default_value = (-3.2, -3.2, -3.2)
    sock(rv.inputs, 'Max', 'VECTOR').default_value = (3.2, 3.2, 3.2)
    sock(rv.inputs, 'Seed', 'INT').default_value = seed + 1
    e2r = node(ng, 'FunctionNodeEulerToRotation', (-450, 300))
    L.new(sock(rv.outputs, 'Value', 'VECTOR'), e2r.inputs['Euler'])
    rs = node(ng, 'FunctionNodeRandomValue', (-450, 500), data_type='FLOAT')
    sock(rs.inputs, 'Min', 'VALUE').default_value = scale[0]; sock(rs.inputs, 'Max', 'VALUE').default_value = scale[1]
    sock(rs.inputs, 'Seed', 'INT').default_value = seed + 2
    iop = node(ng, 'GeometryNodeInstanceOnPoints', (0, 0))
    L.new(dist.outputs['Points'], iop.inputs['Points']); L.new(oi.outputs['Geometry'], iop.inputs['Instance'])
    L.new(e2r.outputs['Rotation'], iop.inputs['Rotation']); L.new(sock(rs.outputs, 'Value', 'VALUE'), iop.inputs['Scale'])
    L.new(iop.outputs['Instances'], go.inputs[0])
    mod = ob.modifiers.new(name, 'NODES'); mod.node_group = ng
    return mod

# ================================================================ TERRAIN
def hill(x, y):
    r2 = x * x + y * y
    base = 0.9 * (math.exp(-r2 / (2 * 8.0 ** 2)) - 1.0)
    far = -0.03 * max(0.0, math.sqrt(r2) - 12.0)
    n = noise.noise(Vector((x / 9.0, y / 9.0, 0.3))) * 0.5 * (1 - math.exp(-r2 / 9.0))
    return base + far + n

def grid_obj(name, size, div, fn, keep=None):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=div, y_segments=div, size=size / 2)
    for v in bm.verts:
        v.co.z = fn(v.co.x, v.co.y)
    if keep:
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return link(bpy.data.objects.new(name, me))

ground = grid_obj('Ground', 260, 260, hill)
ground.data.materials.append(mat_ground())

# distant rolling hills ring
def far_hills(x, y):
    r = math.sqrt(x * x + y * y)
    h = (noise.noise(Vector((x / 60, y / 60, 1.7))) * 0.5 + 0.5) * 14 + noise.noise(Vector((x / 15, y / 15, 4))) * 2.5
    return h * min(1.0, max(0.0, (r - 70) / 60)) - 6.0
fh = grid_obj('FarHills', 900, 180, far_hills, keep=lambda c: c.length > 75)
mfh, nt = new_mat('FarHills')
b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.05, 0.04, 0.03, 1); b.inputs['Roughness'].default_value = 1
aerial(nt, b, nt.nodes['Material Output'], dist=140.0, strength=0.75)
fh.data.materials.append(mfh)

# ================================================================ TREE
T = Skel()
trunk = T.chain([(0, 0, -0.6), (0, 0, 0), (0.07, 0.03, 0.7), (0.16, 0.0, 1.4), (0.12, -0.05, 2.1), (0.04, 0.03, 2.8)],
                [0.50, 0.40, 0.29, 0.24, 0.20, 0.16], 0.12)
# roots / flare
for k in range(6):
    a = R(k * 60 + rng.uniform(-15, 15))
    d = Vector((math.cos(a), math.sin(a), 0))
    p0 = T.co[T.nearest((0, 0, 0.35), trunk)]
    pid = T.nearest((0, 0, 0.35), trunk)
    ctrl = [p0, p0 + d * 0.35 + Vector((0, 0, -0.3)), p0 + d * 0.8 + Vector((0, 0, -0.48)), p0 + d * 1.3 + Vector((0, 0, -0.62))]
    T.chain(ctrl, [0.24, 0.16, 0.09, 0.04], 0.1, pid)

# ---- the monkey's branch: rest shape + cantilever point-load deflection
GX = 2.15          # grip position (x)
X0 = 0.15
SAG = 0.10         # deflection at grip
def defl(x):
    s = max(0.0, x - X0); a = GX - X0
    k = SAG / (2 * a ** 3)
    return k * s * s * (3 * a - s) if s < a else k * a * a * (3 * s - a)

mb_ctrl = [(0.15, 0.0, 1.82), (0.55, 0.0, 2.04), (1.1, -0.02, 2.24), (1.7, -0.04, 2.37), (2.3, -0.02, 2.45),
           (2.9, 0.03, 2.49), (3.5, 0.09, 2.48), (4.0, 0.12, 2.45)]
mb_r = [0.15, 0.105, 0.085, 0.07, 0.056, 0.04, 0.024, 0.012]
mpts, mrs = resample(mb_ctrl, mb_r, 0.05)
for p in mpts:
    p.z -= defl(p.x)
mb_root = T.add(mpts[0], mrs[0]); T.roots.append(mb_root)   # separate piece: no hull ring on the trunk
mb_ids = [mb_root]
prev = mb_root
for p, r in zip(mpts[1:], mrs[1:]):
    prev = T.add(p, r, prev); mb_ids.append(prev)
MB_PTS = [T.co[i] for i in mb_ids]

leaf_clusters = []
def rot_away(d, lo, hi):
    while True:
        ax = d.cross(Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))))
        if ax.length > 0.1: break
    return (Quaternion(ax.normalized(), R(rng.uniform(lo, hi))) @ d).normalized()

def grow(parent, d, length, r0, depth, up=0.12, cl=(0.35, 0.55), detach=False):
    if detach:
        parent = T.add(T.co[parent], r0); T.roots.append(parent)
    start = T.co[parent].copy()
    d = d.normalized()
    nseg = max(3, int(length / 0.22))
    pts = [start]; p = start.copy()
    for i in range(nseg):
        d = (d + Vector((rng.uniform(-.3, .3), rng.uniform(-.3, .3), rng.uniform(-.15, .25))) * 0.55 + Vector((0, 0, up))).normalized()
        p = p + d * (length / nseg); pts.append(p.copy())
    rads = [max(0.006, r0 * (1 - 0.7 * i / nseg)) for i in range(nseg + 1)]
    ids = T.chain(pts, rads, 0.07, parent)
    if depth > 0:
        n = 2 if depth > 1 else 3
        for c in range(n):
            k = int(rng.uniform(0.35, 0.92) * (len(ids) - 1))
            grow(ids[k], rot_away(d, 30, 60), length * rng.uniform(0.45, 0.65), max(0.006, T.r[ids[k]] * 0.7), depth - 1, up, cl)
    leaf_clusters.append((pts[-1], rng.uniform(*cl)))
    if depth == 0:
        for f in (0.45, 0.75):
            q = pts[int(f * nseg)] + Vector((rng.uniform(-.1, .1), rng.uniform(-.1, .1), 0.08))
            leaf_clusters.append((q, rng.uniform(*cl) * 0.8))
    return ids

def at_z(z):
    return T.nearest((0.1, 0, z), trunk)
grow(trunk[-1], Vector((0.3, -0.15, 1)), 2.1, 0.14, 3)
grow(at_z(2.45), Vector((-0.75, 0.25, 0.7)), 2.4, 0.12, 3, detach=True)
grow(at_z(2.2), Vector((-0.2, 1, 0.55)), 2.0, 0.10, 3, detach=True)
grow(at_z(2.6), Vector((0.55, 0.65, 0.65)), 1.8, 0.09, 3, detach=True)
grow(at_z(1.55), Vector((-1, -0.35, 0.35)), 2.3, 0.11, 3, detach=True)
grow(at_z(2.0), Vector((-0.3, -0.9, 0.6)), 1.6, 0.08, 2, detach=True)
# twigs on the monkey branch (move rigidly with the bent branch)
def mb_near(x):
    return min(mb_ids[1:], key=lambda i: abs(T.co[i].x - x))
grow(mb_near(1.25), Vector((0.35, 0.6, 0.55)), 1.0, 0.035, 2, up=0.05, cl=(0.25, 0.4), detach=True)
grow(mb_near(2.85), Vector((0.3, 0.7, 0.45)), 0.8, 0.026, 1, up=0.03, cl=(0.22, 0.35), detach=True)
grow(mb_near(3.5), Vector((0.5, 0.0, 0.35)), 0.5, 0.016, 1, up=0.02, cl=(0.22, 0.32))
leaf_clusters.append((MB_PTS[-1], 0.33))

tree = T.build('Tree', trunk[0], sub=2, smooth=0.75)
tree.data.materials.append(mat_bark())

# ---- leaves
lm = bpy.data.meshes.new('LeafProto'); bm = bmesh.new()
outline = []
for i in range(9):
    t = i / 8
    w = 0.32 * math.sin(math.pi * t) ** 0.75
    outline.append((t, w))
vl = [bm.verts.new((0, 0, 0))]
rows = []
for t, w in outline[1:]:
    fold = 0.08 * w
    rows.append((bm.verts.new((-w, t, fold - 0.05 * t * t)), bm.verts.new((0, t, -0.05 * t * t)), bm.verts.new((w, t, fold - 0.05 * t * t))))
prev_row = None
for i, row in enumerate(rows):
    if prev_row is None:
        bm.faces.new((vl[0], row[1], row[0])); bm.faces.new((vl[0], row[2], row[1]))
    else:
        bm.faces.new((prev_row[0], prev_row[1], row[1], row[0])); bm.faces.new((prev_row[1], prev_row[2], row[2], row[1]))
    prev_row = row
bm.to_mesh(lm); bm.free()
for p in lm.polygons: p.use_smooth = True
leaf = link(bpy.data.objects.new('LeafProto', lm))
leaf.scale = (0.085, 0.085, 0.085)
bpy.context.view_layer.update()
leaf.data.transform(Matrix.Diagonal((0.085, 0.085, 0.085, 1))); leaf.scale = (1, 1, 1)
leaf.data.materials.append(mat_leaf())
leaf.hide_render = True; leaf.hide_viewport = True
leaf.location = (0, 0, -50)

bm = bmesh.new()
for c, s in leaf_clusters:
    for shell in (1.0, 0.65):
        mtx = Matrix.Translation(c + Vector((0, 0, s * 0.1))) @ Matrix.Diagonal((s * shell * rng.uniform(0.8, 1.25), s * shell * rng.uniform(0.8, 1.25), s * shell * 0.6, 1))
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0, matrix=mtx)
for v in bm.verts:
    v.co += Vector((noise.noise(v.co * 2.5), noise.noise(v.co * 2.5 + Vector((5, 1, 2))), noise.noise(v.co * 2.5 + Vector((1, 7, 3))))) * 0.22
cm = bpy.data.meshes.new('Canopy'); bm.to_mesh(cm); bm.free()
canopy = link(bpy.data.objects.new('Canopy', cm))
gn_scatter(canopy, 'Leaves', leaf, density=260.0, scale=(0.6, 1.25), seed=4)
print('leaf clusters', len(leaf_clusters))

# ================================================================ GRIP MEASUREMENT
dg = bpy.context.evaluated_depsgraph_get()
bvh = BVHTree.FromObject(tree, dg)

def branch_est(x):
    for a, b in zip(MB_PTS[:-1], MB_PTS[1:]):
        if a.x <= x <= b.x:
            t = (x - a.x) / (b.x - a.x)
            return a.lerp(b, t)
    return MB_PTS[-1].copy()

def measure(x):
    c = branch_est(x)
    t = (branch_est(x + 0.04) - branch_est(x - 0.04)).normalized()
    u = (Vector((0, 0, 1)) - t * t.z).normalized(); w = u.cross(t)
    r = 0.05
    for it in range(5):
        ds = []
        for v in (u, -u, w, -w):
            hit = bvh.ray_cast(c, v, 1.0)
            ds.append((hit[0] - c).length if hit[0] is not None else 0.05)
        c = c + u * (ds[0] - ds[1]) / 2 + w * (ds[2] - ds[3]) / 2
        r = sum(ds) / 4
    return c, t, u, w, r

# ================================================================ MONKEY
HX = 0.118                        # half distance between hands
gL = measure(GX - HX); gR = measure(GX + HX)
print('grip radius', gL[4], gR[4])
O = (gL[0] + gR[0]) / 2           # grip centre on branch axis
def P(x, y, z):
    return O + Vector((x, y, z))

S = Skel()
pelvis = S.add(P(0.02, 0.065, -1.04), 0.09)
spine = S.chain([P(0.02, 0.065, -1.04), P(0.012, 0.062, -0.95), P(0.005, 0.07, -0.84), P(0.0, 0.065, -0.74), P(0.0, 0.055, -0.645)],
                [0.088, 0.074, 0.098, 0.108, 0.06], 0.03, pelvis)
neckbase = spine[-1]
neck = S.chain([S.co[neckbase], P(0.0, 0.03, -0.585)], [0.055, 0.045], 0.02, neckbase)

def build_hand(g, wrist, side, var=0.0):
    c, t, u, w, r = g
    def d(phi, Rr, off):
        ph = R(phi)
        return c + (math.cos(ph) * w + math.sin(ph) * u) * Rr + t * off
    heel = S.add(d(-42, r + 0.02, 0.0), 0.019, wrist)
    mid = S.add(d(8, r + 0.017, 0.0), 0.0195, heel)
    knu = S.add(d(55, r + 0.016, 0.0), 0.018, mid)
    offs = [-0.021, -0.007, 0.007, 0.021]
    ends = [168 + var, 188 + var, 186 + var, 166 + var]
    frs = [0.0066, 0.0074, 0.0072, 0.0062]
    for o, e, f in zip(offs, ends, frs):
        prev = knu
        for k, a in enumerate((0.0, 0.3, 0.6, 0.85, 1.0)):
            ph = 70 + (e - 70) * a
            prev = S.add(d(ph, r + f * 0.8, o * (1.0 + 0.1 * a)), f * (1.0 - 0.18 * a), prev)
    th = S.add(d(-72, r + 0.013, -side * 0.014), 0.0095, heel)
    th = S.add(d(-105, r + 0.008, -side * 0.018), 0.0075, th)
    th = S.add(d(-135, r + 0.0065, -side * 0.02), 0.0062, th)

for side, g, var in ((-1, gL, 4.0), (1, gR, -3.0)):
    c, t, u, w, r = g
    wrist_p = c + (math.cos(R(-62)) * w + math.sin(R(-62)) * u) * (r + 0.03) - u * 0.035
    sh = S.chain([S.co[neckbase], P(side * 0.075, 0.062, -0.64), P(side * 0.135, 0.058, -0.625)], [0.058, 0.05, 0.043], 0.025, neckbase)
    arm = S.chain([S.co[sh[-1]], P(side * 0.142, 0.056, -0.47), P(side * 0.146, 0.058, -0.335),
                   P(side * 0.136, 0.055, -0.21), wrist_p],
                  [0.047, 0.038, 0.03, 0.026, 0.019], 0.025, sh[-1])
    build_hand(g, arm[-1], side, var)

# legs
for side, ctrl in ((1, [P(0.07, 0.06, -1.07), P(0.13, 0.01, -1.13), P(0.195, -0.06, -1.17), P(0.205, -0.045, -1.265),
                        P(0.175, 0.0, -1.345), P(0.145, -0.04, -1.395), P(0.125, -0.07, -1.39)]),
                   (-1, [P(-0.04, 0.06, -1.075), P(-0.07, 0.03, -1.18), P(-0.09, -0.01, -1.29), P(-0.095, 0.03, -1.4),
                         P(-0.1, 0.06, -1.49), P(-0.105, 0.01, -1.54), P(-0.1, -0.03, -1.555)])):
    S.chain([S.co[pelvis]] + ctrl, [0.08, 0.056, 0.046, 0.036, 0.028, 0.02, 0.021, 0.012], 0.025, pelvis)
    # toes: a couple of short curled chains from the foot
# tail: S-curve ending in a curl
S.chain([S.co[pelvis], P(0.02, 0.13, -1.07), P(0.035, 0.2, -1.15), P(0.07, 0.255, -1.3), P(0.14, 0.265, -1.47), P(0.23, 0.225, -1.6),
         P(0.33, 0.16, -1.655), P(0.41, 0.12, -1.6), P(0.435, 0.105, -1.505), P(0.405, 0.1, -1.44), P(0.37, 0.1, -1.465)],
        [0.07, 0.032, 0.028, 0.024, 0.021, 0.018, 0.016, 0.014, 0.012, 0.01, 0.008], 0.025, pelvis)

body = S.build('MonkeyBody', pelvis, sub=2, smooth=0.5)
m_base = mat_simple('MonkeySkinDark', (0.045, 0.03, 0.022), rough=0.6, sss=0.15, sss_radius=(0.5, 0.25, 0.15))
body.data.materials.append(m_base)

# ---- head (sculpted sphere)
hm = bpy.data.meshes.new('MonkeyHead'); bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1.0)
unit = {}
for v in bm.verts:
    x, y, z = v.co
    unit[v.index] = v.co.copy()
    front = max(0.0, -y)
    muz = math.exp(-((x / 0.5) ** 2 + ((z + 0.34) / 0.32) ** 2)) * front
    brow = math.exp(-((x / 0.6) ** 2 + ((z - 0.24) / 0.1) ** 2)) * front
    eyes = sum(math.exp(-(((x - sx) ** 2) + (z - 0.08) ** 2) / 0.02) for sx in (-0.29, 0.29)) * front
    bridge = math.exp(-((x / 0.12) ** 2 + ((z + 0.05) / 0.18) ** 2)) * front
    jaw = math.exp(-((x / 0.5) ** 2 + ((z + 0.6) / 0.25) ** 2)) * front
    cheek = sum(math.exp(-(((x - sx) ** 2) / 0.05 + (z + 0.2) ** 2 / 0.06)) for sx in (-0.55, 0.55))
    nx, ny, nz = x * (1 + 0.06 * cheek), y - 0.55 * muz - 0.2 * brow + 0.26 * eyes - 0.1 * jaw - 0.06 * bridge, z * 1.0 - 0.08 * muz
    if z > 0.3: nz = z + (z - 0.3) * 0.08 - front * 0.05 * z
    v.co = Vector((nx * 0.076, ny * 0.08, nz * 0.088))
face_mask = {}
for f in bm.faces:
    cu = sum((unit[v.index] for v in f.verts), Vector()) / len(f.verts)
    # heart shaped bare face: around eyes + muzzle
    inside = cu.y < -0.12 and (abs(cu.x) < 0.72 - 0.75 * max(0, cu.z - 0.05)) and cu.z < 0.38 and cu.z > -0.92
    f.material_index = 1 if inside else 0
bvh_h = BVHTree.FromBMesh(bm)
bm.to_mesh(hm); bm.free()
for p in hm.polygons: p.use_smooth = True
head = link(bpy.data.objects.new('MonkeyHead', hm))
m_face = mat_simple('MonkeyFace', (0.085, 0.05, 0.036), rough=0.62, sss=0.12, sss_radius=(1.0, 0.45, 0.3))
skin_bump(m_face)
head.data.materials.append(m_base); head.data.materials.append(m_face)
hs = head.modifiers.new('Subsurf', 'SUBSURF'); hs.levels = 1; hs.render_levels = 2
head.location = P(0.0, -0.03, -0.55)
head.rotation_euler = Euler((R(18), R(6), R(16)), 'XYZ')

m_eye = mat_eye()
for sx in (-1, 1):
    hit = bvh_h.ray_cast(Vector((sx * 0.29 * 0.076, -0.3, 0.08 * 0.088)), Vector((0, 1, 0)), 1.0)
    pos = hit[0] + Vector((0, 0.0085, 0))
    me = bpy.data.meshes.new('Eye'); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=24, radius=0.0128)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    eye = link(bpy.data.objects.new('Eye', me)); eye.data.materials.append(m_eye)
    eye.parent = head; eye.location = pos
    # ear
    me = bpy.data.meshes.new('Ear'); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * 0.008, v.co.y * 0.022, v.co.z * 0.027))
        if v.co.x * sx > 0: v.co.y -= 0.004
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    ear = link(bpy.data.objects.new('Ear', me)); ear.data.materials.append(m_face)
    ear.parent = head; ear.location = (sx * 0.074, 0.012, 0.012); ear.rotation_euler = (0, 0, R(-sx * 35))
# nostrils / mouth line: small dark dents via tiny spheres
m_dark = mat_simple('MonkeyDark', (0.01, 0.006, 0.005), rough=0.6)
hit = bvh_h.ray_cast(Vector((0, -0.3, -0.36 * 0.088 - 0.012)), Vector((0, 1, 0)), 1.0)
if hit[0] is not None:
    me = bpy.data.meshes.new('Mouth'); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * 0.017, v.co.y * 0.003, v.co.z * 0.0018))
    bm.to_mesh(me); bm.free()
    mo = link(bpy.data.objects.new('Mouth', me)); mo.data.materials.append(m_dark)
    mo.parent = head; mo.location = hit[0] + Vector((0, 0.0015, 0))
for sx in (-1, 1):
    hit = bvh_h.ray_cast(Vector((sx * 0.0055, -0.3, -0.2 * 0.088)), Vector((0, 1, 0)), 1.0)
    if hit[0] is not None:
        me = bpy.data.meshes.new('Nostril'); bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.0028)
        bm.to_mesh(me); bm.free()
        no = link(bpy.data.objects.new('Nostril', me)); no.data.materials.append(m_dark)
        no.parent = head; no.location = hit[0] + Vector((0, 0.002, 0))

# ---- fur
m_fur = mat_fur('MonkeyFur', 0.72, 0.85)
if FUR:
    zcut = O.z - 0.085
    def sel_body(ng, gi):
        pos = node(ng, 'GeometryNodeInputPosition', (-1300, 300))
        sp = node(ng, 'ShaderNodeSeparateXYZ', (-1150, 300)); ng.links.new(pos.outputs[0], sp.inputs[0])
        mr = node(ng, 'ShaderNodeMapRange', (-1000, 300))   # fur thins out over the wrist
        mr.inputs['From Min'].default_value = zcut - 0.07; mr.inputs['From Max'].default_value = zcut
        mr.inputs['To Min'].default_value = 1.0; mr.inputs['To Max'].default_value = 0.0
        ng.links.new(sp.outputs['Z'], mr.inputs['Value'])
        return mr.outputs['Result']
    def sel_head(ng, gi):
        ms = node(ng, 'GeometryNodeMaterialSelection', (-1100, 300)); ms.inputs['Material'].default_value = m_base
        return ms.outputs['Selection']
    gn_hair(body, 'BodyFur', density=160000, length=0.024, bend=0.017, radius=0.0004, material=m_fur, sel=sel_body, seed=1)
    gn_hair(head, 'HeadFur', density=260000, length=0.011, bend=0.008, radius=0.0003, material=m_fur, sel=sel_head,
            gravity=(0, 1, -0.6), seed=2)

# ---- grass near the tree
m_grass, nt = new_mat('Grass')
b = nt.nodes['Principled BSDF']
tc = node(nt, 'ShaderNodeTexCoord', (-1100, 0))
nz = node(nt, 'ShaderNodeTexNoise', (-900, 0)); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 6
nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
at = node(nt, 'ShaderNodeAttribute', (-900, -250)); at.attribute_name = 'tip'
mx = node(nt, 'ShaderNodeMath', (-700, 0), operation='MULTIPLY_ADD'); mx.inputs[1].default_value = 0.45
nt.links.new(nz.outputs['Fac'], mx.inputs[0]); nt.links.new(at.outputs['Fac'], mx.inputs[2])
cr = node(nt, 'ShaderNodeValToRGB', (-500, 0))
cr.color_ramp.elements[0].color = (0.05, 0.045, 0.015, 1); cr.color_ramp.elements[1].color = (0.45, 0.32, 0.11, 1)
cr.color_ramp.elements[0].position = 0.2; cr.color_ramp.elements[1].position = 1.0
nt.links.new(mx.outputs[0], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.65
gtr = node(nt, 'ShaderNodeBsdfTranslucent', (-200, -300)); nt.links.new(cr.outputs['Color'], gtr.inputs['Color'])
gmx = node(nt, 'ShaderNodeMixShader', (100, 0)); gmx.inputs['Fac'].default_value = 0.25
nt.links.new(b.outputs[0], gmx.inputs[1]); nt.links.new(gtr.outputs[0], gmx.inputs[2])
aerial(nt, gmx, nt.nodes['Material Output'])
grass = grid_obj('GrassField', 26, 260, lambda x, y: hill(x, y) - 0.01, keep=lambda c: c.length < 12.5)
gn_hair(grass, 'Grass', density=650, length=0.30, bend=0.12, radius=0.0022, material=m_grass, keep_mesh=False,
        gravity=(1, 0.3, 0), scale=(0.3, 1.0), twist=3.1, seed=5, tilt_up=1.5, profile='ribbon')

# ================================================================ LIGHT & WORLD
SUN_AZ, SUN_EL = -100.0, 2.2      # azimuth measured from +Y toward +X
world = bpy.data.worlds.new('Sky'); scene.world = world
try: world.use_nodes = True
except Exception: pass
wn = world.node_tree
sky = wn.nodes.new('ShaderNodeTexSky')
sky.sky_type = 'MULTIPLE_SCATTERING'
sky.sun_elevation = R(SUN_EL); sky.sun_rotation = R(SUN_AZ)
sky.sun_disc = False
sky.altitude = 200; sky.air_density = 1.2; sky.aerosol_density = 2.0
wn.links.new(sky.outputs[0], wn.nodes['Background'].inputs['Color'])
wn.nodes['Background'].inputs['Strength'].default_value = 0.35

sun_pos = Vector((math.sin(R(SUN_AZ)) * math.cos(R(SUN_EL)), math.cos(R(SUN_AZ)) * math.cos(R(SUN_EL)), math.sin(R(SUN_EL))))
sun = bpy.data.lights.new('Sun', 'SUN')
sun.energy = 7.0; sun.color = (1.0, 0.5, 0.24); sun.angle = R(0.8)
sun_ob = link(bpy.data.objects.new('Sun', sun))
sun_ob.rotation_euler = Vector((0, 0, 1)).rotation_difference(sun_pos).to_euler()

fill = bpy.data.lights.new('Fill', 'AREA')
fill.energy = 160; fill.size = 4.0; fill.color = (0.9, 0.92, 1.0)
fill_ob = link(bpy.data.objects.new('Fill', fill))
fill_ob.location = (5.0, -7.0, 2.5)
fill_ob.rotation_euler = (Vector((2.1, 0, 1.6)) - fill_ob.location).to_track_quat('-Z', 'Y').to_euler()

# ================================================================ CAMERA
cam = bpy.data.cameras.new('Cam')
cam_ob = link(bpy.data.objects.new('Cam', cam)); scene.camera = cam_ob
focus = link(bpy.data.objects.new('Focus', None)); focus.location = P(0.0, 0.0, -0.5)
cam.dof.use_dof = True; cam.dof.focus_object = focus; cam.dof.aperture_fstop = 4.0
cam.sensor_width = 36
if CAM == 'main':
    cam_ob.location = (3.15, -3.45, 1.0); tgt = Vector((1.45, 0.3, 2.0)); cam.lens = 29
elif CAM == 'hand':
    cam_ob.location = O + Vector((0.35, -0.75, 0.05)); tgt = O; cam.lens = 50; cam.dof.aperture_fstop = 11; focus.location = O
elif CAM == 'monkey':
    cam_ob.location = O + Vector((0.9, -2.7, -0.85)); tgt = O + Vector((0, 0, -0.8)); cam.lens = 42
elif CAM == 'face':
    cam_ob.location = O + Vector((0.25, -0.9, -0.5)); tgt = O + Vector((0, 0, -0.56)); cam.lens = 85; focus.location = O + Vector((0, -0.08, -0.55))
elif CAM == 'side':
    cam_ob.location = O + Vector((2.6, 0.1, -0.5)); tgt = O + Vector((0, 0, -0.55)); cam.lens = 40
cam_ob.rotation_euler = (tgt - cam_ob.location).to_track_quat('-Z', 'Y').to_euler()

# ================================================================ RENDER SETTINGS
r = scene.render
r.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for dv in prefs.devices: dv.use = (dv.type == 'OPTIX')
scene.cycles.device = 'GPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.use_denoising = True
try: scene.cycles.denoiser = 'OPTIX'
except Exception: pass
scene.cycles.max_bounces = 8; scene.cycles.transparent_max_bounces = 16
r.resolution_x = 1920; r.resolution_y = 1080; r.resolution_percentage = int(RES * 100)
scene.view_settings.view_transform = 'AgX'
print('LOOKS', [i.identifier for i in scene.view_settings.bl_rna.properties['look'].enum_items])
try: scene.view_settings.look = 'AgX - Punchy'
except Exception:
    try: scene.view_settings.look = 'Medium High Contrast'
    except Exception: pass
scene.view_settings.exposure = 0.0
r.image_settings.file_format = 'PNG'
r.filepath = IMG

if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'maymun_agac.blend'))
bpy.ops.render.render(write_still=True)
print('DONE', IMG, scene.view_settings.look)
