// Test-only transport rehearsal. Not a production service or auth implementation.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {createSessionAuthority,SessionError} from '../scripts/music-challenge/session-authority.mjs';
import {FIXTURES} from '../scripts/music-challenge/engine.mjs';

test('loopback HTTP rehearsal enforces strict command shapes, synthetic bearer ownership and server scoring',async()=>{
  const member=randomUUID(),other=randomUUID();
  const principals=new Map([[member,{kind:'member',id:'alpha'}],[other,{kind:'member',id:'beta'}]]);
  const api=createSessionAuthority({authenticate:credential=>principals.get(credential),clock:()=>100,random:()=>.5});
  const commands=new Map([
    ['start',['requestId']],['read',['sessionId']],['resume',[]],
    ['cue',['sessionId','roundToken']],['answer',['sessionId','roundToken','choiceId']],
    ['next',['sessionId','roundToken']]
  ]);
  const server=createServer(async(req,res)=>{
    const send=(status,payload)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(payload));};
    if(req.method!=='POST'||!commands.has(req.url?.slice(1)))return send(404,{error:'NOT_FOUND'});
    if(req.headers['content-type']!=='application/json')return send(415,{error:'CONTENT_TYPE'});
    const credential=String(req.headers.authorization??'').replace(/^Bearer /,'');
    const command=req.url.slice(1), fields=commands.get(command);
    let data='',bytes=0;
    try {
      for await(const chunk of req){
        bytes+=chunk.length;
        if(bytes>2048){send(413,{error:'TOO_LARGE'});return;}
        data+=chunk.toString();
      }
      let body;try{body=JSON.parse(data);}catch{return send(400,{error:'INVALID_JSON'});}
      if(!body||typeof body!=='object'||Array.isArray(body)||
        Object.keys(body).length!==fields.length||
        !fields.every(field=>Object.hasOwn(body,field)&&typeof body[field]==='string'))
        return send(400,{error:'INVALID_COMMAND'});
      send(200,api[command](credential,...fields.map(f=>body[f])));
    }catch(error){
      if(error instanceof SessionError)return send(error.code==='AUTH_REQUIRED'?401:error.code==='SESSION_NOT_FOUND'?404:409,{error:error.code});
      send(500,{error:'TEST_HARNESS_FAILURE'});
    }
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  try{
    const base='http://127.0.0.1:'+server.address().port;
    const post=async(command,token,body)=>{
      const response=await fetch(base+'/'+command,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(body)});
      return {status:response.status,body:await response.json()};
    };
    assert.equal((await post('start','unknown',{requestId:'r'})).status,401);
    assert.equal((await post('start',member,{requestId:'r',owner:'beta'})).status,400);
    let s=(await post('start',member,{requestId:'r'})).body;
    assert.equal(s.score,0);assert.equal(s.phase,'playing');
    const command=()=>({sessionId:s.sessionId,roundToken:s.roundToken});
    assert.equal((await post('read',other,{sessionId:s.sessionId})).status,404);
    assert.equal((await post('answer',member,{...command(),choiceId:'orbit',score:999999})).status,400);
    assert.equal((await post('answer',other,{...command(),choiceId:'orbit'})).status,404);
    for(let i=0;i<5;i++){
      const signal=(await post('cue',member,command())).body;
      const choiceId=FIXTURES.find(f=>f.pulses===signal.pulses).id;
      const answer={...command(),choiceId};
      const first=await post('answer',member,answer);
      assert.equal(first.status,200);assert.equal(first.body.score,115*(i+1));
      assert.deepEqual(await post('answer',member,answer),first);
      const advance=await post('next',member,command());
      assert.equal(advance.status,200);s=advance.body;
      if(i<4)assert.equal((await post('answer',member,answer)).status,409);
    }
    assert.equal(s.phase,'finished');assert.equal(s.receipt.score,575);
    assert.equal(s.receipt.eligibleForSubmission,false);
    assert.equal((await post('submit',member,{sessionId:s.sessionId,score:575})).status,404);
    principals.delete(member);
    assert.equal((await post('read',member,{sessionId:s.sessionId})).status,401);
  }finally{
    await new Promise(resolve=>server.close(resolve));
  }
});
