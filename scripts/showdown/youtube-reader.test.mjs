import test from 'node:test';
import assert from 'node:assert/strict';
import {createTournament} from './engine.mjs';
import {createYouTubeReader} from './youtube-reader.mjs';
const H=3600000, start=Date.UTC(2026,0,1), A='AAAAAAAAAAA', B='BBBBBBBBBBB';
const owner='UC'+'o'.repeat(22), chan=i=>'UC'+String(i).padStart(22,'0');
const iso=n=>new Date(n).toISOString();
const video=(id,time=start)=>({kind:'youtube#video',id,snippet:{channelId:owner,publishedAt:iso(time)},status:{privacyStatus:'public',uploadStatus:'processed'}});
const comment=(id,v,i,text,at=start+1)=>({kind:'youtube#commentThread',snippet:{videoId:v,topLevelComment:{kind:'youtube#comment',id,snippet:{videoId:v,channelId:owner,authorChannelId:{value:chan(i)},publishedAt:iso(at),updatedAt:iso(at),textDisplay:text}}}});
const state=()=>createTournament({id:'cup',genre:'arcade',entrants:Array.from({length:16},(_,i)=>'g'+i)});
const manifest={tournamentId:'cup',matchId:'R1M1',attempt:1,videoIds:[A,B]};
function fixture({pages,modifyVideo,limit=40}={}){
  let now=start+50*H; const calls=[]; let reads=0;
  const reader=createYouTubeReader({ownerChannelId:owner,maxRequests:limit,clock:()=>now,get:async(method,p)=>{
    calls.push([method,p]);
    if(method==='videos.list')return{items:p.id.split(',').map(id=>modifyVideo?.(video(id),reads++)??video(id))};
    return pages?.(p,calls)??{items:[]};
  }});
  return{reader,calls,setTime:n=>{now=n;}};
}
test('owned public processed two-format receipt, latest publication opens shared window',async()=>{
  const f=fixture({modifyVideo:v=>v.id===B?video(B,start+H):v});
  const s=await f.reader.prepareOpening(state(),'R1M1',manifest);
  assert.equal(s.matches[0].attempts[0].openedAt,start+H);
  assert.equal(s.matches[0].attempts[0].deadline,start+49*H);
});
test('manifest mismatch, private/wrong channel/future media rejected',async()=>{
  await assert.rejects(fixture().reader.prepareOpening(state(),'R1M1',{...manifest,attempt:2}),/manifest/);
  for(const change of [v=>({...v,status:{...v.status,privacyStatus:'private'}}),v=>({...v,snippet:{...v.snippet,channelId:chan(1)}}),v=>video(v.id,start+60*H)])
    await assert.rejects(fixture({modifyVideo:change}).reader.prepareOpening(state(),'R1M1',manifest));
});
test('paginated two-pass cross-format A/B tally, public only, no identity leak',async()=>{
  const edited=comment('edit',B,3,'A');edited.snippet.topLevelComment.snippet.updatedAt=iso(start+2);
  const hidden=comment('held',B,4,'A');hidden.snippet.topLevelComment.snippet.moderationStatus='heldForReview';
  const missing=comment('missing',B,5,'A');delete missing.snippet.topLevelComment.snippet.authorChannelId;
  const f=fixture({pages:p=>p.videoId===A?(p.pageToken?{items:[comment('z',A,2,'B',start+5)]}:{items:[comment('a',A,1,'A')],nextPageToken:'next'}):
    {items:[comment('b',B,1,'B',start+2),comment('c',B,6,'A'),comment('late',B,7,'B',start+48*H),edited,hidden,missing]}});
  const s=await f.reader.prepareOpening(state(),'R1M1',manifest);
  const out=await f.reader.prepareSettlement(s,'R1M1');
  assert.deepEqual(out.next.matches[0].attempts[0].counts,{A:2,B:1});
  assert.equal(out.next.matches[0].result.winner,'g0');
  assert.equal(out.requestsUsed,9);
  assert.ok(!JSON.stringify(out).includes(chan(1)));
  assert.equal(s.matches[0].result,null);
  assert.ok(f.calls.filter(([m])=>m==='commentThreads.list').every(([,p])=>p.moderationStatus==='published'&&p.textFormat==='plainText'&&p.maxResults===100));
});
test('before deadline no settlement reads',async()=>{
 const f=fixture(),s=await f.reader.prepareOpening(state(),'R1M1',manifest); f.setTime(start+47*H);
 await assert.rejects(f.reader.prepareSettlement(s,'R1M1'),/not yet/);assert.equal(f.calls.length,1);
});
test('unstable second pass prevents results even if counts unchanged',async()=>{
 let n=0;const f=fixture({pages:p=>({items:p.videoId===A?[comment('a',A,++n,'A')]:[]})});
 const s=await f.reader.prepareOpening(state(),'R1M1',manifest);
 await assert.rejects(f.reader.prepareSettlement(s,'R1M1'),/snapshot changed/);assert.equal(s.matches[0].result,null);
});
test('repeated page token, budget exhaustion, API error, cross-video malformed comment fail closed',async()=>{
 for(const cfg of [{pages:()=>({items:[],nextPageToken:'repeat'})},{limit:3},{pages:()=>({error:{code:403},items:[]})},{pages:()=>({items:[comment('x','CCCCCCCCCCC',1,'A')]})}]){
  const f=fixture(cfg),s=await f.reader.prepareOpening(state(),'R1M1',manifest);
  await assert.rejects(f.reader.prepareSettlement(s,'R1M1'));assert.equal(s.matches[0].attempts[0].status,'open');
 }
});
test('conflicting repeated IDs and malformed timestamp fail closed',async()=>{
 for(const pages of [p=>p.pageToken?{items:[comment('a',A,2,'B')]}:{items:[comment('a',A,1,'A')],nextPageToken:'x'},
 p=>{const c=comment('a',p.videoId,1,'A');c.snippet.topLevelComment.snippet.publishedAt='2026-02-30T00:00:00Z';return{items:[c]};}]){
 const f=fixture({pages}),s=await f.reader.prepareOpening(state(),'R1M1',manifest);
 await assert.rejects(f.reader.prepareSettlement(s,'R1M1'));
 }
});
test('publication changes or disappears during settlement blocks transition',async()=>{
 const f=fixture({modifyVideo:(v,n)=>n>=4?{...v,status:{...v.status,privacyStatus:'private'}}:v});
 const s=await f.reader.prepareOpening(state(),'R1M1',manifest);
 await assert.rejects(f.reader.prepareSettlement(s,'R1M1'),/not verified/);
});
test('stable zero votes makes tie, retry rematch requires new manifest',async()=>{
 const f=fixture(),s=await f.reader.prepareOpening(state(),'R1M1',manifest);
 const out=await f.reader.prepareSettlement(s,'R1M1');
 assert.equal(out.next.matches[0].attempts[0].status,'tie');
 await assert.rejects(f.reader.prepareOpening(out.next,'R1M1',manifest),/manifest/);
});
