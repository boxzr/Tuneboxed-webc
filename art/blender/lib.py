"""Sculpting + rig toolkit: smooth-blended SDF modelling (numpy -> OpenVDB mesh), painted vertex colours, numeric skinning, IK rig."""
import bpy, math, os, random
import numpy as np, openvdb
from mathutils import Vector, Matrix, Euler, noise
HERE = os.path.dirname(os.path.abspath(__file__))
def V(*a): return Vector(a)

# ------------------------------------------------------------ materials
def mat(name, col=(.8,.8,.8), rough=.5, metal=0., emit=0., alpha=1., coat=0., sss=0., sssr=(1,.35,.2), vcol=False, bump=0., bscale=40., sheen=0., trans=0., ecol=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes["Principled BSDF"]; I = p.inputs
    I["Base Color"].default_value = (*col,1); I["Roughness"].default_value = rough; I["Metallic"].default_value = metal
    if coat: I["Coat Weight"].default_value = coat; I["Coat Roughness"].default_value = .08
    if sss: I["Subsurface Weight"].default_value = sss; I["Subsurface Radius"].default_value = sssr; I["Subsurface Scale"].default_value = .06
    if sheen: I["Sheen Weight"].default_value = sheen
    if trans: I["Transmission Weight"].default_value = trans
    if emit: I["Emission Color"].default_value = (*(ecol or col),1); I["Emission Strength"].default_value = emit
    if alpha < 1: I["Alpha"].default_value = alpha; m.surface_render_method = "BLENDED"
    if vcol:
        a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "Col"; nt.links.new(a.outputs["Color"], I["Base Color"])
    if bump:
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = bscale; n.inputs["Detail"].default_value = 4
        t = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(t.outputs["Object"], n.inputs["Vector"])
        b = nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = bump; b.inputs["Distance"].default_value = .02
        nt.links.new(n.outputs[0], b.inputs["Height"]); nt.links.new(b.outputs[0], I["Normal"])
    return m
def link(o, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent = parent
    return o
def empty(name, loc=(0,0,0), parent=None):
    o = bpy.data.objects.new(name, None); o.location = loc; o.empty_display_size = .1; return link(o, parent)
def meshobj(name, v, f, m=None, parent=None, smooth=True, col=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(x) for x in v], [], [tuple(int(i) for i in q) for q in f]); me.update()
    if smooth: me.shade_smooth()
    if m: me.materials.append(m)
    if col is not None:
        a = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); c = np.ones((len(v),4), np.float32); c[:,:3] = col; a.data.foreach_set("color", c.ravel())
    return link(bpy.data.objects.new(name, me), parent)
def prim(kind, loc=(0,0,0), scale=(1,1,1), rot=(0,0,0), m=None, parent=None, bevel=0, smooth=True, name=None, **k):
    getattr(bpy.ops.mesh, f"primitive_{kind}_add")(location=(0,0,0), **k); o = bpy.context.object
    o.location = loc; o.scale = scale; o.rotation_euler = rot
    if name: o.name = name
    if m: o.data.materials.append(m)
    if smooth: o.data.shade_smooth()
    if bevel:
        bpy.context.view_layer.update(); o.data.transform(Matrix.Diagonal((*scale,1))); o.scale = (1,1,1)
        b = o.modifiers.new("b","BEVEL"); b.width = bevel; b.segments = 8; b.harden_normals = False
        w = o.modifiers.new("w","WEIGHTED_NORMAL")
    if parent: o.parent = parent
    return o
def tube(name, pts, r, m=None, parent=None, radii=None, res=3, cyclic=False):
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True; c.resolution_u = 6
    s = c.splines.new("BEZIER"); s.bezier_points.add(len(pts)-1); s.use_cyclic_u = cyclic
    for i,(b,p) in enumerate(zip(s.bezier_points, pts)):
        b.co = p; b.handle_left_type = b.handle_right_type = "AUTO"; b.radius = radii[i] if radii else 1
    if m: c.materials.append(m)
    return link(bpy.data.objects.new(name, c), parent)

