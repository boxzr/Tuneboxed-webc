"""blender -b -P shots.py -- NAME...      -> out/NAME.png, out/hero/####.png, out/kit/*.png"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy; import boxer; from boxer import *
A = sys.argv[sys.argv.index("--")+1:]; OUT = os.path.join(HERE,"out"); [os.makedirs(OUT+"/"+d,exist_ok=True) for d in ("hero","herom","kit")]
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True); boxer._m.clear(); boxer.ALL.clear()
def out(S, n): S.render.filepath = os.path.join(OUT,n+".png"); bpy.ops.render.render(write_still=True); print("SHOT",n,flush=True)
RED,GRN,PUR,WHT = kit(3,2,7,5,6,"mohawk"),kit(4,3,4,6,2,"fade","mid"),kit(5,4,6,7,5,"afro"),kit(2,5,2,4,5,"buzz","heavy")
UP = dict(L=(.72,-.25,4.75),R=(-.72,-.25,4.85),Lr=(-1.35,0,.1),Rr=(-1.35,0,-.1),eL=(1,.1,-.3),eR=(-1,.1,-.3))
PT = dict(L=(.62,-.55,4.35),Lr=(-1.2,0,.2),eL=(1,.2,-.6))
def smooth(t): return t*t*(3-2*t)
def curve(f, K):
    for (f0,v0),(f1,v1) in zip(K,K[1:]):
        if f0 <= f <= f1: return v0+(v1-v0)*smooth((f-f0)/(f1-f0))
def hero(mobile=False, still=None):
    N = 48; S = setup(1600,900,False,32); sx = 3.0; cols = (("#0058d6","#0049b8","#00368c"),("#ff7a00","#ec6500","#bd4c00"))
    for (w,fl,sh),x0,x1 in ((cols[0],-60,sx),(cols[1],sx,60)):
        k_ = .16; meshobj("w",[(x0+(0 if abs(x0)>50 else -7*k_),7,-1),(x1+(0 if abs(x1)>50 else -7*k_),7,-1),(x1+(0 if abs(x1)>50 else -7*k_),7,40),(x0+(0 if abs(x0)>50 else -7*k_),7,40)],[(0,1,2,3)],flat(w)); meshobj("f",[(x0+(0 if abs(x0)>50 else 30*k_),-30,0),(x1+(0 if abs(x1)>50 else 30*k_),-30,0),(x1+(0 if abs(x1)>50 else -7*k_),7,0),(x0+(0 if abs(x0)>50 else -7*k_),7,0)],[(0,1,2,3)],flat(fl))
    for z in (1.1,2.1,3.1): tb([(-1.1,3.6,z),(4.5,3.6,z-.04),(10.4,3.6,z)],.06,toon("#f8fafc"),w=.03); tb([(10.4,3.6,z),(12,1,z),(14,-4,z)],.06,toon("#f8fafc"),w=.03)
    for x,c in ((-1.1,"#ea580c"),(10.4,"#1d4ed8")): box((x,3.75,1.9),(.22,.22,3.9),"#1f2740",w=.035); [box((x,3.5,z),(.5,.3,.56),c,r=.1,w=.035) for z in (1.1,2.1,3.1)]
    crowd = []; KS = (RED,GRN,WHT,PUR,RED,WHT,GRN,PUR); rng = random.Random(3)
    for i,k in enumerate(KS):
        k = dict(k); k["gloves"] = CLOTH[(i*3+1)%8]; b = Boxer(k,("joy","grin","joy","cool")[i%4],(.1+i*1.34,5.2+.5*(i%2),-.5),-.05*(i-3),1 if i%2 else -1,.78); crowd.append((b,rng.uniform(0,6.28),i))
    for b,ph,i in crowd:
        for f in range(0,N+1,4): c = abs(math.sin(f/N*math.tau+ph)); b.pose(**{**UP,"L":(.72+.1*c,-.25,4.2+.5*c),"R":(-.72-.1*c,-.25,4.65-.4*c)},hip=(0,0,2.05+.06*c),f=f)
    a = Boxer(ORANGE,"mad",(1.15,0,0),1.12); b = Boxer(BLUE,"cool",(4.55,.1,0),-.92,-1); fa = empty("fa",(0,0,0),b.hd); hs = [o for o in b.hd.children if o.name.startswith(("p","ln"))]; face(fa,"ouch")
    for o,on_ in [(o,True) for o in hs]+[(o,False) for o in fa.children]:
        for f,v in ((0,not on_),(13,on_),(34,not on_)): o.hide_render = v; o.keyframe_insert("hide_render",frame=f)
    bpy.context.view_layer.update(); loc = lambda o,p: tuple(o.root.matrix_world.inverted() @ V(*p)); hitp = loc(a,(3.55,-.28,3.62)); lnw = a.root.matrix_world.to_3x3().inverted() @ V(1,0,0); lb = b.root.matrix_world.to_3x3().inverted() @ V(1,0,0)
    JAB = [(0,0),(8,-.30),(12,1),(17,.95),(29,0),(48,0)]; HIT = [(0,0),(11,0),(15,1),(23,.5),(34,-.08),(42,0),(48,0)]; G0 = V(-.42,-.86,3.20); mix = lambda p,q,t: tuple(V(*p).lerp(V(*q),t))
    st = burst((0,0,0),1.75,"#ffd21f",12,.55); st2 = burst((0,0,0),1.15,"#ffffff",10,.5,w=.03); ds = [drop((0,0,0),1,0) for _ in range(4)]; sa = disc(0,0,1,.5,cols[0][2]); sb = disc(0,0,1,.5,cols[1][2])
    for f in range(N+1):
        j,h = curve(f,JAB),curve(f,HIT); p = max(0,j); br = .04*math.sin(f/N*math.tau*2); hp = V(0,0,2.04+br)+lnw*(.42*p-.10*max(0,-j))-V(0,0,.10*p)
        a.pose(hip=tuple(hp),twist=.18-.75*j if j>0 else .18-.5*j,lean=(.14+.16*p,0),head=(0,0,-.02),hr=(.04,0,.10+.1*p),R=mix(G0+lnw*-.25*max(0,-j)+V(0,0,br),hitp,p),Rr=(.06,0,math.atan2(lnw.x,-lnw.y)*p),L=(.50,-.72,3.32+br),Lr=(.1,0,-.25),fL=(.62,-.62,0),fR=(-.48,.55,0),fLr=.1,fRr=-.5,hs=1.08,f=f)
        bp = lb*(.42*h); b.pose(hip=tuple(V(0,0,2.06-br-.05*h)+bp),lean=(.10-.34*h,-.16*h),twist=-.2+.45*h,head=tuple(lb*(.30*h)+V(0,0,.0)),hr=(-.22*h,-.34*h,.15*h),L=mix((.46,-.82,3.12-br),(1.30,-.10,3.15),max(0,h)),R=mix((-.46,-.80,3.02-br),(-1.15,-.15,2.9),max(0,h)),Lr=(0,0,-.4*h),Rr=(0,0,.5*h),fL=(.5,.35,0),fR=(-.5,-.5,.12*max(0,h)),fLr=.5,fRr=-.1,hs=1.05,f=f)
        z = curve(f,[(0,0),(11,0),(13,1.15),(17,1),(22,0),(48,0)])
        for o,q,y in ((st,.2,1.5),(st2,.5,1.3)): o.location = (3.75,y,4.05); o.scale = (z,)*3; o.rotation_euler = (0,q+.02*f,.05); [o.keyframe_insert(x,frame=f) for x in ("location","rotation_euler","scale")]
        for i,o in enumerate(ds): t = max(0,min(1,(f-12)/17)); an = (.5,.95,1.4,-.3)[i]; o.location = (5.0+(.95+1.4*t)*math.sin(an),-.5,3.8+(.95+1.4*t)*math.cos(an)-.7*t*t); e = math.sin(math.pi*t)**.5*1.1 if 0<t<1 else 0; o.scale = (e,)*3; o.rotation_euler = (0,an,0); [o.keyframe_insert(x,frame=f) for x in ("location","rotation_euler","scale")]
        for o,x,g in ((sa,1.2+.3*p,0),(sb,4.6+.3*max(0,h),0)): o.location = (x,0,.004); o.scale = (1.15,.55,.002); o.keyframe_insert("location",frame=f)
    sun()
    if mobile: S.render.resolution_x, S.render.resolution_y = 900,800; cam((2.9,-20,3.4),(2.9,0,2.85),76)
    else: cam((-.15,-20,3.3),(-.15,0,2.95),50)
    if still is not None: S.frame_set(still); out(S,"hero%s_%d"%("m" if mobile else "",still)); return
    d = "herom" if mobile else "hero"
    for f in range(N): S.frame_set(f); S.render.filepath = f"{OUT}/{d}/{f:04d}.png"; bpy.ops.render.render(write_still=True)
    print("LOOP",d,flush=True)
def std(w=1400,h=1200): S = setup(w,h,True,32); sun(); return S
def key_(x, h, l, pr): e = empty("k",(x,0,-.3*pr)); box((0,0,.5),(2.2,2.2,1.),h,e,.14,.035); text(l,1.0,"#ffffff",(0,-1.16,.5),par=e)
def f_votes():
    S = std(); key_(-1.5,"#0069dc","1",1); key_(1.5,"#ea580c","2",0); a = Boxer(BLUE,"joy",(-1.5,0,.72),.15); a.pose(**{**PT,"R":(-.45,-.8,3.0)},fL=(.34,-.1,0),fR=(-.34,.1,0)); b = Boxer(ORANGE,"mad",(1.5,0,1.55),-.15); b.pose(**UP,fL=(.5,-.45,.45),fR=(-.45,.1,.15),hip=(0,0,2.12),lean=(.05,0))
    [tb([(x,-.9,z),(x+dx,-.9,z+.3)],.06,flat("#ffd21f"),w=.025) for x,z,dx in ((-2.95,.95,-.35),(-2.95,.35,-.4),(-.15,1.0,.12))]; cam((0,-22,4.6),(0,0,3.3),58); out(S,"f_votes")
def f_combo():
    S = std(1400,1000); a = Boxer(ORANGE,"mad",(-2.3,0,0),1.0); a.pose(hip=(.2,-.3,1.95),twist=-.6,lean=(.25,0),R=(.15,-1.95,3.45),Rr=(0,0,.15),L=(.5,-.8,3.1),fL=(.6,-.8,0),fR=(-.45,.65,0),fRr=-.5,hs=1.1)
    for x,z,s_ in ((.95,4.35,1.05),(1.9,2.75,1.45),(3.0,4.6,1.05)):
        dupglove(a,"R",(x,-1.2,z),(0,0,1.35),s_); [tb([(x-.75*s_,-1.2,z+k_*s_),(x-(1.65-.8*abs(k_))*s_,-1.2,z+k_*s_)],.035*s_,flat("#ffd21f"),None,[1.3,.2],w=.018) for k_ in (-.25,0,.25)]
    burst((2.75,-.6,1.35),1.15,"#ffd21f",12,.78,.1); text("x3",.85,INK,(2.75,-.75,1.35)); cam((.45,-22,3.8),(.45,0,2.8),62); out(S,"f_combo")
def f_ko():
    S = std(1800,1000); a = Boxer(BLUE,"ko",(1.1,0,.62),0); a.pose(L=(1.1,-.5,3.5),R=(-1.15,-.3,3.0),Lr=(0,0,-.9),Rr=(0,0,.9),fL=(.55,-.1,.15),fR=(-.35,-.1,-.1),fLr=.5,fRr=-.6,hr=(0,.25,0),lean=(0,.06)); a.root.rotation_euler = (-.30,-1.42,.06)
    for i in range(5): t = i/5*math.tau+.5; burst((-2.55+1.15*math.cos(t),-.6+.4*math.sin(t),2.45+.22*math.sin(t)),.27,"#ffd21f",5,.48,.4*i,None,.04,.03)
    b = Boxer(ORANGE,"joy",(3.1,.5,0),-.2); b.pose(**UP,fL=(.5,-.2,0),fR=(-.4,.1,0)); cam((.0,-22,4.2),(0,0,2.85),58); out(S,"f_ko")
def f_share():
    S = std(); p = empty("ph",(0,.3,2.9)); p.rotation_euler = (-.04,.05,0); box((0,0,0),(2.9,.3,5.2),"#1f2740",p,.2,.04); [prim("cube",(x,-.165,0),(1.3,.02,4.75),m=flat(c),parent=p,size=1) for x,c in ((-.65,"#ff7a00"),(.65,"#0069dc"))]; box((0,-.24,-.1),(2.2,.10,.75),"#ffffff",p,.1,.03); text("7KO24",.44,INK,(0,-.31,-.1),par=p)
    a = Boxer(RED,"grin",(-2.35,-.2,0),.3); a.pose(L=(.95,-.5,3.4),Lr=(0,0,-.8),R=(-.75,-.45,2.35),Rr=(.6,0,0)); b = Boxer(GRN,"joy",(2.35,-.2,0),-.3,-1); b.pose(**{**PT},R=(-.95,-.5,3.3),Rr=(0,0,.8)); cam((0,-22,4.0),(0,0,3.0),60); out(S,"f_share")
def end():
    S = std(1900,1100); a = Boxer(ORANGE,"grin",(-1.75,0,0),.55); b = Boxer(BLUE,"cool",(1.75,0,0),-.55,-1); bpy.context.view_layer.update()
    for q,g in ((a,1),(b,-1)): t = tuple(q.root.matrix_world.inverted() @ V(-.32*g,-.9,3.55)); z = math.atan2(1*g,.0); o_ = {"L":t,"Lr":(0,0,1.02)} if g==1 else {"R":t,"Rr":(0,0,-1.02)}; u = {"R":(-.72,-.4,2.5),"Rr":(.5,0,0)} if g==1 else {"L":(.72,-.4,2.5),"Lr":(.5,0,0)}; q.pose(**o_,**u)
    for x,k,m,rz in ((-4.3,RED,"joy",.15),(4.3,PUR,"joy",-.15)): c = Boxer(k,m,(x,1.,0),rz); c.pose(**UP)
    cam((0,-22,3.9),(0,0,3.0),56); out(S,"end")
def pose(kind):
    S = std(900,1200)
    if kind=="rules": a = Boxer(ORANGE,"mad",(0,0,0),.15); a.pose(**PT,R=(-.5,-.75,2.5),Rr=(.3,0,0)); box((.75,-.75,5.15),(.85,.06,1.1),"#ffd21f",r=.02,w=.03,rot=(0,.08,0))
    if kind=="faq": a = Boxer(PUR,"side",(0,0,0),-.15); a.pose(L=(1.15,-.6,3.25),R=(-1.15,-.6,3.25),Lr=(-.9,0,-.5),Rr=(-.9,0,.5),eL=(.6,.2,-1),eR=(-.6,.2,-1),hr=(0,.10,0)); text("?",1.5,"#ffffff",(1.35,-.3,5.1),(math.pi/2,.2,0))
    if kind=="streamers":
        a = Boxer(BLUE,"grin",(0,0,0),.2); a.pose(**PT,R=(-.5,-.8,2.9)); hd = toon("#1f2740"); tb([(math.cos(t)*1.06,0,math.sin(t)*1.08) for t in np.linspace(0,math.pi,9)],.08,hd,a.hd,w=.03); [line(prim("cylinder",(1.04*g,0,-.02),(1,1,1),(0,math.pi/2,0),toon("#9146ff"),a.hd,.06,radius=.36,depth=.26,vertices=48),.035) for g in (1,-1)]; tb([(1.05,-.2,-.2),(.95,-.75,-.55),(.45,-1.05,-.62)],.04,hd,a.hd,w=.02)
    if kind=="winners": a = Boxer(RED,"joy",(0,0,0),0); a.pose(**UP); gd = toon("#eab308"); line(prim("cylinder",(0,0,.20),(.42,.32,1),m=toon("#1f2740"),parent=a.pel,bevel=.03,radius=1,depth=.30,vertices=64)); [line(prim("cylinder",(x,y,.20),(1,1,1),(math.pi/2,0,rz),gd,a.pel,.02,radius=r,depth=.08,vertices=48)) for x,y,r,rz in ((0,-.34,.28,0),(.33,-.24,.14,.8),(-.33,-.24,.14,-.8))]; burst((0,-.40,.20),.17,"#b91c1c",5,.48,0,a.pel,.01,.012)
    if kind=="about": a = Boxer(GRN,"grin",(0,0,0),.15); a.pose(**PT,R=(-.55,-.8,2.9))
    if kind=="song": a = Boxer(ORANGE,"cool",(0,0,0),-.2); a.pose(L=(.5,-.85,3.05),R=(-.48,-.8,2.95))
    cam((.15,-22,3.9),(.15,0,3.05),72); out(S,"pose_"+kind)
def icon(k_):
    S = std(700,460)
    if k_=="party": [Boxer(k,m,(x,y,0),r,fl).pose(**(UP if x==0 else {})) for k,m,x,y,r,fl in ((RED,"grin",-1.9,.5,.15,1),(GRN,"cool",1.9,.5,-.15,-1),(BLUE,"joy",0,-.3,0,1))]
    else: Boxer(BLUE,"mad",(-1.5,0,0),1.0); Boxer(ORANGE,"mad",(1.5,0,0),-1.0,-1)
    cam((0,-22,3.6),(0,0,3.0),70); out(S,"icon_"+k_)
def btn():
    S = setup(1200,260,True,32); sun((-3,-9,7),3.2); h="#ff7a00"; line(prim("cube",(0,.4,-.12),(11.5,1.,2.2),m=flat("#b84a00"),bevel=.49,size=1),.11); line(prim("cube",(0,-.2,.13),(11.5,1.,1.92),m=flat(h),bevel=.49,size=1),.0001); prim("cube",(0,-.85,.82),(10.6,.05,.10),m=flat("#ffb163"),bevel=.02,size=1); cam((0,-20,0),(0,0,0),50,12.); out(S,"btn_orange")
def frame():
    S = setup(1200,1200,True,32); sun((-4,-9,7)); e_=5.35; P=.95
    for side in range(4):
        col = toon("#0f9bfa") if side in (0,3) else toon("#ff7a00")
        for s_ in range(3):
            w=[]
            for t in np.linspace(-4.5*P,4.5*P,145): y=.20*math.cos(t/P*math.tau+s_*math.tau/3); z=.20*math.sin(t/P*math.tau+s_*math.tau/3); w.append((t,y,e_+z) if side==0 else (e_+z,y,-t) if side==1 else (-t,y,-e_-z) if side==2 else (-e_-z,y,t))
            c = bpy.data.curves.new("rp","CURVE"); c.dimensions="3D"; c.bevel_depth=.15; c.bevel_resolution=4; sp=c.splines.new("POLY"); sp.points.add(len(w)-1); [setattr(p,"co",(*q,1)) for p,q in zip(sp.points,w)]; c.materials.append(col if s_==2 else toon("#f8fafc")); line(link(bpy.data.objects.new("rp",c)),.05)
    for x,z,c in ((-1,1,"#0069dc"),(-1,-1,"#0069dc"),(1,1,"#ff7a00"),(1,-1,"#ff7a00")): line(prim("cube",(x*5.02,-.3,z*5.02),(1.6,1.1,1.6),m=toon(c),bevel=.35,size=1),.08); line(prim("cylinder",(x*5.02,-.95,z*5.02),(1,1,1),(math.pi/2,0,0),toon("#f8fafc"),None,.04,radius=.38,depth=.16,vertices=48),.06)
    cam((0,-20,0),(0,0,0),50,12.); out(S,"frame")
PART = dict(skin="#ffffff",trunks="#fffffe",gloves="#fffffd",flag="#fffffc",boots="#fffffb")
def kits():                                                # tintable layers: shading, then two masks (skin/trunks/gloves, flag/boots)
    for body in ("light","mid","heavy"):
        for hair in ("buzz","fade","afro","long","mohawk","none"):
            fresh(); S = std(520,820); b = Boxer(dict(**PART,hair=hair,body=body,lace="#94a3b8"),"cool",(0,0,0),.22); b.pose(L=(.62,-.85,2.95),R=(-.62,-.80,3.0)); cam((.06,-22,3.9),(.06,0,3.06),116); out(S,f"kit/{body}_{hair}_shade"); mt = b.mats; orig = [(o,[s.material for s in o.material_slots]) for o in bpy.data.objects if o.type in ("MESH","CURVE")]
            for n,ch in (("m1",dict(skin="#ff0000",trunks="#00ff00",gloves="#0000ff")),("m2",dict(flag="#ff0000",boots="#00ff00"))):
                look = {mt[p].name:flat(c) for p,c in ch.items()}
                for o,ms in orig:
                    for s,m in zip(o.material_slots,ms): s.material = look.get(m.name,ink() if m.name=="ink" else flat("#000000"))
                out(S,f"kit/{body}_{hair}_{n}")
for n in A:
    fresh()
    if n.startswith("pose_"): pose(n[5:])
    elif n.startswith("icon_"): icon(n[5:])
    elif n=="hero15": hero(False,14)
    elif n=="herom2": hero(True,3)
    elif n=="herom": hero(True)
    else: globals()[n]()
