# load5.py <query> [mbit]: cold load. When the first picture and everything are there, bytes per kind, slowest files, long tasks
from f11 import *
q=sys.argv[1] if len(sys.argv)>1 else ''; mb=float(sys.argv[2]) if len(sys.argv)>2 else 0
with page(None,size=(1280,720)) as g:
    if mb:
        c=g.context.new_cdp_session(g); c.send('Network.enable'); c.send('Network.emulateNetworkConditions',{'offline':False,'latency':40,'downloadThroughput':mb*125000,'uploadThroughput':mb*60000})
    g.add_init_script("performance.setResourceTimingBufferSize(3000);window.LT=[];new PerformanceObserver(l=>{for(const e of l.getEntries())LT.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({entryTypes:['longtask']})")
    g.goto(serve()+'?start=fly'+q,wait_until='commit'); g.wait_for_function('globalThis.floor1_1',timeout=120000,polling=50); a=g.evaluate('performance.now()')
    g.evaluate('floor1_1.ready.then(()=>{window.R=performance.now()})'); g.wait_for_function('window.R',timeout=120000,polling=50); r=g.evaluate('R'); g.wait_for_timeout(5000)
    e=g.evaluate("performance.getEntriesByType('resource').map(e=>[e.name.replace(location.origin,'').replace(/\\?.*/,''),e.decodedBodySize,Math.round(e.startTime),Math.round(e.responseEnd)])")
    print(q or 'plain',mb or 'local','module ready',round(a),'all ready',round(r),'requests',len(e),'MB',round(sum(x[1] for x in e)/1e6,1)); k={}
    for n,b,s,t in e: x=n.rsplit('.',1)[-1]; k.setdefault(x,[0,0]); k[x][0]+=1; k[x][1]+=b
    print({x:(v[0],round(v[1]/1e6,2)) for x,v in sorted(k.items(),key=lambda v:-v[1][1])})
    print('largest',[(n[-46:],round(b/1e6,2),s,t) for n,b,s,t in sorted(e,key=lambda x:-x[1])[:16]])
    L=g.evaluate('LT'); print('long tasks',len(L),'total',sum(d for _,d in L),'ms; worst',sorted(L,key=lambda x:-x[1])[:12])
