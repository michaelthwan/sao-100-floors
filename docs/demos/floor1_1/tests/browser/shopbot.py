# real key presses. shopbot.py walk|trade
from f11 import *
mode=sys.argv[1]
with page(None,size=(960,540)) as g:
    ready(g,'&off=forest,ruins,tolbana,hamlets,labyrinth,beasts,cliffs,horunka,woods,rim,meadow'); g.wait_for_function('globalThis.streetSample',timeout=20000)
    g.evaluate("""f.toggles.names(false);f.setHour(12,true);f.setFlying(false);window.S=streetSample;
      // depth of the hero's centre inside a solid; negative = clear distance
      window.deep=()=>{const p=f.kit.hero;let m=-9,who='';for(const s of S.solids){const dx=p.x-s.x,dz=p.z-s.z;let d;if(s.kind==='drum')d=s.r-Math.hypot(dx,dz);else{const c=Math.cos(s.turn),n=Math.sin(s.turn),u=Math.abs(dx*c-dz*n)-s.w/2,v=Math.abs(dx*n+dz*c)-s.d/2;d=-Math.max(u,v)}if(d>m){m=d;who=s.of+' '+s.kind}}return [m,who]};
      window.track=[];(function t(){if(window.on)track.push([...deep(),f.kit.hero.x,f.kit.hero.z]);requestAnimationFrame(t)})();0""")
    if mode=='walk':
        # aim at every solid from the lane and from both ends, hold W
        J=g.evaluate("S.solids.filter(s=>s.kind==='drum'||s.w>.3).map(s=>[s.of,s.kind,s.x,s.z])"); worst=[]; print(len(J),'solids')
        for of,k,x,z in J:
            for dx,dz in ((-1 if x>-51 else 1,.15),(-.45 if x>-51 else .45,1),(-.45 if x>-51 else .45,-1)):
                l=(dx*dx+dz*dz)**.5; sx,sz=x+dx/l*2.6,z+dz/l*2.6
                g.evaluate(f"window.on=0;f.place({sx},f.kit.height({sx},{sz}),{sz});f.aim(Math.atan2({x-sx},-({z-sz}))*180/Math.PI,0);track.length=0;0"); g.wait_for_timeout(60); g.evaluate("track.length=0;window.on=1;0")
                g.keyboard.down('KeyW'); g.wait_for_timeout(700); g.keyboard.up('KeyW')
                r=g.evaluate("(()=>{let a=track.reduce((a,b)=>b[0]>a[0]?b:a,[-9]);const s=track[0],e=track.at(-1);return [...a,Math.hypot(e[2]-s[2],e[3]-s[3])]})()"); worst.append((round(r[0],2),r[1],of,k,'moved',round(r[4],2)))
        worst.sort(reverse=True); print('deepest (metres inside, + is through)',worst[:5]); print('runs',len(worst),'inside',sum(w[0]>0 for w in worst),'did not move',sum(w[5]<.2 for w in worst))
    else:
        for x in (-51,-53.6,-48.4):
            g.evaluate(f"window.on=0;f.place({x},f.kit.height({x},800),800);f.aim(180,0);0"); g.keyboard.down('ShiftLeft'); g.keyboard.down('KeyW'); g.wait_for_timeout(9000 if x==-51 else 100); g.keyboard.up('KeyW'); g.keyboard.up('ShiftLeft');
            if x==-51: print('lane run: ends at z',g.evaluate("+f.kit.hero.z.toFixed(1)"),'x',g.evaluate("+f.kit.hero.x.toFixed(1)"))
        g.evaluate("f.play.pay(1000);for(const k of ['herb','kobold_axe','boar_hide','nepent_stem','wolf_fang'])f.play.add(k,2);0"); T=g.evaluate("S.targets.map(t=>[t.id,t.x,t.z,t.prompt])")
        for i,x,z,p in T:
            sx=x+(-1.2 if x>-51 else 1.2)
            g.evaluate(f"f.place({sx},f.kit.height({sx},{z}),{z});f.aim({90 if x>-51 else 270},0);0"); g.wait_for_timeout(400); cur=g.evaluate("[f.play.current?.id??f.play.current,document.querySelector('#play')?.innerText.slice(0,60)]"); g.keyboard.press('KeyE'); g.wait_for_timeout(450)
            r=g.evaluate("(()=>{const q=document.getElementById('panel');return {open:f.play.panel,text:q.innerText.replace(/\\s+/g,' ').slice(0,90),col:f.play.col()}})()"); g.locator('#panel .goods li:not([hidden]) button').first.click(); g.wait_for_timeout(120)
            a=g.evaluate("[f.play.col(),document.querySelector('#panel .said').textContent]"); print(i,p,cur,r,'->',a); g.keyboard.press('Escape'); g.wait_for_timeout(560);
        print('closed',g.evaluate("f.play.panel"))
    print(list(dict.fromkeys(g.log))[:5])
