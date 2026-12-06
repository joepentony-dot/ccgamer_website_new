"""Local route-only browser smoke. The destination emulator is a stub, not the actual game."""
from pathlib import Path
from tempfile import TemporaryDirectory
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import json, subprocess
from playwright.sync_api import sync_playwright

with TemporaryDirectory(prefix='ccg-v3-browser-') as td:
    t=Path(td); repo=t/'repo'; stage=t/'stage'; (repo/'games/tau-ceti').mkdir(parents=True); (repo/'games/old-game').mkdir()
    (repo/'games/games.json').write_text(json.dumps([{'slug':'tau-ceti','system':'C64','videoid':'FtZXERnnU6s'},{'slug':'old-game','system':'C64','videoid':'abcdefghijk'}]))
    anchor='<a data-ccg-play-in-emulator="true" href="/emulator/c64/?game=owner-crt-more-tau-ceti&amp;autoplay=1">Play</a>'
    (repo/'games/tau-ceti/index.html').write_text(anchor); (repo/'games/old-game/index.html').write_text(anchor.replace('tau-ceti','old-game'))
    script=Path(__file__).with_name('build-play-links.cjs')
    subprocess.run(['node',str(script),str(repo),str(stage)],check=True)
    subprocess.run(['node',str(script),'--check',str(repo),str(stage)],check=True)
    import shutil
    shutil.copytree(stage/'play',repo/'play');shutil.copyfile(stage/'play-links.json',repo/'play-links.json')
    (repo/'games/old-game/index.html').write_text('<h1>Existing game information</h1>')
    next_stage=t/'next';subprocess.run(['node',str(script),str(repo),str(next_stage),str(stage/'play-links.json')],check=True)
    subprocess.run(['node',str(script),'--check',str(repo),str(next_stage),str(stage/'play-links.json')],check=True)
    (next_stage/'emulator/c64').mkdir(parents=True);(next_stage/'emulator/c64/index.html').write_text('<h1>Local emulator destination stub</h1>')
    (next_stage/'games/old-game').mkdir(parents=True);(next_stage/'games/old-game/index.html').write_text('<h1>Existing game information</h1>')
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self,*args):pass
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(next_stage)));thread=Thread(target=server.serve_forever,daemon=True);thread.start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            b=p.chromium.launch(headless=True)
            n=0
            for name,opts in [('desktop',{}),('mobile',{'viewport':{'width':390,'height':844},'is_mobile':True,'has_touch':True}),('javascript-disabled',{'java_script_enabled':False})]:
                ctx=b.new_context(**opts);page=ctx.new_page()
                page.goto(base+'/play/tau-ceti/');page.wait_for_url(base+'/emulator/c64/?game=owner-crt-more-tau-ceti&autoplay=1');assert page.locator('h1').inner_text()=='Local emulator destination stub';n+=1
                page.goto(base+'/play/old-game/');page.wait_for_url(base+'/games/old-game/');assert page.locator('h1').inner_text()=='Existing game information';n+=1
                print(name+': live local redirect and historical fallback passed');ctx.close()
            b.close();print(f'{n}/6 browser route tests passed (stub destinations only)')
    finally:server.shutdown();server.server_close()
