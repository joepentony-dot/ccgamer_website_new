// Loopback-only development rehearsal. No real accounts, audio or ranking.
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createSessionAuthority,SessionError} from './session-authority.mjs';
import {createBroadcastProjection} from './broadcast-projection.mjs';
const staticFiles=new Map([['/','index.html'],['/preview.css','../../music-challenge/practice.css'],
  ['/preview.mjs','preview.mjs'],['/fixture-signals.mjs','../../music-challenge/fixture-signals.mjs'],
  ['/session-client.mjs','session-client.mjs'],['/overlay','overlay.html'],['/overlay.css','overlay.css'],['/overlay.mjs','overlay.mjs'],
  ['/music-challenge/index.html','practice.html'],...['practice.css','practice.mjs','engine.mjs','fixture-signals.mjs','release-config.mjs'].map(name=>['/music-challenge/'+name,'../../music-challenge/'+name]),
  ['/music-challenge/','practice.html']]);
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8'};
const commands=new Map([['start',['requestId']],['resume',[]],['read',['sessionId']],
  ['cue',['sessionId','roundToken']],['answer',['sessionId','roundToken','choiceId']],['next',['sessionId','roundToken']],
  ['overlay-open',['sessionId']],['overlay-close',[]],['overlay-state',['ticket']]]);
const COOKIE='ccg_fixture';
const TTL=30*60*1000;
export async function startRehearsal({port=0,clock=Date.now,authorityClock,random,receiptStore}={}) {
  const identities=new Map();
  const broadcast=createBroadcastProjection({clock});
  const authority=createSessionAuthority({authenticate:token=>{
    const entry=identities.get(token);
    return entry&&entry.expires>clock()?{kind:'guest',id:token}:null;
  },clock:authorityClock,random,recordReceipt:receiptStore?.record});
  function cookie(req) {
    const entries=String(req.headers.cookie??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
    return entries.length===1?entries[0].slice(COOKIE.length+1):'';
  }
  let origin;
  const server=createServer(async(req,res)=>{
    const send=(status,body,extra={})=>{
      if(res.writableEnded)return;
      res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store',
        'x-content-type-options':'nosniff',...extra});res.end(JSON.stringify(body));
    };
    if(!origin||req.headers.host!==new URL(origin).host)return send(403,{error:'LOCAL_ONLY'});
    try {
      if(req.method==='GET'&&staticFiles.has(req.url)){
        const name=staticFiles.get(req.url),headers={'content-type':types[name.split('.').at(-1)],
          'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',
          'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"};
        if(req.url==='/'){
          const at=clock();for(const [key,value] of identities)if(value.expires<=at)identities.delete(key);
          if(!identities.has(cookie(req))){
            if(identities.size>=256)return send(503,{error:'CAPACITY_REACHED'});
            const id=randomUUID();identities.set(id,{expires:at+TTL});
            headers['set-cookie']=COOKIE+'='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=1800';
          }
        }
        const content=await readFile(new URL(name,import.meta.url));res.writeHead(200,headers);res.end(content);return;
      }
      const command=req.url?.startsWith('/fixture/')?req.url.slice(9):'';
      if(req.method!=='POST'||!commands.has(command))return send(404,{error:'NOT_FOUND'});
      if(req.headers.origin!==origin)return send(403,{error:'ORIGIN_REQUIRED'});
      if(req.headers['content-type']!=='application/json')return send(415,{error:'CONTENT_TYPE'});
      let fields=commands.get(command);const chunks=[];let bytes=0;
      for await(const chunk of req){bytes+=chunk.length;if(bytes>2048){send(413,{error:'TOO_LARGE'});return;}chunks.push(chunk);}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return send(400,{error:'INVALID_JSON'});}
      if(command==='start'&&body&&Object.hasOwn(body,'mode'))fields=['requestId','mode'];
      if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==fields.length||
        !fields.every(field=>Object.hasOwn(body,field)&&typeof body[field]==='string'))return send(400,{error:'INVALID_COMMAND'});
      const owner=cookie(req);
      if(command==='overlay-state'){
        const state=broadcast.read(body.ticket);return state?send(200,state):send(404,{error:'OVERLAY_NOT_FOUND'});
      }
      if(command==='overlay-open'||command==='overlay-close'){
        const entry=identities.get(owner);
        if(!entry||entry.expires<=clock())return send(401,{error:'AUTH_REQUIRED'});
        if(command==='overlay-close'){broadcast.revoke(owner);return send(200,{closed:true});}
        return send(200,broadcast.open(owner,authority.read(owner,body.sessionId)));
      }
      const result=authority[command](owner,...fields.map(field=>body[field]));
      // Only trusted successful host commands update the read-only projection.
      // The cue response has no session state and is never published.
      if(result?.sessionId)broadcast.publish(owner,result,{replaceSession:command==='start'});
      send(200,result);
    }catch(error){
      if(error instanceof SessionError)return send(error.code==='AUTH_REQUIRED'?401:error.code==='SESSION_NOT_FOUND'?404:409,{error:error.code});
      send(500,{error:'FIXTURE_UNAVAILABLE'});
    }
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  origin='http://127.0.0.1:'+server.address().port;
  return Object.freeze({origin,close:()=>new Promise(resolve=>server.close(resolve))});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const args=process.argv.slice(2);
  if(args.length!==0&&(args.length!==2||args[0]!=='--receipt-db'))throw new Error('Usage: rehearsal-server.mjs [--receipt-db /absolute/local/file.sqlite]');
  const store=args.length?(await import('./practice-receipts.mjs')).openPracticeReceiptStore(args[1]):undefined;
  let server;
  try{server=await startRehearsal({port:8765,receiptStore:store});}catch(error){store?.close();throw error;}
  console.log('Local fixture rehearsal: '+server.origin+(store?' (local practice receipt storage enabled)':' (memory only)'));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await server.close();store?.close();});
}
