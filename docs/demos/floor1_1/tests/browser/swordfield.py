# sweep on the real meadow and in town, day and night
from f11 import *
from PIL import Image
import io
with page(None,size=(1280,720)) as g:
    g.add_init_script("(()=>{const r=requestAnimationFrame.bind(window);window.requestAnimationFrame=c=>r(function s(t){window.halt?r(s):c(t)})})()");ready(g,'&off=ruins,tolbana,hamlets,labyrinth,cliffs,horunka,rim'); s=Image.new('RGB',(1920,1080))
    g.evaluate("f.toggles.names(false);f.setFlying(false);f.combat.fight.gain?.(1e5);0"); print('level',g.evaluate("f.combat.fight.level"))
    M=g.evaluate("(()=>{for(let r=60;r<900;r+=20)for(let a=0;a<6.28;a+=.2){const x=-51+Math.cos(a)*r,z=330+Math.sin(a)*r;let ok=1;for(let i=-12;i<=12;i+=4)for(let j=-12;j<=12;j+=4)if(!f.kit.terrain.wild(x+i,z+j)||Math.abs(f.kit.height(x+i,z+j)-f.kit.height(x,z))>1.2)ok=0;if(ok&&f.play)return [x,z]}})()"); print('meadow',M)
    for i,(h,x,z) in enumerate(((12,*M),(22.5,*M),(18.3,*M),(12,-51,800))):
        g.evaluate(f"f.setHour({h},true);f.place({x},f.kit.height({x},{z}),{z});f.aim(180,-14);0"); g.wait_for_timeout(2600); r=g.evaluate("""()=>new Promise(done=>{const c=f.combat;if(!c.armed)c.toggle?.();setTimeout(()=>{c.press('Digit2',false);const t0=performance.now();(function w(){const s=c.fight.swing;if(s&&s.t>s.start+s.active*.85){window.loop??=null;window.halt=1;return done(['swing',c.armed])}if(performance.now()-t0>3000)return done(['none',c.armed,c.inField,!!c.fight,c.fight?.state]);requestAnimationFrame(w)})()},900)})"""); print(h,r)
        if r[0]=='swing': s.paste(Image.open(io.BytesIO(g.screenshot())).convert('RGB').resize((960,540)),(i%2*960,i//2*540))
        g.evaluate("window.halt=0;0")
    s.save('shots/sw-field.jpg',quality=90); print('errors',list(dict.fromkeys(g.log))[:5])
