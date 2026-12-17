import test from 'node:test';
import assert from 'node:assert/strict';
import {mountDropzoneArenaPreview,DROPZONE_CRT} from '../js/ccg-c64/arena/games/dropzone/preview.mjs';
import {mountFutureCabinet} from '../js/ccg-c64/arena/view/future-cabinet.mjs';
const SITE='https://www.cheekycommodoregamer.co.uk';
const para={id:'owner-crt-more-paradroid',title:'Paradroid',format:'crt',filename:'paradroid.crt',url:'/emulator/c64/media/cartridge-replacements/paradroid.crt',bytes:65728,sha256:'996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8',approved:true};
const aztec={...para,id:'owner-crt-more-aztec-challenge',title:'Aztec Challenge',filename:'aztec-challenge.crt',url:'/emulator/c64/media/cartridge-replacements/aztec-challenge.crt',sha256:'5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795'};
function fixture({search='?arena-pilot=1',allowed=true,enabled=true,origin=SITE}={}){
 let opens=0,active=false,disposed=0,callback=null,rankedMounts=0,rankedDisposes=0;
 const listeners=new Map(),created=[];
 const win={location:{origin,pathname:'/emulator/c64/',search},CCG_ARENA_TOP5_ENABLED:enabled,CCG_SUPABASE_URL:'https://lcslgxpgmttaexsorxik.supabase.co',ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session:null}})}})},addEventListener(k,f){if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k).add(f);},removeEventListener(k,f){listeners.get(k)?.delete(f);}};
 const doc={defaultView:win,visibilityState:'hidden',createElement(tag){const set=new Set();let txt='';const e={tag,ownerDocument:doc,children:[],attrs:{},classList:{toggle(k,v){if(v)set.add(k);else set.delete(k);},contains:k=>set.has(k)},append(...v){this.children.push(...v);},replaceChildren(...v){this.children=v;txt='';},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k]??null;},hasAttribute(k){return Object.hasOwn(this.attrs,k);},removeAttribute(k){delete this.attrs[k];},addEventListener(){},removeEventListener(){},remove(){this.removed=true;},insertAdjacentElement(_where,v){this.children.push(v);},get textContent(){return txt+this.children.map(c=>c.textContent).join('');},set textContent(v){txt=String(v);this.children=[];}};created.push(e);return e;},createElementNS(_ns,t){return this.createElement(t);}};
 doc.head=doc.createElement('head');const stage=doc.createElement('div');
 const makeTransport=()=>({enabled:true,board:async()=>[{displayName:'Private Pilot',score:280,achievedAt:'2026-12-17T00:00:00Z'}],close(){}});
 const loadPilot=async()=>({openArenaHostedPilot:async o=>{opens++;if(!allowed)return null;active=true;callback=o.onRevoked;return {get active(){return active;},makeTransport,dispose(){if(active){active=false;disposed++;}}};}});
 const loadRanked=async()=>({mountParadroidRankedCabinet:o=>{rankedMounts++;assert.equal(o.makeTransport,makeTransport);assert.equal(o.pilot,true);o.board.textContent='Private Pilot 280';return {filterNativeFire:b=>b|16,observe(){},scoreNote:()=> 'SCORE ACCEPTED',dispose(){rankedDisposes++;}};}});
 const revoke=()=>{active=false;callback?.();};
 const media=entry=>({entry,bytes:new Uint8Array(entry.bytes),subtle:{digest:async()=>Uint8Array.from(entry.sha256.match(/../g),v=>parseInt(v,16))}});
 const args={stage,doc,isCurrent:()=>true,loadPilot};
 const find=cls=>created.find(e=>e.className===cls&&!e.removed);
 return {win,stage,find,loadPilot,loadRanked,revoke,stats:()=>({opens,disposed,rankedMounts,rankedDisposes}),drop:entry=>mountDropzoneArenaPreview({...args,...media(entry??{...DROPZONE_CRT,approved:true}),websiteOrigin:origin}),future:entry=>mountFutureCabinet({...args,...media(entry??para),loadRanked,load:async()=>doc.createElement('link')})};
}
test('Dropzone denied or normal entry retains local cabinet without scoring controls',async()=>{
 for(const opts of [{allowed:false},{search:''},{enabled:false},{origin:'https://other.invalid'}]){
  const x=fixture(opts),c=await x.drop();assert(c);assert.equal(c.filterNativeFire,null);assert.equal(x.find('ccg-arena-entry'),undefined);assert.equal(x.stats().opens,opts.allowed===false?1:0);c.dispose();
 }
});
test('Dropzone authorized mount clears private leaderboard, refresh and entry on revocation',async()=>{
 const x=fixture(),c=await x.drop();assert(c);await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();
 assert.equal(x.stats().opens,1);assert.equal(typeof c.filterNativeFire,'function');
 assert(x.find('ccg-arena-entry'));assert.match(x.find('ccg-arena-preview').textContent,/PRIVATE QUALIFICATION/);
 x.revoke();
 assert.equal(c.filterNativeFire(239),239);assert.equal(x.find('ccg-arena-entry'),undefined);
 const section=x.find('ccg-arena-preview');assert.match(section.textContent,/QUALIFICATION ACCESS ENDED/);
 assert.doesNotMatch(section.textContent,/Private Pilot|REFRESH TOP 5/);
 assert.doesNotMatch(x.find('ccg-arena-cabinet-board').textContent,/Private Pilot/);
 c.dispose();
});
test('Paradroid authorized mount revokes both ranked display and native input interception immediately',async()=>{
 const x=fixture(),c=await x.future();assert(c);assert.equal(c.filterNativeFire(239),255);assert.equal(x.stats().rankedMounts,1);
 assert.match(x.find('ccg-future-local-board').textContent,/Private Pilot/);
 x.revoke();assert.equal(c.filterNativeFire(239),239);
 assert.equal(x.find('ccg-future-local-board').textContent,'QUALIFICATION ACCESS ENDED · LOCAL PLAY ONLY');
 assert.match(x.find('ccg-future-local-score').textContent,/LOCAL · NOT SUBMITTED/);
 assert.equal(x.stats().rankedDisposes,1);c.dispose();assert.equal(x.stats().rankedDisposes,1);
});
test('Paradroid denied pilot and Aztec never mount ranked controller',async()=>{
 for(const [options,entry,opens] of [[{allowed:false},para,1],[{search:''},para,0],[{},aztec,0]]){
  const x=fixture(options),c=await x.future(entry);assert(c);assert.equal(c.filterNativeFire,null);assert.equal(x.stats().opens,opens);assert.equal(x.stats().rankedMounts,0);c.dispose();
 }
});
