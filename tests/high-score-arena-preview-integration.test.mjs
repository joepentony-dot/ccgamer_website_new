import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  verifyCrossfirePreviewMedia, mountCrossfirePreview
} from '../js/ccg-c64/arena-preview.js';
import { SIERRA_CROSSFIRE_CRT } from '../js/ccg-c64/game-catalog.js';

const entry={
  ...SIERRA_CROSSFIRE_CRT,
  approved:true,preferOverOtherFormats:true
};
const bytes=new Uint8Array(SIERRA_CROSSFIRE_CRT.bytes);
const validSHA=Buffer.from(entry.sha256,'hex');
const fakeCrypto={
  digest:async (_algo,input)=>{
    assert.equal(input,bytes);
    return validSHA.buffer.slice(validSHA.byteOffset,validSHA.byteOffset+validSHA.byteLength);
  }
};

test('normal verified Sierra CRT LOAD enables Arena without a special URL',()=>{
  const app=readFileSync(new URL('../js/ccg-c64/app.js',import.meta.url),'utf8');
  assert.doesNotMatch(app,/arenaPreviewRequested|ccg_arena_preview/);
  assert.match(app,/if \(!screenStage \|\| !isVerifiedSierraCrossfireCrt\(entry\)\) return;/);
  assert.match(app,/if \(queued && isVerifiedSierraCrossfireCrt\(entry\)\)/);
});

test('exact SHA-verified Sierra Online CRT only; Tron and old Atlantis PRG are refused',async()=>{
  assert.equal(await verifyCrossfirePreviewMedia(entry,bytes,fakeCrypto),true);
  for(const invalid of [
    {...entry,id:'archive-02121',format:'prg'},
    {...entry,id:'archive-02122',format:'prg'},
    {...entry,title:'Crossfire'}, {...entry,url:'/emulator/c64/media/fake.crt'},
    {...entry,bytes:23637},{...entry,approved:false},
    {...entry,preferOverOtherFormats:false},{...entry,sha256:'a'.repeat(64)}
  ]) assert.equal(await verifyCrossfirePreviewMedia(invalid,bytes,fakeCrypto),false);
  assert.equal(await verifyCrossfirePreviewMedia(entry,bytes.subarray(0,50),fakeCrypto),false);
  assert.equal(await verifyCrossfirePreviewMedia(entry,bytes,{
    digest:async()=>new Uint8Array(32).buffer
  }),false);
  assert.equal(await verifyCrossfirePreviewMedia(entry,bytes,null),false);
});

class FakeElement {
  constructor(doc,tag){
    this.ownerDocument=doc;this.tag=tag;this.children=[];this.events=new Map();
    this.attributes={};this.textContent='';this.removed=false;
  }
  setAttribute(name,value){this.attributes[name]=String(value);}
  removeAttribute(name){delete this.attributes[name];}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=[...items];}
  insertAdjacentElement(_where,node){this.after=node;}
  addEventListener(name,handler){this.events.set(name,handler);}
  click(){this.events.get('click')?.();}
  remove(){this.removed=true;}
  find(predicate){
    if(predicate(this))return this;
    for(const child of this.children){const found=child.find(predicate);if(found)return found;}
    return null;
  }
}
function fakeDocument(){
  const doc={
    createElement(tag){return new FakeElement(doc,tag);},
    createElementNS(_ns,tag){return new FakeElement(doc,tag);}
  };
  doc.head=doc.createElement('head');
  return doc;
}

function assertEmptyCommunityTopTen(slots){
  assert.equal(slots.children.length,10);
  for(const [i,row] of slots.children.entries()){
    assert.equal(row.tag,'li');
    assert.equal(row.children[0].textContent,'#'+(i+1)+' —');
    assert.equal(row.children[1].textContent,'—',
      'Unverified local points must never enter any community rank');
  }
}

