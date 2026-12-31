# drives the floor1_1 copy. python f11.py base
import os,sys,time,threading,http.server,functools
from browser import page
from pathlib import Path
if Path(sys.argv[0]).stem in ('close5','market','swords','swordfield'): Path('shots').mkdir(exist_ok=True)
os.environ.setdefault('F11ROOT',str(Path(__file__).resolve().parents[4]))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
    def end_headers(s): s.send_header('Cache-Control','no-store'); super().end_headers()
class S(http.server.ThreadingHTTPServer): request_queue_size=256; daemon_threads=True
def serve():
    port=next(p for p in iter(lambda:__import__('random').randint(20000,48000),0))   # away from ports the browser blocks
    s=S(('127.0.0.1',port),functools.partial(H,directory=os.environ['F11ROOT'])); threading.Thread(target=s.serve_forever,daemon=True).start(); return f'http://127.0.0.1:{s.server_address[1]}/demos/floor1_1/'
def ready(g,extra=''):
    bad=[]; g.on('response',lambda r: bad.append((r.status,r.url)) if r.status>399 else None)
    g.goto(serve()+'?start=fly&shaders=debug'+extra); g.wait_for_function('globalThis.floor1_1',timeout=60000)
    t=time.time(); g.evaluate("async()=>{window.f=floor1_1;await f.ready;document.querySelectorAll('nav,#hint,#stats,#bag-open,#pad').forEach(e=>e.style.visibility='hidden')}"); print('ready',round(time.time()-t,1),'s bad',bad[:5],'log',list(dict.fromkeys(g.log))[:4],flush=True)
# drops samples that never arrived or that the driver marked as disturbed. [median, p95, kept]
GPU="""async n=>{const f=floor1_1,gl=f.renderer.getContext(),x=gl.getExtension('EXT_disjoint_timer_query_webgl2'),o=[];
for(let i=0;i<n;i++){await new Promise(r=>requestAnimationFrame(r));gl.getParameter(x.GPU_DISJOINT_EXT);const q=gl.createQuery();gl.beginQuery(x.TIME_ELAPSED_EXT,q);f.renderer.info.reset();f.film.render(f.scene,f.camera,0);gl.endQuery(x.TIME_ELAPSED_EXT);let ok=0;for(let k=0;k<80;k++){await new Promise(r=>setTimeout(r,2));if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){ok=1;break}}if(ok&&!gl.getParameter(x.GPU_DISJOINT_EXT))o.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q)}o.sort((a,b)=>a-b);return [o[o.length>>1],o[Math.floor(o.length*.95)],o.length].map(v=>+v.toFixed(2))}"""
