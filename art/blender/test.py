import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
from boxer import *
import time; t=time.time(); S = setup(1800,900,False); next(n for n in S.world.node_tree.nodes if n.type=="BACKGROUND").inputs[0].default_value = (.75,.8,.95,1)
G=((BLUE,"cool"),(ORANGE,"mad"),(kit(3,2,7,5,6,"mohawk","mid"),"grin"),(kit(5,4,6,7,5,"afro"),"ouch"),(kit(4,3,4,6,2,"fade","heavy"),"joy"))
for i,(k,m) in enumerate(G): Boxer(k,m,((i-2)*2.3,0,0),.35 if i<2 else -.2)
sun(); cam((0,-20,3.4),(0,0,2.9),58); S.render.filepath = os.path.join(HERE,"out","test.png"); bpy.ops.render.render(write_still=True); print("DONE",time.time()-t)
