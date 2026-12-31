# Saturated frame cost, old and new in one browser. The game loop is stopped and frames are drawn back to back, so the GPU runs at full clock.
# python sat8.py   (F11ROOT = tree to test, old = commit 63764e430)
from f11 import *
import zipfile,io,urllib.parse,subprocess
root=os.environ['F11ROOT']; OLD=set(); send=H.send_head
archive=zipfile.ZipFile(io.BytesIO(subprocess.check_output(['git','archive','--format=zip','63764e430','docs/demos/floor1_1'],cwd=os.path.dirname(root)))); names=set(archive.namelist()); lock=threading.Lock()
def head(s):
    p='docs'+urllib.parse.urlsplit(s.path).path
    if p.endswith('/'): p+='index.html'
    if s.server.server_address[1] not in OLD or p not in names: return send(s)
    with lock: b=archive.read(p)
    s.send_response(200); s.send_header('Content-type',s.guess_type(p)); s.send_header('Content-Length',str(len(b))); s.end_headers(); return io.BytesIO(b)
H.send_head=head
V=[('town',-112,886,180,6),('street',-51,807,180,4),('meadow',-560,300,40,-4),('forest',-540,-511,80,4),('west',-683,-60,350,4)]
BURST="""async n=>{const gl=f.renderer.getContext(),b=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b);
const run=k=>{sync();const t=performance.now();for(let i=0;i<k;i++){f.renderer.info.reset();f.film.render(f.scene,f.camera,0)}const c=performance.now()-t;sync();return[(performance.now()-t)/k,c/k]};
run(20);const r=run(n);return[...r,f.renderer.info.render.calls,f.renderer.info.render.triangles,f.camera.position.toArray().map(v=>+v.toFixed(2)).join()]}"""
def clock(): return subprocess.check_output(['nvidia-smi','--query-gpu=clocks.gr','--format=csv,noheader,nounits'],text=True).strip()
with page(None,size=(1280,720)) as g:
    P={}
    for tag in ('old','new'):
        q=g if tag=='old' else g.context.browser.new_context(viewport=dict(width=1280,height=720)).new_page(); url=serve();
        if tag=='old': OLD.add(int(url.split(':')[2].split('/')[0]))
        q.set_viewport_size(dict(width=1280,height=720)); q.add_init_script('window.raf=requestAnimationFrame.bind(window);window.held=[];window.hold=false;window.requestAnimationFrame=c=>hold?(held.push(c),0):raf(t=>hold?held.push(c):c(t))')
        q.goto(url+'?start=fly',wait_until='commit'); q.wait_for_function('globalThis.floor1_1',timeout=60000)
        q.evaluate("async()=>{window.f=floor1_1;await f.ready}"); q.wait_for_function('globalThis.streetSample'); q.evaluate("f.toggles.names(false);f.setHour(12,true);0"); P[tag]=q
        q.wait_for_timeout(500)
    for n,x,z,y,p in V:
        res={'old':[],'new':[]}; info={}
        for tag,q in P.items():
            q.bring_to_front(); q.evaluate(f"f.setFlying(true);f.place({x},f.kit.height({x},{z}),{z});f.aim({y},{p});0"); q.wait_for_timeout(1500)
            q.evaluate("hold=true;0")
        for tag in ('old','new','new','old','old','new','new','old'):
            r=P[tag].evaluate(BURST,60); res[tag].append((round(r[0],2),round(r[1],2))); info[tag]=r[2:]
        c=clock()
        for tag in res: print(n,tag,'wall ms/frame',[a for a,_ in res[tag]],'cpu',[b for _,b in res[tag]],info[tag],flush=True)
        print('   clock MHz',c,flush=True)
        for q in P.values(): q.evaluate("hold=false;held.splice(0).forEach(c=>raf(c));0")
    print([q for q in g.log][:3])
