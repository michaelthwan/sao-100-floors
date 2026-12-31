# real keys: run at each ground tower from 6 sides; closest distance to its axis must stay outside the wall
from f11 import *
import math
with page(None,size=(1000,600)) as g:
    ready(g,'&off=folk,life,beasts'); g.evaluate("f.setFlying(false);0")
    for n,X,Z,r in (('wood',-400,-620,7),('cross',60,-560,6.4)):
        o=[]
        for k in range(6):
            a=k*math.pi/3; x,z=X+math.sin(a)*(r+6),Z+math.cos(a)*(r+6); g.evaluate(f"f.place({x},f.kit.height({x},{z}),{z});f.aim({math.degrees(math.atan2(X-x,-(Z-z)))},0);0"); g.keyboard.down('KeyW'); g.wait_for_timeout(1800); g.keyboard.up('KeyW')
            p=g.evaluate("(()=>{const p=f.hero.group.position;return [p.x,p.y,p.z,f.kit.height(p.x,p.z)]})()"); o.append((round(math.hypot(p[0]-X,p[2]-Z)-r*1.42,2),round(p[1]-p[3],2)))
        print(n,'(metres outside the wall foot, height above ground)',o)
    print(list(dict.fromkeys(g.log))[:3])
