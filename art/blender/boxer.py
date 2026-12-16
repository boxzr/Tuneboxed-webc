"""Lanky TuneBoxed boxers: note head, long limbs, flat cel colour, ink line.
Kits use the game's own loadout options (src/fight3d/loadout.ts). Face -Y, feet on z=0, about 5.6 tall."""
from lib import *
def lin(h): return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/255/12.92 for i in (1,3,5))
SKIN = ['#fd8a0c','#0f9bfa','#f4efe6','#ef4444','#22c55e','#a855f7']; FLAG = ['#fd8a0c','#0f9bfa','#111827','#f8fafc','#eab308','#7c3aed']
CLOTH = ['#1d4ed8','#ea580c','#b91c1c','#15803d','#7c3aed','#0f172a','#f8fafc','#eab308']; INK = "#0a0d1c"
BLUE = dict(skin=SKIN[1],flag=SKIN[1],trunks=CLOTH[5],gloves=CLOTH[0],boots=CLOTH[6],hair="buzz",body="light"); ORANGE = dict(skin=SKIN[0],flag=SKIN[0],trunks=CLOTH[5],gloves=CLOTH[1],boots=CLOTH[6],hair="long",body="light")
def kit(s,f,t,g,b,h="buzz",w="light"): return dict(skin=SKIN[s],flag=FLAG[f],trunks=CLOTH[t],gloves=CLOTH[g],boots=CLOTH[b],hair=h,body=w)
_m = {}; LINE = .020; ALL = []
def ink():
    if "ink" not in _m:
        m = _m["ink"] = bpy.data.materials.new("ink"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (*lin(INK),1); o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0],o.inputs[0]); m.use_backface_culling = True; m.use_backface_culling_shadow = True
    return _m["ink"]
def flat(h, k=1.):
    n = "f"+h
    if n not in _m:
        m = _m[n] = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (*lin(h),1); o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0],o.inputs[0])
    return _m[n]
