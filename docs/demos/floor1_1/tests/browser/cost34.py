# GPU and CPU cost of round 3 against round 2 in three outdoor views. Two passes each, one browser at a time.
from f11 import *
CPU="""async n=>{const f=floor1_1,o=[];for(let i=0;i<n;i++){await new Promise(r=>requestAnimationFrame(r));const a=performance.now();f.film.render(f.scene,f.camera,0);o.push(performance.now()-a)}o.sort((a,b)=>a-b);return +o[o.length>>1].toFixed(2)}"""
V=[('meadow',-560,300,2.4,40,-4),('high',-600,300,60,300,-8),('west',-683,-60,1.7,350,4)]
for w,q in (('old','&grass=r2&trees=old&towers=0'),('new',''),('old','&grass=r2&trees=old&towers=0'),('new','')):
    with page(None,size=(1280,720)) as g:
        ready(g,'&off=folk,life,beasts'+q); g.evaluate("f.toggles.names(false);f.setFlying(true);f.setHour(12,true);0")
        for n,x,z,h,y,p in V:
            g.evaluate(f"f.camera.position.set({x},f.kit.height({x},{z})+{h},{z});f.aim({y},{p});0"); g.wait_for_timeout(1500); print(w,n,'GPU',g.evaluate(GPU,40),'CPU',g.evaluate(CPU,40),g.evaluate('f.state'),flush=True)