# ------------------------------------------------------------ SDF sculpt
class Sculpt:
    def __init__(s, lo, hi, vox):
        s.lo = np.array(lo, float); s.vox = vox; n = np.ceil((np.array(hi)-s.lo)/vox).astype(int)+1
        s.X, s.Y, s.Z = [a.astype(np.float32) for a in np.meshgrid(*[s.lo[i]+np.arange(n[i])*vox for i in range(3)], indexing="ij")]
        s.d = np.full(s.X.shape, 9., np.float32)
    def _p(s, c, rot):
        P = np.stack([s.X-c[0], s.Y-c[1], s.Z-c[2]], -1)
        if rot: P = P @ np.array(Euler(rot).to_matrix(), np.float32)
        return P
    def ell(s, c, r, rot=None):
        P = s._p(c, rot); r = np.array(r, np.float32); k0 = np.linalg.norm(P/r, axis=-1); k1 = np.linalg.norm(P/(r*r), axis=-1)+1e-6; return k0*(k0-1)/k1
    def cap(s, a, b, ra, rb=None):
        rb = ra if rb is None else rb; a = np.array(a, np.float32); b = np.array(b, np.float32); ab = b-a; P = s._p(a, None)
        t = np.clip((P@ab)/max(1e-9,(ab@ab)), 0, 1); return np.linalg.norm(P-t[...,None]*ab, axis=-1)-(ra+(rb-ra)*t)
    def box(s, c, h, r=.02, rot=None):
        q = np.abs(s._p(c, rot))-(np.array(h, np.float32)-r); return np.linalg.norm(np.maximum(q,0), axis=-1)+np.minimum(q.max(-1),0)-r
    def add(s, e, k=.02): h = np.clip(.5+.5*(s.d-e)/k,0,1); s.d = s.d*(1-h)+e*h-k*h*(1-h); return s
    def sub(s, e, k=.02): h = np.clip(.5-.5*(s.d+e)/k,0,1); s.d = s.d*(1-h)-e*h+k*h*(1-h); return s
    def mesh(s, name, m=None, parent=None, color=None):
        g = openvdb.FloatGrid(1.); g.copyFromArray(s.d.astype(np.float32)); r = g.convertToPolygons(isovalue=0.); p = r[0]; q = next(a for a in r[1:] if np.asarray(a).ndim == 2 and np.asarray(a).shape[1] == 4)
        p = np.asarray(p)*s.vox+s.lo; q = np.asarray(q)
        return meshobj(name, p, q, m, parent, True, color(p) if color else None)
def verts(o): a = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get("co", a); return a.reshape(-1,3)
def gauss(p, c, r): return np.exp(-(((p-np.array(c))/np.array(r))**2).sum(1))
def mixc(c, t, w): w = np.clip(w,0,1)[:,None]; return c*(1-w)+np.array(t)*w
def key(o, name, off):
    if not o.data.shape_keys: o.shape_key_add(name="Basis")
    k = o.shape_key_add(name=name); k.data.foreach_set("co", (verts(o)+off).astype(np.float32).ravel()); return k