def toon(h, spec=False, sh=None):
    """two flat tones (lit / shade) split by the light, optional hard glint"""
    n = "t"+h+str(spec)
    if n not in _m:
        m = _m[n] = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new; c = lin(h); lum = sum(c)/3
        d = N("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (1,1,1,1); s = N("ShaderNodeShaderToRGB"); r = N("ShaderNodeValToRGB"); r.color_ramp.interpolation = "CONSTANT"; r.color_ramp.elements[0].color = (0,0,0,1); r.color_ramp.elements[1].position = .42; r.color_ramp.elements[1].color = (1,1,1,1)
        x = N("ShaderNodeMix"); x.data_type = "RGBA"; A = [i for i in x.inputs if i.type == "RGBA"]; k_ = (.36,.36,.50) if lum > .02 else (.4,.4,.5); A[0].default_value = (*[a*b+(.004 if lum<.02 else 0) for a,b in zip(c,k_)],1); A[1].default_value = (*(c if lum > .02 else [a*1.9+.006 for a in c]),1)
        L(d.outputs[0],s.inputs[0]); L(s.outputs[0],r.inputs[0]); L(r.outputs[0],x.inputs[0]); col = next(o for o in x.outputs if o.type == "RGBA")
        if spec:
            g = N("ShaderNodeBsdfAnisotropic") if False else N("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value = .32; s2 = N("ShaderNodeShaderToRGB"); r2 = N("ShaderNodeValToRGB"); r2.color_ramp.interpolation = "CONSTANT"; r2.color_ramp.elements[0].color = (0,0,0,1); r2.color_ramp.elements[1].position = .75; r2.color_ramp.elements[1].color = (1,1,1,1); y = N("ShaderNodeMix"); y.data_type = "RGBA"; B = [i for i in y.inputs if i.type == "RGBA"]; B[1].default_value = (*[min(1,a*.55+.45) for a in c],1)
            L(g.outputs[0],s2.inputs[0]); L(s2.outputs[0],r2.inputs[0]); L(r2.outputs[0],y.inputs[0]); L(col,B[0]); col = next(o for o in y.outputs if o.type == "RGBA")
        e = N("ShaderNodeEmission"); o = N("ShaderNodeOutputMaterial"); L(col,e.inputs[0]); L(e.outputs[0],o.inputs[0])
    return _m[n]
def line(o, w=None):
    """ink outline: an inflated, inside-out copy"""
    me = o.data
    while len(me.materials) < 1: me.materials.append(None)
    me.materials.append(ink()); s = o.modifiers.new("ink","SOLIDIFY"); s.thickness = w or LINE; s.offset = 1; s.use_flip_normals = True; s.use_rim = False; s.material_offset = len(me.materials)-1; return o
def tb(pts, r, m, p=None, radii=None, w=None, res=10): o = tube("t",pts,r,m,p,radii,res=res); return line(o,w)
def sc(sk, m, p, w=None): return line(sk.mesh("s",m,p),w)
# ---- face, drawn on a unit ball that the head empty squashes
def on(x,z,off=.012): d = min(.97,math.hypot(x,z)); return V(x,-math.sqrt(1-d*d),z)*(1+off)
def patch(h, cx, cz, fn, m, off=.012, rings=8, n=48, zmax=None):
    v=[];f=[]
    for r in range(rings+1):
        for i in range(n):
            x,z = fn(i/n*math.tau); x=cx+x*r/rings; z=cz+z*r/rings
            if zmax is not None: z = min(z,zmax(x))
            v.append(on(x,z,off))
    for r in range(rings): f += [(r*n+i,r*n+(i+1)%n,(r+1)*n+(i+1)%n,(r+1)*n+i) for i in range(n)]
    return meshobj("p",v,f,m,h,True)
def stroke(h, pts, r, off=.02, radii=None, m=None): return tube("ln",[on(x,z,off) for x,z in pts],r,m or flat(INK),h,radii,res=6)
def ell(a,b,t=0): return lambda q:(a*math.cos(q)*math.cos(t)-b*math.sin(q)*math.sin(t), a*math.cos(q)*math.sin(t)+b*math.sin(q)*math.cos(t))
def face(h, kind):
    K,W = flat(INK),flat("#ffffff"); red = flat("#8c1424"); tg = flat("#f0606a"); a = {}
    if kind in ("cool","mad","grin","side"):
        for g in (1,-1):
            tilt = {"mad":-.55,"cool":-.12,"grin":.0,"side":-.12}[kind]*g; lid = {"mad":.20,"cool":.17,"grin":.30,"side":.17}[kind]; cx,cz = .33*g,.10
            L_ = lambda x,cx=cx,cz=cz,t=tilt,l=lid: cz+l-(.0)-(x-cx)*t*-1*-1
            patch(h,cx,cz,ell(.235,.285),K,.010,zmax=lambda x,L_=L_:L_(x)+.03); patch(h,cx,cz,ell(.20,.25),W,.018,zmax=L_); dx = .07 if kind!="mad" else -.06*g
            patch(h,cx+dx,cz-.02,ell(.095,.135),K,.026,zmax=L_); patch(h,cx+dx+.035,cz+.04,ell(.03,.035),W,.034,n=20,rings=4)
            stroke(h,[(cx-.25,L_(cx-.25)+.0),(cx,L_(cx)+.02),(cx+.25,L_(cx+.25))],.045 if kind=="mad" else .030,.03,[.7,1,.8]); b = .16 if kind!="mad" else .13
            stroke(h,[(cx-.22,L_(cx-.22)+b),(cx+.02*g,L_(cx)+b+.05),(cx+.22,L_(cx+.22)+b)],.055,.02,[.55,1,.8])
    if kind in ("ouch","ko"):
        for g in (1,-1):
            if kind=="ouch": stroke(h,[(.54*g,.26),(.22*g,.10),(.54*g,-.06)],.05)
            else: [stroke(h,[(.34*g-.16,.10-.17*s),(.34*g+.16,.10+.17*s)],.048) for s in (1,-1)]
            stroke(h,[(.18*g,.40),(.36*g,.46),(.54*g,.36)],.05,.02,[.6,1,.6])
    if kind=="joy": [(stroke(h,[(.14*g,.06),(.34*g,.26),(.54*g,.06)],.05), stroke(h,[(.18*g,.46),(.36*g,.54),(.54*g,.46)],.05,.02,[.6,1,.6])) for g in (1,-1)]
    if kind in ("cool","side"): stroke(h,[(-.16,-.40),(.08,-.43),(.30,-.34),(.36,-.26)],.036,.02,[.6,1,1,.5])
    if kind=="mad": patch(h,.02,-.42,ell(.27,.115,.05),K,.012); patch(h,.02,-.42,ell(.235,.08,.05),W,.02); stroke(h,[(-.21,-.43),(.25,-.41)],.013,.024); [stroke(h,[(x,-.35),(x,-.49)],.011,.024) for x in (-.10,.02,.14)]
    if kind in ("grin","joy"):
        s = 1.15 if kind=="joy" else 1.; D = lambda a,b:(lambda q:(a*math.cos(q),(b if math.sin(q)<0 else b*.14)*math.sin(q)+.10*b*math.cos(q)**2)); patch(h,.03,-.32,D(.33*s,.30*s),K,.010); patch(h,.03,-.325,D(.285*s,.25*s),red,.018); patch(h,.03,-.36,D(.24*s,.02),W,.024); patch(h,.03,-.50*s**.4,ell(.14*s,.06),tg,.024)
    if kind=="ouch": patch(h,.04,-.40,ell(.22,.19,.2),K,.010); patch(h,.04,-.40,ell(.175,.145,.2),red,.018); patch(h,.04,-.31,ell(.12,.035,.2),W,.024)
    if kind=="ko": stroke(h,[(-.26,-.38),(-.10,-.30),(.06,-.40),(.22,-.32),(.32,-.38)],.034); patch(h,.22,-.47,ell(.09,.14,-.2),K,.016); patch(h,.22,-.47,ell(.06,.105,-.2),tg,.024)
WT = dict(light=(1.,1.),mid=(1.22,1.14),heavy=(1.52,1.30))          # limb thickness, chest width
class Boxer:
    """pose() places pelvis, chest, head, hands and feet; limbs follow with two-bone joints."""
    def __init__(s, k, mood="cool", loc=(0,0,0), rz=0, flip=1, scale=1., tint=True):
        s.k = k; w,cw = WT[k["body"]]; s.w = w; s.cw = cw; s.root = empty("bx",loc); s.root.rotation_euler.z = rz; s.root.scale = (scale,)*3; R = s.root; sk = toon(k["skin"]); tr = toon(k["trunks"]); gl = toon(k["gloves"],True); bt = toon(k["boots"]); wh = toon("#f8fafc"); s.mats = dict(skin=sk,flag=toon(k["flag"]) if k["hair"]!="none" else sk,trunks=tr,gloves=gl,boots=bt); fl = s.mats["flag"]
        s.pel = empty("pel",(0,0,2.1),R); s.ch = empty("ch",(0,0,2.45),R); s.hd = empty("hd",(0,0,3.72),R); ALL.append(s)
        q = Sculpt((-1.0,-.6,-.5),(1.0,.6,1.0),.022); q.add(q.ell((0,0,.42),(.46*cw,.25*w**.5,.30)),.02); q.add(q.ell((0,0,.02),(.30*cw,.20*w**.5,.42)),.16); [q.add(q.ell((.45*cw*g,.0,.56),(.17*w**.4,.16*w**.4,.16)),.10) for g in (1,-1)]; q.add(q.cap((0,0,.6),(0,-.02,.95),.13*w**.6,.12*w**.6),.10); sc(q,sk,s.ch)
        for g in (1,-1): tube("pec",[(.05*g,-.245*w**.5-.012,.34),(.20*g*cw,-.235*w**.5-.012,.28),(.37*g*cw,-.165*w**.5-.02,.36)],.012,flat(INK),s.ch,[.5,1,.3])
        # trunks: waistband, loose legs with side stripe
        q = Sculpt((-1.1,-.75,-1.1),(1.1,.75,.5),.024); q.add(q.ell((0,0,-.02),(.37*cw,.27*w**.5,.28)),.02); q.add(q.box((0,0,.16),(.29*cw,.16*w**.5,.06),.08),.1); s.tr = sc(q,tr,s.pel); line(prim("cylinder",(0,0,.20),(.365*cw,.265*w**.5,1),m=wh,parent=s.pel,bevel=.03,radius=1,depth=.19,vertices=64))
        s.leg={}; s.foot={}; s.arm={}; s.gl={}
        for S,g in (("L",1),("R",-1)):
            s.leg[S] = [tb([(0,0,0)]*3,.115*w,sk,R,[1.25,.95,1.0]), tb([(0,0,0)]*3,.31*w**.45,tr,R,[.78,.98,1.12]), tube("str",[(0,0,0)]*3,.05,wh,R,res=8)]
            f = empty("ft",(.35*g,0,0),R); s.foot[S]=f; q = Sculpt((-.4,-.85,-.05),(.4,.45,1.0),.02); q.add(q.cap((0,.05,.22),(0,.06,.80),.16*w**.4,.165*w**.4),.02); q.add(q.ell((0,-.24,.17),(.19,.36,.17)),.10); q.sub(q.box((0,0,-.30),(2,2,.34),.005),.02); sc(q,bt,f); q = Sculpt((-.4,-.85,-.05),(.4,.45,.2),.02); q.add(q.ell((0,-.15,.06),(.215,.50,.12)),.01); q.sub(q.box((0,0,-.30),(2,2,.30),.005),.01); q.sub(q.box((0,0,.45),(2,2,.35),.005),.01); sc(q,wh if k["boots"]!="#f8fafc" else toon("#c9d3e6"),f)
            lc = flat(k["lace"]) if "lace" in k else flat(INK) if k["boots"] in ("#f8fafc","#eab308") else flat("#f8fafc")
            for z,y in ((.34,-.155),(.46,-.125),(.58,-.115),(.70,-.112)): tube("lc",[(-.09,y*w**.3+.02,z),(0,y*w**.3-.012,z-.03),(.09,y*w**.3+.02,z)],.016,lc,f)
            s.arm[S] = tb([(0,0,0)]*3,.105*w,sk,R,[1.1,1.0,.85]); G = empty("gl",(g,-1,3),R); s.gl[S]=G       # glove: palm forward -Y, cuff +Y
            q = Sculpt((-.6,-.7,-.6),(.6,.7,.6),.02); q.add(q.ell((0,-.06,.02),(.31,.36,.29)),.02); q.add(q.cap((0,.10,0),(0,.36,0),.21,.18),.10); q.add(q.ell((0,-.20,-.13),(.28,.22,.17)),.10); q.add(q.cap((-.24*g,.02,.10),(-.21*g,-.26,.12),.10,.09),.03); q.sub(q.cap((-.4,-.34,-.06),(.4,-.34,-.06),.018),.05); sc(q,gl,G); line(prim("cylinder",(0,.44,0),(1,1,1),(math.pi/2,0,0),wh if k["gloves"]!="#f8fafc" else toon("#c9d3e6"),G,.03,radius=.195,depth=.15,vertices=40))
        # head: a tilted notehead with a thin stem and a swept flag
        s.hd.scale = (.64,.58,.545); line(prim("uv_sphere",(0,0,0),(1,1,1),m=sk,parent=s.hd,segments=96,ring_count=64,radius=1.),.032); face(s.hd,mood); s.note = n = empty("nt",(0,0,0),R); s.mood = mood
        st = dict(mohawk=1.95,fade=1.0).get(k["hair"],1.45); ln = dict(long=1.25,fade=.62).get(k["hair"],.88); x0 = -.46*flip
        tb([(x0,.06,.18),(x0,.06,.30+st*.5),(x0,.06,.32+st)],.075,fl,n)
        for i in range(2 if k["hair"]=="afro" else 1):
            z = .32+st-i*.46; q = Sculpt((-1.2,-.25,-1.6),(1.9,.35,.3),.022)
            P = [(x0,.06,0),(x0+.20*flip,.06,-.22),(x0+.62*flip*ln,.06,-.42*ln-.05),(x0+.80*flip*ln,.06,-.80*ln),(x0+.62*flip*ln,.06,-1.12*ln)]; B = [np.array(P[0])*(1-t)**4+4*np.array(P[1])*t*(1-t)**3+6*np.array(P[2])*t*t*(1-t)**2+4*np.array(P[3])*t**3*(1-t)+np.array(P[4])*t**4 for t in np.linspace(0,1,40)]
            for (a,b,t) in zip(B,B[1:],np.linspace(0,1,39)): r = lambda t:.135*(1-t)**.7+.022; q.add(q.cap(tuple(a),tuple(b),r(t),r(min(1,t+.026))),.03)
            o = sc(q,fl,n); o.location.z = z
        s.pose()
    def jnt(s, a, b, l1, l2, pole):
        d = b-a; L = min(d.length,l1+l2-.002); u = d.normalized(); c = (l1*l1+L*L-l2*l2)/(2*l1*L); p = pole-u*pole.dot(u); p.normalize(); return a+u*(c*l1)+p*(l1*math.sqrt(max(0,1-c*c))), a+u*L
    def pose(s, hip=(0,0,2.08), chest=(0,0,0), twist=0, lean=(0,0), head=(0,0,0), L=(.42,-.82,3.15), R=(-.40,-.80,3.2), Lr=(0,0,0), Rr=(0,0,0), fL=(.42,-.25,0), fR=(-.42,.25,0), fLr=.25, fRr=-.35, eL=None, eR=None, hr=(0,0,0), off=(0,0,0), hs=1., f=None):
        """hip: pelvis centre. chest: extra offset. lean: (forward, sideways). L/R: glove centres in body space."""
        H = V(*hip); s.pel.location = H; s.pel.rotation_euler = (lean[0]*.3,lean[1]*.4,twist*.4); s.ch.location = H+V(*chest)+V(0,0,.36); s.ch.rotation_euler = (lean[0],lean[1],twist); M = s.ch.rotation_euler.to_matrix(); C = s.ch.location
        s.hd.location = C+M@V(0,-.05,1.36)+V(*head); s.hd.rotation_euler = (hr[0],hr[1],hr[2]); s.note.location = s.hd.location; s.note.rotation_euler = s.hd.rotation_euler; keys = [(o,p) for o in (s.pel,s.ch,s.hd,s.note) for p in ("location","rotation_euler")]
        for S,g,T,r,e in (("L",1,L,Lr,eL),("R",-1,R,Rr,eR)):
            sh = C+M@V(.46*g*s.cw,0,.56); T = V(*T); ro = Euler(r); G = s.gl[S]; G.location = T; G.rotation_euler = r; G.scale = (hs,)*3; wr = T+ro.to_matrix()@V(0,.46*hs,0); el,wr2 = s.jnt(sh,wr,.78,.78,V(*(e or (.7*g,.5,-1.)))); T2 = T+(wr2-wr); G.location = T2; s.setp(s.arm[S],(sh,el,wr2),f); keys += [(G,"location"),(G,"rotation_euler"),(G,"scale")]
        for S,g,F,rz in (("L",1,fL,fLr),("R",-1,fR,fRr)):
            F = V(*F); ft = s.foot[S]; ft.location = F; ft.rotation_euler = (0,0,rz); a = H+V(.20*g*s.cw,0,-.10); b = F+V(0,.05,.72); kn,b2 = s.jnt(a,b,.74,.70,V(.35*g+math.sin(rz)*.8,-1,0)); lg,sh_,sp = s.leg[S]; s.setp(lg,(a,kn,b2),f); u = (kn-a); e = a+u*.96; s.setp(sh_,(a+V(0,0,.02),a+u*.5,e),f); n = V(1.*g,-.15,0); n = (n-u.normalized()*n.dot(u.normalized())).normalized(); rr = .31*s.w**.45; s.setp(sp,(a+n*rr*.88,a+u*.5+n*rr*1.06,e+n*rr*1.16),f); keys += [(ft,"location"),(ft,"rotation_euler")]
        if f is not None: [o.keyframe_insert(p,frame=f) for o,p in keys]
        return s
    def setp(s, o, pts, f=None):
        """Handles are set by hand: automatic ones are not recalculated between keyframes, which kinks the limb."""
        P = o.data.splines[0].bezier_points; p = [V(*q) for q in pts]
        for i,b in enumerate(P):
            t = (p[min(i+1,2)]-p[max(i-1,0)]); t = t/3 if i in (0,2) else t.normalized(); b.handle_left_type = b.handle_right_type = "FREE"
            a,c = (t,t) if i in (0,2) else (t*(p[1]-p[0]).length/3,t*(p[2]-p[1]).length/3); b.co = p[i]; b.handle_left = p[i]-a; b.handle_right = p[i]+c
            if f is not None: [b.keyframe_insert(x,frame=f) for x in ("co","handle_left","handle_right")]
# ---- scene
def sun(frm=(-4.5,-9,8), e=3.6): l = bpy.data.lights.new("s","SUN"); l.energy = e; l.angle = .0; o = link(bpy.data.objects.new("s",l)); o.rotation_euler = (-V(*frm)).to_track_quat('-Z','Y').to_euler(); return o
def cam(p, t, lens=50, ortho=0):
    c = bpy.data.cameras.new("c"); c.lens = lens; o = link(bpy.data.objects.new("c",c)); o.location = p; o.rotation_euler = (V(*t)-V(*p)).to_track_quat("-Z","Y").to_euler(); bpy.context.scene.camera = o
    if ortho: c.type = "ORTHO"; c.ortho_scale = ortho
    return o
def setup(w, h, transparent=True, samples=24):
    S = bpy.context.scene; r = S.render; r.resolution_x, r.resolution_y = w,h; r.film_transparent = transparent; r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA" if transparent else "RGB"
    for e in ("BLENDER_EEVEE","BLENDER_EEVEE_NEXT"):
        try: r.engine = e; break
        except TypeError: pass
    S.eevee.taa_render_samples = samples; S.view_settings.view_transform = "Standard"; S.render.fps = 24; wd = bpy.data.worlds.new("w"); S.world = wd; wd.use_nodes = True; next(n for n in wd.node_tree.nodes if n.type=="BACKGROUND").inputs[0].default_value = (0,0,0,1); return S

def box(p, d, h, par=None, r=.06, w=None, rot=(0,0,0)): return line(prim("cube",p,d,rot,m=toon(h),parent=par,bevel=r,size=1),w)
def burst(p, r, h, n=11, inner=.55, rot=0, par=None, depth=.06, w=.045):
    v=[]
    for y in (-depth,depth): v += [((r if i%2==0 else r*inner)*math.sin(i/n/2*math.tau),y,(r if i%2==0 else r*inner)*math.cos(i/n/2*math.tau)) for i in range(2*n)]
    k_=2*n; f=[tuple(range(k_)),tuple(range(2*k_-1,k_-1,-1))]+[(i,i+k_,(i+1)%k_+k_,(i+1)%k_) for i in range(k_)]; o = meshobj("star",v,f,flat(h),par,False); o.location = p; o.rotation_euler.y = rot; bpy.context.view_layer.update()
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(o.data); b.free(); return line(o,w)
def drop(p, s, a):
    q = Sculpt((-.3,-.3,-.35),(.3,.3,.6),.02); q.add(q.ell((0,0,0),(.17,.17,.17)),.01); q.add(q.cap((0,0,.05),(0,0,.46),.13,.02),.05); o = sc(q,toon("#bfe6ff"),None); o.location = p; o.scale = (s,)*3; o.rotation_euler = (0,a,0); return o
def text(t, size, h, p, rot=(math.pi/2,0,0), par=None):
    c = bpy.data.curves.new("t","FONT"); c.body = t; c.size = size; c.extrude = .01; c.align_x = c.align_y = "CENTER"; c.font = bpy.data.fonts.load("C:/Windows/Fonts/ariblk.ttf",check_existing=True); c.materials.append(flat(h)); o = link(bpy.data.objects.new("t",c),par); o.location = p; o.rotation_euler = rot; return o
def disc(x, y, rx, ry, h): return prim("cylinder",(x,y,.004),(rx,ry,.002),m=flat(h),radius=1,depth=1,vertices=64)
def dupglove(b, S, p, r, sc_=1.):
    e = empty("dg",p); e.rotation_euler = r; e.scale = (sc_,)*3
    for c in b.gl[S].children: n = c.copy(); bpy.context.collection.objects.link(n); n.parent = e
    return e
