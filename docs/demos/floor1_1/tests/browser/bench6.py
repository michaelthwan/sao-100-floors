from f11 import *
import json,collections
os.makedirs('handoff',exist_ok=True)
tag=sys.argv[1];mb=int(sys.argv[2]);profile='prof' in tag
with page(None,size=(1280,720),ignore_https_errors=True) as g:
 c=g.context.new_cdp_session(g)
 if mb:c.send('Network.enable');c.send('Network.emulateNetworkConditions',dict(offline=False,latency=40,downloadThroughput=mb*125000,uploadThroughput=mb*60000))
 if profile:c.send('Profiler.enable');c.send('Profiler.start')
 g.add_init_script("""performance.setResourceTimingBufferSize(2000);
 window.res={lt:[],slow:[],comp:[]};const now=()=>Math.round(performance.now());
 new PerformanceObserver(l=>l.getEntries().forEach(e=>res.lt.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({entryTypes:['longtask']});
 const w=WebGL2RenderingContext.prototype;
 for(const k of ['drawArrays','drawElements','getProgramParameter','getShaderParameter','getUniformLocation','linkProgram','compileShader','readPixels','texImage2D','texSubImage2D','getActiveUniform','getParameter','getActiveAttrib','useProgram','getError']){
 const fn=w[k];w[k]=function(...args){const t=now(),r=fn.apply(this,args),d=now()-t;if(d>45)res.slow.push([k,t,d,new Error().stack.slice(0,550)]);return r}}
 let f;Object.defineProperty(window,'floor1_1',{get(){return f},set(v){f=v;res.module=now();f.near.then(()=>res.near=now());f.ready.then(()=>res.ready=now());
 const render=f.film.render;f.film.render=function(...a){const r=render.apply(this,a);if(!res.first&&r[1]){res.first=now();requestAnimationFrame(()=>res.paint=now())}return r};
 const compile=f.film.compile;f.film.compile=function(...a){const t=now();return compile.apply(this,a).then(r=>{res.comp.push([a[0].name,t,now()-t]);return r})}}})""")
 g.goto(serve(),wait_until='commit')
 g.wait_for_function('res.ready && globalThis.streetSample',timeout=210000);g.wait_for_timeout(1300)
 if profile:
  p=c.send('Profiler.stop')['profile'];json.dump(p,open('handoff/'+tag+'.cpuprofile','w'))
  print([(x['callFrame']['functionName'],x['callFrame']['url'].split('/')[-1],x.get('hitCount')) for x in sorted(p['nodes'],key=lambda x:-x.get('hitCount',0))[:16]])
 r=g.evaluate("({...res,programs:floor1_1.renderer.info.programs.length,net:performance.getEntriesByType('resource').map(e=>[e.name,e.nextHopProtocol,e.transferSize,Math.round(e.startTime),Math.round(e.responseEnd)])})")
 json.dump(r,open('handoff/'+tag+'.json','w'));print(tag,{k:v for k,v in r.items() if k not in ['net','lt','slow','comp']},sorted(r['lt'],key=lambda x:-x[1])[:4],sorted(r['slow'],key=lambda x:-x[2])[:1],g.log[:2],flush=True)
