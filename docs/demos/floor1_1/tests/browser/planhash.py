# trees that differ from the layout without towers, and how far each is from its nearest tower
from f11 import *
J="async()=>{const p=f.areas.forest.plan;return [p.items,p.props].map(l=>l.map(o=>o.kind+' '+o.x.toFixed(2)+' '+o.z.toFixed(2)))}"
import re

o=[]
for q in ('&towers=0',''):
    with page(None) as g: ready(g,q); o.append(g.evaluate(J))
T=[(-720,-296),(-640,-352),(-400,-620),(60,-560)]
for n,a,b in (('plants',o[0][0],o[1][0]),('props',o[0][1],o[1][1])):
    d=set(a)^set(b); print(n,len(a),len(b),'changed',len(d),'furthest from a tower',round(max([min(((float(s.split()[1])-x)**2+(float(s.split()[2])-z)**2)**.5 for x,z in T) for s in d] or [0]),1),'m')
