# market.py <query> <name>: views of the street, one close look per sign
from f11 import *
from PIL import Image
import io
st,n=sys.argv[1:3]
with page(None,size=(1280,720)) as g:
    ready(g,f'&{st}&off=forest,ruins,tolbana,hamlets,labyrinth,beasts,cliffs,horunka,woods,rim,meadow'); g.wait_for_function('globalThis.streetSample',timeout=20000); print(g.evaluate('streetSample.stats'))
    g.add_style_tag(content='#play,#cruise{visibility:hidden!important}'); g.evaluate("f.toggles.names(false);f.film.motion(0);0")
    def shot(name,h,fly,x,z,y,p,dy=2):
        g.evaluate(f"f.setHour({h},true);f.setFlying({'true' if fly else 'false'});"+(f"f.camera.position.set({x},f.kit.height({x},{z})+{dy},{z})" if fly else f"f.place({x},f.kit.height({x},{z}),{z})")+f";f.aim({y},{p});0"); g.wait_for_timeout(900); im=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); im.save(f'shots/{n}-{name}.jpg',quality=92); return im
    v=[shot('a',12,0,-51,800,180,4),shot('b',18.2,0,-51,800,180,4),shot('c',16,0,-51,834,180,4),shot('d',18.6,0,-51,860,0,5)]
    s=Image.new('RGB',(1920,1080)); [s.paste(q.resize((960,540)),(i%2*960,i//2*540)) for i,q in enumerate(v)]; s.save(f'shots/{n}.jpg',quality=88)
    P=g.evaluate('streetSample.plan.map(p=>[p.id,p.s,p.z,p.look,p.at])'); s=Image.new('RGB',(2400,1350)); s2=Image.new('RGB',(2400,1350))
    for i,(k,sd,z,sg,at) in enumerate(P):
        yaw=180-(-sd)*28; s.paste(shot('s-'+k,15,1,sg[0]-sd*.9,sg[2]-2.6,yaw if 0 else 180-sd*-16,2,sg[1]-0.1).resize((800,450)),(i%3*800,i//3*450))
        s2.paste(shot('f-'+k,15,1,-51+sd*.6,z-3.2,180-sd*-1*-48,-6,1.9).resize((800,450)),(i%3*800,i//3*450))
    s2.save(f'shots/{n}-fronts.jpg',quality=88)
    s.save(f'shots/{n}-signs.jpg',quality=88); print(list(dict.fromkeys(g.log))[:6])
