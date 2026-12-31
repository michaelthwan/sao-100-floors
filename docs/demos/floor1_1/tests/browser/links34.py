from f11 import *
U=['','&trees=old','&towers=0','&sky=old']
import threading
for u in U[int(sys.argv[1])::2]:
    with page(None,size=(1280,720)) as g: print(u,flush=True); ready(g,u); g.wait_for_timeout(1500); print('   errors',list(dict.fromkeys(g.log))[:3],g.evaluate('f.state'),flush=True)
