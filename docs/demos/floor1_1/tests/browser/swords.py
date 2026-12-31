# swords.py <name>: slash and four skills at level 9, stepped by the fixed clock
from f11 import *
from PIL import Image
import io
n=sys.argv[1]
with page(None,size=(960,540)) as g:
    g.goto(serve()+'play/arena.html?shaders=debug&level=9&enemy=9'); g.wait_for_function('globalThis.arena',timeout=60000); g.wait_for_timeout(1200)
    g.add_style_tag(content='header,footer,#play,#help,.panel{visibility:hidden!important}'); g.evaluate("arena.pause(true);0"); s=Image.new('RGB',(480*6,270*5)); log=[]
    for r,(k,first) in enumerate((('slash',6),('Digit1',8),('Digit2',8),('Digit3',12),('Digit4',8))):
        g.evaluate("k=>{const a=arena,c=a.combat;for(let i=0;i<40;i++)a.tick(1/60);c.fight.hp=c.fight.max;for(const f of a.foes)f.foe.hp=f.foe.max;a.follow.set(3.4);if(k==='slash')c.strike('slash');else c.press(k,false)}",k)
        for c in range(6): g.evaluate("n=>{for(let i=0;i<n;i++)arena.tick(1/60);arena.draw()}",first if c==0 else 3); s.paste(Image.open(io.BytesIO(g.screenshot())).convert('RGB').resize((480,270)),(c*480,r*270))
        log.append(g.evaluate("[arena.combat.fight.hp,...arena.foes.map(f=>+f.foe.hp.toFixed(1))]"))
    s.save(f'shots/sw-{n}.jpg',quality=90); print('hp after each move',log); print('errors',list(dict.fromkeys(g.log))[:5])