test('Sierra CRT gets neon frame and empty rankings, never an invented score',async()=>{
  const doc=fakeDocument(),stage=doc.createElement('div');
  let boardRequests=0;
  const candidate=await mountCrossfirePreview({
    entry,bytes,stage,doc,subtle:fakeCrypto,
    scoreFetchImpl:async()=>{boardRequests++;throw new Error('Closed preview must not fetch scores');}
  });
  assert(candidate);
  const panel=stage.after;
  assert.equal(panel.attributes['data-ccg-arena-preview'],'crossfire');
  assert.equal(stage.attributes['data-ccg-arena-frame'],'crossfire');
  assert.equal(doc.head.children.length,1);
  assert.equal(panel.find(x=>x.tag==='p'&&x.textContent==='SIERRA ONLINE CRT · SCORE SUBMISSIONS DISABLED')!==null,true);
  assert.equal(panel.find(x=>x.tag==='p'&&x.textContent==='PRESS F1 TO START')!==null,true);
  assert.equal(panel.find(x=>x.tag==='p'&&x.textContent==='CRT SCORE DETECTION NOT YET VERIFIED')!==null,true);
  const slots=panel.find(x=>x.tag==='ol');
  assertEmptyCommunityTopTen(slots);
  const buttons=[];
  (function visit(n){if(n.tag==='button')buttons.push(n);for(const child of n.children)visit(child);})(panel);
  assert.equal(buttons.length,1,'Top Ten only; no unsupported challenge board');
  assert.equal(buttons[0].textContent,'TOP 10');
  assert.equal(buttons[0].attributes['aria-pressed'],'true');
  const assertClosed=()=>{
    assert(panel.find(x=>x.tag==='small'&&x.textContent==='SCORING CLOSED'),
      'Default-off scoring is intentionally closed, not a transport outage');
    assert.equal(panel.find(x=>x.tag==='small'&&x.textContent==='LEADERBOARD UNAVAILABLE'),null);
    assertEmptyCommunityTopTen(panel.find(x=>x.tag==='ol'));
  };
  assertClosed();
  buttons[0].click();
  await Promise.resolve();
  assertClosed();
  assert.equal(boardRequests,0,'Clicking the closed leaderboard must not request scores');
  candidate.observe(new Uint8Array(65536));
  assert(panel.find(x=>x.tag==='p'&&x.textContent==='CRT SCORE DETECTION NOT YET VERIFIED'));
  candidate.invalidate();
  assert(panel.find(x=>x.tag==='p'&&x.textContent.includes('NO SCORE RECORDED')));
  candidate.dispose();
  assert.equal(panel.removed,true);
  assert.equal(doc.head.children[0].removed,true);
  assert.equal(stage.attributes['data-ccg-arena-frame'],undefined);
  candidate.dispose();
});

test('even injected backend readers and attempt factories cannot use PRG-era records on CRT',async()=>{
  let reads=0,handshakes=0;
  const doc=fakeDocument(),stage=doc.createElement('div');
  const candidate=await mountCrossfirePreview({
    entry,bytes,stage,doc,subtle:fakeCrypto,
    publicBoardRead:async()=>{reads++;return {rows:[{rank:1,name:'Wrong PRG',score:2325}]};},
    arenaAttemptFactory:async()=>{handshakes++;return {enabled:true};}
  });
  assert(candidate);
  await Promise.resolve();await Promise.resolve();
  assert.equal(reads,0);
  assert.equal(handshakes,0);
  assert.equal(stage.after.find(x=>x.tag==='span'&&x.textContent?.includes('Wrong PRG')),null);
  candidate.observe(new Uint8Array(65536));
  candidate.dispose();
});

test('stale or invalid CRT media cannot attach a frame',async()=>{
  const doc=fakeDocument(),stage=doc.createElement('div');
  let current=true;
  const stale=mountCrossfirePreview({
    entry,bytes,stage,doc,
    subtle:{async digest(...args){
      const hash=await fakeCrypto.digest(...args);
      current=false;
      return hash;
    }},
    isCurrent:()=>current
  });
  assert.equal(await stale,null);
  assert.equal(stage.after,undefined);
  assert.equal(doc.head.children.length,0);
  const wrong=await mountCrossfirePreview({
    entry:{...entry,id:'archive-02122'},bytes,stage,doc,subtle:fakeCrypto
  });
  assert.equal(wrong,null);
  assert.equal(doc.head.children.length,0);
});