# ------------------------------------------------------------ rig: joints in rest pose, distance-based weights, IK to empties
class Rig:
    def __init__(s, name, J, root):
        s.J = {k: Vector(v) for k,v in J.items()}; s.name = name
        arm = bpy.data.armatures.new(name); o = s.o = link(bpy.data.objects.new(name, arm), root); o.hide_render = True
        bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode="EDIT"); E = arm.edit_bones; j = s.J
        def B(n, a, b, par=None, con=False):
            e = E.new(n); e.head = j[a] if isinstance(a,str) else a; e.tail = j[b] if isinstance(b,str) else b
            if par: e.parent = E[par]; e.use_connect = con
        B("hips","hips","waist"); B("spine","waist","chest","hips",True); B("chest","chest","neck","spine",True); B("head","neck","top","chest",True)
        for S in "LR":
            B("ua"+S,"sh"+S,"el"+S,"chest"); B("fa"+S,"el"+S,"wr"+S,"ua"+S,True); B("ha"+S,"wr"+S,"ha"+S,"fa"+S,True)
            B("th"+S,"hp"+S,"kn"+S,"hips"); B("sn"+S,"kn"+S,"an"+S,"th"+S,True); B("ft"+S,"an"+S,"to"+S,"sn"+S,True)
        for e in E: e.roll = 0
        s.seg = {e.name:(np.array(e.head),np.array(e.tail)) for e in E}
        bpy.ops.object.mode_set(mode="OBJECT"); s.hand = {}; s.foot = {}
        for S in "LR":
            for d,bn,jt,pl,tip in ((s.hand,"fa"+S,"wr"+S,"el"+S,"ha"+S),(s.foot,"sn"+S,"an"+S,"kn"+S,"ft"+S)):
                t = empty(f"{name}_{bn}_t", s.J[jt], root); arm_ = d is s.hand
                p = empty(f"{name}_{bn}_p", s.J[pl]+(V(.55 if S=="L" else -.55,.55,-1.1) if arm_ else V(0,-1.2,0)), root)
                c = o.pose.bones[bn].constraints.new("IK"); c.target = t; c.pole_target = p; c.chain_count = 2; c.use_stretch = False
                s._cal(c, t, p, bn, S, arm_)
                if not arm_:                              # feet stay flat with their target; hands follow the forearm (rotate the bone)
                    r = o.pose.bones[tip].constraints.new("COPY_ROTATION"); h = empty(f"{name}_{tip}_r", (0,0,0), t); h.matrix_local = o.data.bones[tip].matrix_local.to_3x3().to_4x4(); r.target = h
                d[S] = (t, p)
        for pb in o.pose.bones: pb.rotation_mode = "XYZ"
    def _cal(s, c, t, p, bn, S, arm_):
        """find the pole angle that really bends the joint toward the pole (test on a bent pose)"""
        r0 = t.location.copy(); t.location = r0+(V(.0,-.22,.28) if arm_ else V(0,-.05,.25)); best = (9,0)
        for i in range(24):
            c.pole_angle = -math.pi+i*math.pi/12; bpy.context.view_layer.update(); e = s.o.pose.bones[bn].head; D = (e-p.location).length
            if D < best[0]: best = (D, c.pole_angle)
        c.pole_angle = best[1]; t.location = r0
    def _pole(s, bn, p):
        b = s.o.data.bones[bn].parent; d = (b.tail_local-b.head_local); tip = s.o.data.bones[bn].tail_local
        n = (tip-b.head_local).cross(p.location-b.head_local); pr = n.cross(d); x = b.matrix_local.to_3x3() @ V(1,0,0)
        a = x.angle(pr); return -a if x.cross(pr).dot(d) < 0 else a
    def skin(s, o, bones, pw=5):
        p = verts(o); D = []
        for b in bones:
            a, e = s.seg[b]; ab = e-a; t = np.clip(((p-a)@ab)/(ab@ab),0,1); D.append(np.linalg.norm(p-a-t[:,None]*ab, axis=1)+.004)
        W = 1/np.array(D)**pw; W /= W.sum(0)
        for b,w in zip(bones, W):
            g = o.vertex_groups.new(name=b); q = np.round(w*20).astype(int)
            for lv in range(1,21):
                ix = np.nonzero(q==lv)[0]
                if len(ix): g.add(ix.tolist(), lv/20, "REPLACE")
        m = o.modifiers.new("arm","ARMATURE"); m.object = s.o; o.parent = s.o; return o
    def attach(s, o, bone):                               # rigid attach, o modelled in rest-pose coordinates
        o.parent = s.o; o.parent_type = "BONE"; o.parent_bone = bone; b = s.o.data.bones[bone]
        o.matrix_parent_inverse = (b.matrix_local @ Matrix.Translation((0,b.length,0))).inverted(); return o
    def b(s, n): return s.o.pose.bones[n]
def k(o, path, f, val, i=-1, interp=None):
    """key o.path = val at frame f"""
    if i >= 0: getattr(o, path)[i] = val
    else: setattr(o, path, val)
    o.keyframe_insert(path, index=i, frame=f)
def wig(o, path, i, f0, f1, base, amp, per, ph=0, step=2):
    for f in range(f0, f1+1, step): k(o, path, f, base+amp*math.sin((f-f0)/per*math.tau+ph), i)
