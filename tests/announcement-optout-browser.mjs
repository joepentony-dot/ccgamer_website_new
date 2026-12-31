// Exercise the shipped page and module against a loopback-only fake client.
// No production config, credentials, provider calls or member records.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const page = '/community/unsubscribe.html';
const assets = new Map();
for (const path of [page, '/resources/js/auth/unsubscribe-page.js', '/resources/js/auth/ui-helpers.js']) {
  assets.set(path, await readFile(new URL('..'+path, import.meta.url), 'utf8'));
}
const token = 'a'.repeat(64);
const cases = [
  ['#stop='+token, 'ccg_stop_announcements', token, true],
  ['?token=old', 'unsubscribe_by_token', 'old', true],
  ['?token=old#stop=bad', null, null, false],
  ['#stop='+token+'&stop='+'b'.repeat(64), null, null, false],
  ['?token=legacy#stop='+token, null, null, false],
  ['?token=old&t=other', null, null, false],
  ['?token=legacy#stop=', null, null, false],
  ['?stop='+token+'&token=legacy', null, null, false],
  ['#stop='+token+'&t=old', null, null, false],
  ['?stop='+token, null, null, false],
  ['#token=old', null, null, false],
  ['?t=old#token=other', null, null, false],
  ['?source=quiz#stop='+token, 'ccg_stop_announcements', token, true],
  ['?t=old#footer', 'unsubscribe_by_token', 'old', true],
  ['', null, null, false],
  ['#stop='+token, 'ccg_stop_announcements', token, false],
];
const server = createServer((req,res)=>{
  const path = new URL(req.url,'http://localhost').pathname;
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; frame-src 'self'; connect-src 'none'");
  if(path==='/test.html'){
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><title>Testing</title><body><script src="/scenarios.js"></script></body>');
  }else if(path==='/scenarios.js'){
    res.setHeader('Content-Type','text/javascript');
    res.end(`(async()=>{
      for(const [suffix,rpc,key,result] of ${JSON.stringify(cases)}){
        const frame=document.createElement('iframe');
        const loaded=new Promise(resolve=>frame.onload=resolve);
        frame.width=innerWidth;frame.height=640;
        frame.src='${page}'+suffix;
        document.body.append(frame);await loaded;
        const win=frame.contentWindow,doc=frame.contentDocument;
        const button=doc.querySelector('#unsubBtn');
        if(!button||win.calls.length||win.location.search||win.location.hash)throw Error('initial state');
        if(!rpc){if(!button.disabled)throw Error('invalid link');}
        else{
          if(button.disabled)throw Error('valid link');
          win.reply=result;
          button.click();button.click();
          await new Promise(resolve=>setTimeout(resolve,20));
          if(win.calls.length!==1||win.calls[0][0]!==rpc||win.calls[0][1]!==key)throw Error('RPC contract');
          if(!button.disabled||!doc.querySelector(result?'#unsubMessage.is-success':'#unsubMessage.is-error'))throw Error('outcome');
        }
        frame.remove();
      }
      document.title='Passed sixteen opt-out cases';
    })().catch(e=>{document.title='Failed '+e.message;});`);
  }else if(path==='/js/ccg-supabase-client.js'){
    res.setHeader('Content-Type','text/javascript');
    res.end('window.calls=[];window.ccgSupabase={getClient:async()=>({rpc:async(name,args)=>{window.calls.push([name,args.p_token]);return {data:window.reply,error:null};}})};');
  }else if(path==='/js/ccg-supabase-config.js'||path.endsWith('.css')){
    res.setHeader('Content-Type',path.endsWith('.css')?'text/css':'text/javascript');res.end('');
  }else if(assets.has(path)){
    res.setHeader('Content-Type',path===page?'text/html':'text/javascript');res.end(assets.get(path));
  }else{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{
  for(const width of [360,1280]){
    const profile=await mkdtemp(join(tmpdir(),'ccg-optout-'));
    try{
      const {stdout}=await promisify(execFile)('google-chrome',[
        '--headless','--no-first-run','--disable-background-networking','--disable-sync',
        '--user-data-dir='+profile,'--window-size='+width+',800','--virtual-time-budget=10000','--dump-dom',
        'http://127.0.0.1:'+server.address().port+'/test.html'
      ],{timeout:30000});
      assert.match(stdout,/<title>Passed sixteen opt-out cases<\/title>/);
      console.log('PASS sixteen announcement opt-out cases at width '+width);
    }finally{await rm(profile,{recursive:true,force:true,maxRetries:3});}
  }
}finally{server.close();}
