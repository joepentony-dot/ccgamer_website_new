import argparse, functools, io, json, os, shutil, threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from PIL import Image
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description='Isolated colour-managed derivative screen comparison')
parser.add_argument('--input',type=Path,required=True)
args=parser.parse_args()
root=args.input.resolve()
chrome=os.environ.get('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium')
if not chrome: raise RuntimeError('Native Chromium executable required')
class Silent(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Silent,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin='http://127.0.0.1:'+str(server.server_port)
rows=json.loads((root/'preliminary.json').read_text())
styles=[
 ('native-img','width:auto;height:auto;max-width:none;max-height:none', 'img'),
 ('mobile-thumb','width:342px;height:214px;object-fit:cover','img'),
 ('mobile-hero','width:412px;height:782px;background-size:cover;background-position:center','div'),
 ('desktop-thumb','width:460px;height:215px;object-fit:contain','img'),
 ('header-logo','width:68px;height:40px;object-fit:contain','img')
]
def rgba(blob):
    with Image.open(io.BytesIO(blob)) as im:return im.convert('RGBA').tobytes()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
    results=[]
    for dpr,viewport in [(1,{'width':1600,'height':1150}),(2,{'width':460,'height':850}),(3,{'width':460,'height':850})]:
        context=browser.new_context(viewport=viewport,device_scale_factor=dpr)
        page=context.new_page()
        for r in rows:
            if r['saved'] < max(1024,.1*r['original']):continue
            urls=[origin+'/source/'+r['name'],origin+'/candidate/'+r['name']+'.webp']
            page.goto(origin+'/preliminary.json')
            native=page.evaluate('''async urls=>{const arr=[];for(const url of urls){const image=new Image();image.src=url;await image.decode();const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,c.width,c.height).data;const digest=await crypto.subtle.digest('SHA-256',pixels.buffer);arr.push({width:c.width,height:c.height,pixels:Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('')});}return arr;}''',urls)
            native_equal=native[0]==native[1]
            results.append(dict(name=r['name'],dpr=dpr,style='native-canvas',exact=native_equal,values=native))
            for style,css,tag in styles:
                if r['name']=='ccgamer-logo.png' and style!='header-logo':continue
                if r['name']!='ccgamer-logo.png' and style=='header-logo':continue
                if style=='native-img':continue
                for background in ['#12121a','#f5f0ea'] if r['name']=='ccgamer-logo.png' else ['#12121a']:
                    captures=[]
                    for url in urls:
                        page.set_content('<!doctype html><html><style>html,body{margin:0;padding:0;background:'+background+'}#test{display:block;'+css+';background-color:'+background+'}</style><'+tag+' id="test"></'+tag+'>')
                        page.evaluate('''async ({url,tag})=>{const image=new Image();image.src=url;await image.decode();const target=document.querySelector('#test');if(tag==='img'){target.src=url;await target.decode();}else{target.style.backgroundImage='url("'+url+'")';}await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}''',{'url':url,'tag':tag})
                        captures.append(page.locator('#test').screenshot())
                    with Image.open(io.BytesIO(captures[0])) as a,Image.open(io.BytesIO(captures[1])) as b:
                        diff=sum(x!=y for x,y in zip(a.convert('RGBA').tobytes(),b.convert('RGBA').tobytes()))
                        exact=a.size==b.size and diff==0
                    results.append(dict(name=r['name'],dpr=dpr,style=style,background=background,exact=exact,different_channels=diff))
        context.close()
    browser.close()
server.shutdown()
(root/'browser-results.json').write_text(json.dumps(results,indent=2))
for r in rows:
 subset=[x for x in results if x['name']==r['name']]
 print(r['name'],r['saving_pct'],len(subset),sum(x['exact'] for x in subset),'exact')
print('total',len(results),'pass',sum(x['exact'] for x in results))

from measure_game_thumbnail_colour_managed import PINS, qualify_results
report=qualify_results(root,rows,results)
(root/'qualification.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
if len(report['candidateNotApproved'])!=len(PINS)-1:
    raise SystemExit('One or more game derivatives failed; exclude from release')
