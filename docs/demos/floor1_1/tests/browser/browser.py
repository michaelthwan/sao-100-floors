# 全部工作者共用的瀏覽器排隊。完整頁面最多同時 2 個，輕量頁面（競技場、任務工具、單件測試）最多 3 個。
# 用法：from browser import page；with page(url, full=True) as g: ...   離開時自動關閉。g.log 為錯誤，g.lost() 為繪圖環境是否遺失
import msvcrt,os,time,contextlib
from playwright.sync_api import sync_playwright
import tempfile
D=os.path.join(tempfile.gettempdir(),'floor11-browser'); os.makedirs(D,exist_ok=True)
@contextlib.contextmanager
def slot(full,wait=1500):
    names=[('full' if full else 'light')+str(i) for i in range(2 if full else 3)]; t=time.time()
    while True:
        for n in names:
            f=open(os.path.join(D,n),'a+')
            try: f.seek(0); msvcrt.locking(f.fileno(),msvcrt.LK_NBLCK,1)
            except OSError: f.close(); continue
            try: yield n
            finally: f.seek(0); msvcrt.locking(f.fileno(),msvcrt.LK_UNLCK,1); f.close()
            return
        if time.time()-t>wait: raise TimeoutError('no browser slot')
        time.sleep(1)
@contextlib.contextmanager
def page(url,full=True,size=(1280,720),**opts):
    with slot(full), sync_playwright() as p:
        b=p.chromium.launch(headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
        try:
            g=b.new_page(viewport={'width':size[0],'height':size[1]},**opts); g.log=[]
            g.on('console',lambda m: g.log.append(m.text[:300]) if m.type in('error','warning') else None); g.on('pageerror',lambda e: g.log.append('PAGEERROR '+str(e)[:300]))
            g.lost=lambda: any('CONTEXT_LOST' in t for t in g.log) or g.evaluate("[...document.querySelectorAll('canvas')].some(c=>c.getContext('webgl2')?.isContextLost())")
            if url: g.goto(url)
            yield g
        finally: b.close()