test('browser selection and source forbid legacy PRG or score submission',async()=>{
  const { ARENA_CROSSFIRE_PROFILE }=await import('../js/ccg-c64/arena/arena-game-profiles.mjs');
  assert.equal(ARENA_CROSSFIRE_PROFILE.publicSubmissionEnabled,false);
  assert.equal(ARENA_CROSSFIRE_PROFILE.media.format,'crt');
  const source=readFileSync(new URL('../js/ccg-c64/arena-preview.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/CrossfireAutomaticAttempt|readHelioHostArenaBoard|createArenaDiagnosticObserver/);
  assert.doesNotMatch(source,/\.from\s*\(\s*['"]ccg_arena_attempts|\.insert\(|\.upsert\(/);
  const app=readFileSync(new URL('../js/ccg-c64/app.js',import.meta.url),'utf8');
  assert.doesNotMatch(app,/arenaPreviewRequested|ccg_arena_preview/);
  assert.match(app,/if \(queued && isVerifiedSierraCrossfireCrt\(entry\)\)/);
  assert.doesNotMatch(app,/arenaSubmissionRequested|arenaArchiveEntry|if \\(queued && entry\\.id === "archive-02121"\\)/);
  assert.match(app,/formerCrossfireArchiveEntry/,
    'Only the verified historical bookmark ID may be retained, never a PRG Arena mount');
  assert.match(app,/async function queueMedia\([^]*?clearArenaPreview\(\)/);
  assert.match(app,/function resetMachine\([^]*?clearArenaPreview\(\)/);
  assert.match(app,/async function loadGameVaultSlot\([^]*?clearArenaPreview\(\)/);
});


test('authentic Sierra CRT score 000010 is displayed locally without inventing ranked scores',async()=>{
  // Values reproduce screen-memory and custom glyph strips from real 65,728
  // byte Sierra cartridge captures 44340060196 (two independent 10-point runs).
  // No simulated backend score row or manual score submission is ever created.
  const hud=(score)=>{
    const ram=new Uint8Array(65536);
    for(const [row,value] of [[0,20],[1,21],[3,22],[4,23],
      [13,20],[14,21],[16,22],[17,23]])ram[0x400+row*40+39]=value;
    ram.set([126,255,231,231,231,255,126,0],0x2800);
    ram.set([126,231,231,126,231,231,126,0],0x2840);
    for(const [rows,value] of [
      [[19,20,21,22,23,24],score],[[6,7,8,9,10,11],score]
    ])String(value).padStart(6,'0').split('').forEach((digit,i)=>{
      ram[0x400+rows[i]*40+39]=Number(digit);
    });
    return ram;
  };
  const doc=fakeDocument(),stage=doc.createElement('div');
  const candidate=await mountCrossfirePreview({entry,bytes,stage,doc,subtle:fakeCrypto});
  assert(candidate);
  const panel=stage.after;
  const value=panel.find(x=>x.tag==='strong' && x.attributes['aria-label']?.includes('local score'));
  assert(value);
  assert.equal(value.textContent,'—');
  candidate.observe(hud(0));
  assert.equal(value.textContent,'000000');
  candidate.observe(hud(10));
  assert.equal(value.textContent,'000010');
  assert(panel.find(x=>x.tag==='p' && x.textContent.includes('NOT VERIFIED OR SUBMITTED')));
  const slots=panel.find(x=>x.tag==='ol');
  assertEmptyCommunityTopTen(slots);
  assert(slots.children.every(x=>!String(x.textContent||'').includes('000010')));
  candidate.observe(new Uint8Array(65536)); // unrelated RAM fails closed
  assert.equal(value.textContent,'000010');
  candidate.invalidate();
  assert.equal(value.textContent,'—');
  candidate.dispose();
});


test('one-click Sierra link waits for genuine GAME OVER and taps F1 once, without publishing scores',async()=>{
  const ram=(score=0,over=false)=>{
    const bytes=new Uint8Array(65536);
    for(const [row,glyph] of [[0,20],[1,21],[3,22],[4,23],
                             [13,20],[14,21],[16,22],[17,23]]) {
      bytes[0x400+row*40+39]=glyph;
    }
    bytes.set([126,255,231,231,231,255,126,0],0x2800);
    bytes.set([126,231,231,126,231,231,126,0],0x2840);
    for(const firstRow of [6,19]) {
      [...String(score).padStart(6,'0')].forEach((digit,i)=>{
        bytes[0x400+(firstRow+i)*40+39]=Number(digit);
      });
    }
    if(over)for(const [col,glyph] of [[10,19],[11,10],[12,252],
      [13,10],[14,253],[15,10],[16,23],[20,0],[21,10],
      [22,254],[23,10],[24,23],[25,10],[26,22]]) {
      bytes[0x400+13*40+col]=glyph;
    }
    return bytes;
  };
  const doc=fakeDocument(),stage=doc.createElement('div'),calls=[];
  const controller=await mountCrossfirePreview({
    entry,bytes,stage,doc,subtle:fakeCrypto,
    launchQuery:'?game='+entry.id+'&autoplay=1&start=1',
    startF1:()=>{calls.push('pressF1');return true;},
    releaseF1:()=>{calls.push('releaseF1');}
  });
  assert(controller);
  assert.equal(controller.oneClickEnabled,true);
  for(let i=0;i<120;i++)controller.observe(ram(0));
  assert.deepEqual(calls,[],'SierraVision/active screen must not start automatically');
  for(let i=0;i<24;i++)controller.observe(ram(0,true));
  assert.deepEqual(calls,[],'must wait for stable genuine GAME OVER');
  controller.observe(ram(0,true));
  assert.deepEqual(calls,['pressF1']);
  for(let i=0;i<8;i++)controller.observe(ram(0,true));
  assert.deepEqual(calls,['pressF1','releaseF1']);
  controller.observe(ram(0));
  controller.observe(ram(10));
  for(let i=0;i<25;i++)controller.observe(ram(10,true));
  const panel=stage.after;
  assert(panel.find(x=>x.tag==='p'&&x.textContent==='PRESS F1 TO START'));
  assert(panel.find(x=>x.tag==='p'&&x.textContent.includes('GAME OVER · LOCAL FINAL')));
  assert(panel.find(x=>x.tag==='strong'&&x.textContent==='000010'));
  assert.deepEqual(calls,['pressF1','releaseF1']);
  const ranks=panel.find(x=>x.tag==='ol');
  assertEmptyCommunityTopTen(ranks);
  assert(ranks.children.every(x=>!String(x.textContent||'').includes('000010')));
  controller.dispose();
});
test('normal deep links and Crossfire-Tron can never invoke Sierra automatic F1',async()=>{
  const doc=fakeDocument(),stage=doc.createElement('div'),calls=[];
  const callbacks={
    startF1:()=>{calls.push('press');return true;},
    releaseF1:()=>{calls.push('release');}
  };
  const controller=await mountCrossfirePreview({
    entry,bytes,stage,doc,subtle:fakeCrypto,
    launchQuery:'?game='+entry.id+'&autoplay=1',
    ...callbacks
  });
  assert(controller);
  assert.equal(controller.oneClickEnabled,false);
  controller.observe(new Uint8Array(65536));
  controller.dispose();
  assert.deepEqual(calls,[]);
  const wrong=await mountCrossfirePreview({
    entry:{...entry,id:'archive-02122'},bytes,stage,doc,subtle:fakeCrypto,
    launchQuery:'?game=archive-02122&autoplay=1&start=1',
    ...callbacks
  });
  assert.equal(wrong,null);
  assert.deepEqual(calls,[]);
});
test('manual F1 and media disposal cancel one-click key holds safely',async()=>{
  const base=(n)=>{
    const b=new Uint8Array(65536);
    for(const [row,glyph] of [[0,20],[1,21],[3,22],[4,23],
      [13,20],[14,21],[16,22],[17,23]])b[0x400+row*40+39]=glyph;
    b.set([126,255,231,231,231,255,126,0],0x2800);
    b.set([126,231,231,126,231,231,126,0],0x2840);
    for(const first of [6,19])for(let i=0;i<6;i++)
      b[0x400+(first+i)*40+39]=Number(String(n).padStart(6,'0')[i]);
    for(const [col,value] of [[10,19],[11,10],[12,252],[13,10],
      [14,253],[15,10],[16,23],[20,0],[21,10],[22,254],
      [23,10],[24,23],[25,10],[26,22]])b[0x400+13*40+col]=value;
    return b;
  };
  const doc=fakeDocument(),stage=doc.createElement('div'),calls=[];
  const x=await mountCrossfirePreview({entry,bytes,stage,doc,subtle:fakeCrypto,
    launchQuery:'?game='+entry.id+'&autoplay=1&start=1',
    startF1:()=>{calls.push('press');return true;},
    releaseF1:()=>{calls.push('release');}
  });
  for(let i=0;i<25;i++)x.observe(base(0));
  assert.deepEqual(calls,['press']);
  x.dispose();
  assert.deepEqual(calls,['press','release']);
  x.dispose();
  assert.deepEqual(calls,['press','release']);
  assert.equal(stage.after.removed,true);
});

test('Sierra phone Arena is hidden at insertion, even before CSS and immersive play',async()=>{
  const doc=fakeDocument(),stage=doc.createElement('div'),consoleEl=doc.createElement('div'),toggle=doc.createElement('button');
  const classes=()=>{const values=new Set();return {contains:key=>values.has(key),toggle:(key,on)=>on?values.add(key):values.delete(key)};};
  consoleEl.classList=classes();
  consoleEl.querySelector=()=>toggle;
  toggle.removeEventListener=(name)=>toggle.events.delete(name);
  stage.closest=()=>consoleEl;
  const media=doc.createElement('media');
  media.matches=true;
  media.removeEventListener=(name)=>media.events.delete(name);
  doc.defaultView={matchMedia:()=>media};
  const create=doc.createElement;
  doc.createElement=tag=>{const el=create(tag);el.classList=classes();return el;};
  const originalInsert=stage.insertAdjacentElement.bind(stage);
  let hiddenAtInsertion=false;
  stage.insertAdjacentElement=(where,node)=>{hiddenAtInsertion=node.hidden;originalInsert(where,node);};
  const controller=await mountCrossfirePreview({entry,bytes,stage,doc,subtle:fakeCrypto});
  assert(controller);
  const panel=stage.after;
  assert.equal(hiddenAtInsertion,true);
  assert.equal(panel.hidden,true);
  assert.equal(toggle.hidden,true);
  toggle.click();
  assert.equal(panel.hidden,true);
  doc.head.children[0].events.get('load')();
  assert.equal(toggle.hidden,false);
  toggle.click();
  assert.equal(panel.hidden,true,'CSS ready alone must not expose a startup panel');
  consoleEl.classList.toggle('is-mobile-playing',true);
  toggle.click();
  assert.equal(panel.hidden,false);
  assert.equal(toggle.attributes['aria-expanded'],'true');
  toggle.click();
  assert.equal(panel.hidden,true);
  toggle.click();
  consoleEl.classList.toggle('is-mobile-playing',false);
  controller.syncMobileVisibility();
  assert.equal(panel.hidden,true);
  media.matches=false;media.events.get('change')();
  assert.equal(panel.hidden,false,'Desktop/tablet presentation remains available');
  media.matches=true;media.events.get('change')();
  assert.equal(panel.hidden,true);
  assert.equal(toggle.attributes['aria-expanded'],'false');
  controller.dispose();
  assert.equal(panel.removed,true);
  assert.equal(toggle.hidden,true);
  assert.equal(media.events.has('change'),false);
});

test('Sierra hidden panel cannot be painted by lazy Arena CSS',()=>{
  const css=readFileSync(new URL('../resources/css/ccg-high-score-arena-preview.css',import.meta.url),'utf8');
  assert.match(css,/\.ccg-arena-preview\[data-ccg-arena-preview="crossfire"\]\[hidden\]\s*\{\s*display:\s*none\s*!important/);
});
