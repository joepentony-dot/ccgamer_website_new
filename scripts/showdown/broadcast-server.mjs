// Run locally only: node scripts/showdown/broadcast-server.mjs
// A presentation relay, not an authenticated production control surface.
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {validateCue} from './broadcast-fixture.mjs';
const root=new URL('./',import.meta.url);
const types={'index.html':'text/html','preview.css':'text/css','preview.mjs':'text/javascript','engine.mjs':'text/javascript','presentation.mjs':'text/javascript','operator-fixture.mjs':'text/javascript','history-fixture.mjs':'text/javascript','prediction-fixture.mjs':'text/javascript','broadcast-fixture.mjs':'text/javascript','broadcast.html':'text/html','broadcast.css':'text/css','broadcast-view.mjs':'text/javascript'};
const maxBody=8192;
async function body(req){
  let n=0;const chunks=[];
  for await(const chunk of req){n+=chunk.length;if(n>maxBody)throw new Error('Body too large');chunks.push(chunk);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function startBroadcast({port=0}={}){
  const token=randomBytes(32).toString('hex');
  let snapshot={revision:0,cue:null};
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    const host=req.headers.host;
    if(!['127.0.0.1:'+server.address().port,'localhost:'+server.address().port].includes(host))return json(403,{error:'Loopback only'});
    if(req.headers.origin&&req.headers.origin!=='http://'+host)return json(403,{error:'Origin denied'});
    if(req.method==='GET'){
      if(req.url==='/snapshot')return json(200,snapshot);
      const name=req.url==='/'?'index.html':req.url==='/overlay'?'broadcast.html':req.url.slice(1);
      if(!Object.hasOwn(types,name))return json(404,{error:'Unknown route'});
      try{const content=await readFile(new URL(name,root));res.writeHead(200,{'Content-Type':types[name]+'; charset=utf-8'});res.end(content);}
      catch{return json(404,{error:'Unavailable'});}
      return;
    }
    if(req.method!=='POST'||req.url!=='/cue')return json(405,{error:'Read-only route'});
    const auth=Buffer.from(req.headers.authorization??''),expected=Buffer.from('Bearer '+token);
    if(auth.length!==expected.length||!timingSafeEqual(auth,expected))return json(401,{error:'Operator token required'});
    if(req.headers['content-type']!=='application/json')return json(415,{error:'JSON required'});
    try{
      const input=await body(req);
      if(!input||Object.keys(input).length!==2||!Object.hasOwn(input,'expectedRevision')||!Object.hasOwn(input,'cue'))return json(400,{error:'Invalid envelope'});
      if(input.expectedRevision!==snapshot.revision)return json(409,{error:'Stale revision; refresh and review'});
      const cue=input.cue===null?null:validateCue(input.cue);
      snapshot={revision:snapshot.revision+1,cue};
      return json(200,snapshot);
    }catch{return json(400,{error:'Invalid cue'});}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return {server,token,base:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const relay=await startBroadcast({port:Number(process.env.SHOWDOWN_PORT??0)});
  console.log('Synthetic operator: '+relay.base+'\nOBS browser-source rehearsal: '+relay.base+'/overlay\nRead-only JSON: '+relay.base+'/snapshot\nLocal operator token: '+relay.token);
}
