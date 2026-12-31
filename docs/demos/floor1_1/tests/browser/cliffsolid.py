from f11 import *
with page(None) as g:
    ready(g); print(g.evaluate("""()=>{const o={};for(const [n,x,z,r] of [['south',-720,-296,5.2],['north',-640,-352,5.6]]){const P=f.kit.areas.cliffs.plan,s=f.kit.areas.cliffs.solids.filter(s=>s.kind==='drum'&&Math.hypot(s.x-x,s.z-z)<r+7&&Math.abs(s.y1-s.y0-7)<.01);o[n]={treeSolidsLeft:s.length,wall:f.kit.areas.ruins.solids.filter(s=>s.x===x&&s.z===z).map(s=>[s.r,s.y0,s.y1,P.top(x+s.r,z)])}}return o}"""))
    for n,X,Z,r in (('south',-720,-296,5.2),('north',-640,-352,5.6)):
        import math; o=[]; g.evaluate("f.setFlying(false);0")
        for k in range(6):
            a=k*math.pi/3; x,z=X+math.sin(a)*(r+5),Z+math.cos(a)*(r+5); g.evaluate(f"f.place({x},f.kit.areas.cliffs.plan.top({x},{z})+.3,{z});f.aim({math.degrees(math.atan2(X-x,-(Z-z)))},0);0"); g.keyboard.down('KeyW'); g.wait_for_timeout(1800); g.keyboard.up('KeyW'); p=g.evaluate("(()=>{const p=f.hero.group.position;return [p.x,p.y,p.z,f.kit.areas.cliffs.plan.top(p.x,p.z)]})()"); o.append((round(math.hypot(p[0]-X,p[2]-Z)-r*1.42,2),round(p[1]-p[3],1)))
        print(n,'(outside wall, above cliff top)',o)
