# close5.py <name>: goods from 1.3 m, and the user's own street view
from f11 import *
from PIL import Image
import io
n=sys.argv[1]
with page(None,size=(1000,640)) as g:
    ready(g,'&off=forest,ruins,tolbana,hamlets,labyrinth,beasts,cliffs,horunka,woods,rim,meadow'); g.wait_for_function('globalThis.streetSample',timeout=20000)
    g.add_style_tag(content='#play,#cruise{visibility:hidden!important}'); g.evaluate("f.toggles.names(false);f.film.motion(0);f.setHour(12,true);f.setFlying(true);0"); g.wait_for_timeout(2500)
    s=Image.new('RGB',(3000,1920))
    for i,(k,sd,at) in enumerate(g.evaluate('streetSample.plan.map(p=>[p.id,p.s,p.at])')):
        x=at[0]-sd*2.5; g.evaluate(f"f.camera.position.set({x},f.kit.height({x},{at[1]})+1.6,{at[1]});f.aim({90 if sd>0 else 270},-18);0"); g.wait_for_timeout(700); s.paste(Image.open(io.BytesIO(g.screenshot())).convert('RGB'),(i%3*1000,i//3*640))
    g.evaluate("f.setHour(16,true);f.camera.position.set(-52,f.kit.height(-52,831)+3,831);f.aim(180,0);0"); g.wait_for_timeout(1200); s.paste(Image.open(io.BytesIO(g.screenshot())).convert('RGB'),(2000,1280))
    s.save(f'shots/{n}.png'); s.resize((1950,1248)).save(f'shots/{n}.jpg',quality=90); print(g.log[:4])
