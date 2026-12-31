from f11 import *
from pathlib import Path
import hashlib,json,collections,urllib.parse
from PIL import Image,ImageChops,ImageStat
out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
with page(None) as g:
 workers=[];g.on('worker',lambda w:workers.append(w.url));urls=[];g.on('request',lambda r:urls.append(urllib.parse.urlsplit(r.url).path+('?' + urllib.parse.urlsplit(r.url).query if '?' in r.url else '')))
 ready(g,sys.argv[2] if len(sys.argv)>2 else '')
 data=g.evaluate("""()=>{let a=f.areas,p=a.forest.plan;return [p.items.concat(p.props).map(o=>[o.kind,o.x,o.z]),Object.keys(a).sort().map(k=>[k,(a[k].solids||[]).map(o=>[o.kind,o.x,o.z,o.y,o.w,o.d,o.h,o.r,o.turn])]),f.walk.count,Object.keys(f.kit).sort()]}""")
 hashes=[hashlib.sha256(json.dumps(q).encode()).hexdigest() for q in data[:2]]
 print(hashes,data[2:],flush=True);(out/'hash.json').write_text(json.dumps(hashes))
 g.evaluate("f.toggles.names(false);0")
 for n,x,z,y,p,h in [('street',-51,807,180,4,12),('forest',-540,-511,80,4,18),('meadow',-560,300,40,-4,12),('town',-112,886,180,6,18)]:
    g.evaluate(f"f.setHour({h},true);f.setFlying(true);f.place({x},f.kit.height({x},{z}),{z});f.aim({y},{p});0");g.wait_for_timeout(1100)
    path=out/(n+'.png');g.screenshot(path=str(path))
    ref=out.parent/'ref0'/path.name
    if ref.exists(): print(n,ImageStat.Stat(ImageChops.difference(Image.open(ref),Image.open(path))).mean,flush=True)
 (out/'net.json').write_text(json.dumps(urls,indent=1));js=collections.defaultdict(set)
 for u in urls:
    if u.split('?')[0].endswith('.js'):js[u.split('?')[0]].add(u)
 print(len(urls),'duplicates',[list(v) for v in js.values() if len(v)>1],g.log[:4])
 print('workers',sorted(set(urllib.parse.urlsplit(w).path for w in workers)))
 assert not [v for v in js.values() if len(v)>1], 'duplicate module address'
 if (out.parent/'ref0/hash.json').exists(): assert hashes==json.loads((out.parent/'ref0/hash.json').read_text()), 'placement mismatch'
 assert not any('PAGEERROR' in s for s in g.log) and not g.lost()
