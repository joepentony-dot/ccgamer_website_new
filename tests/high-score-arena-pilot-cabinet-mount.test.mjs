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
 assert.equal(c.filterNativeFire(239),255,'active private admission retains title boot masking');
 x.revoke();
 for(const byte of [239,255,238,254,223,0])assert.equal(c.filterNativeFire(byte),byte,'revocation restores native input');
assert.equal(x.find('ccg-arena-entry'),undefined);
 const section=x.find('ccg-arena-preview');assert.match(section.textContent,/QUALIFICATION ACCESS ENDED/);
 assert.doesNotMatch(section.textContent,/Private Pilot|PRIVATE TEST TOP|REFRESH TOP (5|10)/);
 const bezel=x.find('ccg-arena-cabinet-board');
 const lower=x.find('ccg-arena-preview__board').children[0];
 for(const board of [bezel,lower]){
  assert.equal(board.children[0].textContent,'COMMUNITY TOP 10');
  assert.equal(board.children[1].children.length,10);
  assert.equal(board.children[2].textContent,'PRIVATE ACCESS ENDED');
  assert.doesNotMatch(board.textContent,/Private Pilot|280|PRIVATE TOP/);
 }
 c.dispose();assert.equal(c.filterNativeFire(239),239);
});
test('Paradroid authorized mount revokes both ranked display and native input interception immediately',async()=>{
 const x=fixture(),c=await x.future();assert(c);assert.equal(c.filterNativeFire(239),255);assert.equal(x.stats().rankedMounts,1);
 assert.match(x.find('ccg-future-local-board').textContent,/Private Pilot/);
 x.revoke();assert.equal(c.filterNativeFire(239),239);
 const bezel=x.find('ccg-future-local-board'),lower=x.find('ccg-future-board-below ccg-arena-board ccg-arena-board--community');
 for(const board of [bezel,lower]){
  assert.equal(board.children[0].textContent,'COMMUNITY TOP 10');
  assert.equal(board.children[1].children.length,10);
  assert.equal(board.children[2].textContent,'PRIVATE ACCESS ENDED');
  assert.doesNotMatch(board.textContent,/Private Pilot|280|PRIVATE TOP/);
 }
 assert.match(x.find('ccg-future-local-score').textContent,/LOCAL · NOT SUBMITTED/);
 assert.equal(x.stats().rankedDisposes,1);c.dispose();assert.equal(x.stats().rankedDisposes,1);
});
test('Paradroid denied pilot and Aztec never mount ranked controller',async()=>{
 for(const [options,entry,opens] of [[{allowed:false},para,1],[{search:''},para,0],[{},aztec,0]]){
  const x=fixture(options),c=await x.future(entry);assert(c);assert.equal(c.filterNativeFire,null);assert.equal(x.stats().opens,opens);assert.equal(x.stats().rankedMounts,0);c.dispose();
 }
});


test('automatic entry follows mobile SCORE state and closes on new gameplay without losing status',async()=>{
 const {createArenaAutomaticEntryPanel}=await import('../js/ccg-c64/arena/view/arena-entry-panel.mjs');
 let observer,disconnected=false,mediaListener;
 const media={matches:true,addEventListener(_k,f){mediaListener=f;},removeEventListener(){mediaListener=null;}};
 function element(){return {children:[],attrs:{},events:{},style:{setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}},append(...v){this.children.push(...v);},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k]??null;},addEventListener(k,f){this.events[k]=f;},removeEventListener(k){delete this.events[k];},click(){this.events.click?.();},remove(){this.removed=true;}};}
 const button=element();button.setAttribute('aria-expanded','false');button.addEventListener('click',()=>{button.setAttribute('aria-expanded',button.getAttribute('aria-expanded')==='true'?'false':'true');observer?.();});
 const stage={closest:()=>({querySelector:()=>button}),insertAdjacentElement(_where,p){this.panel=p;}};
 const win={matchMedia:()=>media,MutationObserver:class{constructor(f){observer=f;}observe(){}disconnect(){disconnected=true;observer=null;}},addEventListener(){},removeEventListener(){}};
 const participation={getState:()=>({mode:'ranked',memberId:'member',displayName:'Player'})};
 const controller=createArenaAutomaticEntryPanel({doc:{createElement:element},stage,game:'Crossfire',gameKey:'c64-crossfire-sierra-online',win,participation,makeBestTransport:()=>null});
 const panel=stage.panel,close=panel.children.find(e=>e.textContent==='CLOSE');
 assert.equal(panel.hidden,true);assert.equal(panel.style.display,'none');
 button.click();assert.equal(panel.hidden,false);assert.equal(panel.style.display,undefined);
 close.click();assert.equal(button.getAttribute('aria-expanded'),'false');assert.equal(panel.hidden,true);
 button.click();controller.sync(true,true);assert.equal(panel.hidden,true);
 controller.status('recorded','SCORE SAVED',100);controller.finish(100);assert.equal(panel.hidden,true);
 button.click();assert.equal(panel.hidden,false);assert(panel.children.some(e=>e.textContent==='SCORE SAVED'));
 media.matches=false;mediaListener();assert.equal(panel.hidden,false);assert.equal(close.hidden,true);
 controller.dispose();assert.equal(disconnected,true);assert.equal(mediaListener,null);assert.equal(panel.removed,true);
});
