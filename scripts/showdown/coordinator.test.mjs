import test from 'node:test';
import assert from 'node:assert/strict';
import {createTournament,openMatch,settleMatch} from './engine.mjs';
import {createCoordinator} from './coordinator.mjs';
const H=3600000, A='AAAAAAAAAAA', B='BBBBBBBBBBB';
const initial=id=>createTournament({id,genre:'arcade',entrants:Array.from({length:16},(_,i)=>'g'+i)});
// In-memory test double implementing required atomic semantics, NOT production persistence.
function setup(){
 const states=new Map(['cup','cup2'].map(id=>[id,{state:initial(id),revision:0}]));
 const receipts=new Map(),claims=new Set();let reads=0,loseReceipt=false;
 const store={
  async read(id,key){return structuredClone({...states.get(id),receipt:receipts.get(key)});},
  async commit({tournamentId,key,expectedRevision,next,receipt,claimVideoIds}){
   const current=states.get(tournamentId);
   if(current.revision!==expectedRevision||receipts.has(key)||claimVideoIds.some(x=>claims.has(x)))return{status:'conflict'};
   for(const id of claimVideoIds)claims.add(id);
   states.set(tournamentId,{state:structuredClone(next),revision:receipt.revision});receipts.set(key,structuredClone(receipt));
   return loseReceipt?{status:'unknown'}:{status:'committed'};
  }
 };
 const reader={
  async prepareOpening(s,id,m){reads++;return openMatch(s,id,{openedAt:0,videoIds:m.videoIds});},
  async prepareSettlement(s,id){reads++;return{next:settleMatch(s,id,{now:48*H,comments:[],snapshotComplete:true})};}
 };
 return {c:createCoordinator({store,reader}),states,count:()=>reads,lose:()=>{loseReceipt=true;}};
}
const args=(tournamentId='cup',video=A)=>({tournamentId,matchId:'R1M1',attempt:1,approved:{tournamentId,matchId:'R1M1',attempt:1,videoIds:[video]}});
test('open and settlement retries replay same receipt without reading provider again',async()=>{
 const f=setup(),a=args();
 assert.equal((await f.c.open(a)).status,'committed');
 assert.equal((await f.c.open(a)).status,'already-committed');
 assert.equal((await f.c.settle(a)).status,'committed');
 assert.equal((await f.c.settle(a)).status,'already-committed');
 assert.equal(f.count(),2);assert.equal(f.states.get('cup').revision,2);
 await assert.rejects(f.c.open(args('cup',B)),/identity conflict/);
});
test('concurrent same match and cross-tournament video claims cannot both commit',async()=>{
 const f=setup(),a=args();
 const results=await Promise.allSettled([f.c.open(a),f.c.open(a)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 await assert.rejects(f.c.open(args('cup2')),/Concurrent/);
 assert.equal(f.states.get('cup2').revision,0);
});
test('ambiguous commit recovered through receipt without duplicate publication',async()=>{
 const f=setup();f.lose();
 await assert.rejects(f.c.open(args()),/unverified/);
 assert.equal((await f.c.open(args())).status,'already-committed');assert.equal(f.count(),1);
});
test('stale attempt denied before calling reader',async()=>{
 const f=setup(),a=args();
 await assert.rejects(f.c.settle(a),/Stale/);
 await assert.rejects(f.c.open({...a,attempt:2,approved:{...a.approved,attempt:2}}),/Stale/);
 assert.equal(f.count(),0);
});
