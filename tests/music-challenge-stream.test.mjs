import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createMusicChallenge} from '../music-challenge/engine.mjs';
import {tracks,grants} from '../music-challenge/tracks.mjs';
import {approved} from '../music-challenge/stream-access.mjs';
import {createPlayer,streamUrl} from '../music-challenge/player.mjs';
import {soundtrackAvailable} from '../music-challenge/release-config.mjs';

const window={};
vm.runInNewContext(readFileSync(new URL('../js/ccg-game-music-player.js',import.meta.url),'utf8'),{window});
const {buildTrackUrl}=window.ccgGameMusic;
const track=tracks[0];
const at=Date.parse('2026-12-30T10:00:00Z');
const example={gameKey:track.id,gameSlug:track.slug,source:'ccg-r2',scope:'website',revokedAt:null,
  status:'approved',reviewRef:'fixture-only',composition:true,recording:true,clipMs:8000,
  validFrom:'2026-12-29T00:00:00Z',validUntil:'2026-12-31T00:00:00Z'};

test('only explicitly approved current website streaming grants qualify',()=>{
  assert.equal(approved(track,[example],at),true);
  for(const delta of [{composition:false},{recording:false},{reviewRef:''},{scope:'youtube'},{scope:'livestream'},
    {source:'local'},{clipMs:9000},{revokedAt:'yesterday'},{validFrom:'2027-01-01'},{validUntil:'2026-12-30T10:00:02Z'},
    {gameSlug:'other'},{gameKey:'other'},{status:'pending'}])
    assert.equal(approved(track,[{...example,...delta}],at),false);
  assert.equal(approved(track,[example,example],at),false);
  assert.equal(approved(track,[],at),false);
  assert.equal(soundtrackAvailable(new URL('https://example.com/?enable=true')),false);
  if(soundtrackAvailable(new URL('https://www.cheekycommodoregamer.co.uk/music-challenge/'))){
    const usable=tracks.filter(t=>approved(t,grants));
    for(const mode of ['game','composer','year','system'])createMusicChallenge({tracks:usable,mode});
  }
});
test('game page helper matches all reviewed canonical slugs, including both platforms',()=>{
  const games=JSON.parse(readFileSync(new URL('../games/games.json',import.meta.url)));
  assert.deepEqual(tracks.map(t=>t.slug).sort(),games.map(t=>t.slug).sort());
  assert.equal(tracks.length,669);
  assert.equal(tracks.filter(t=>t.composer).length,510);
  assert.ok(tracks.every(t=>approved(t,grants,at)));
  assert.equal(tracks.filter(t=>t.system==='AMIGA').length,105);
  for(const t of tracks)assert.ok(streamUrl(t,buildTrackUrl).endsWith('/'+t.slug+'.mp3'));
  assert.throws(()=>streamUrl({...track,slug:'../unapproved'},buildTrackUrl));
  assert.throws(()=>streamUrl(track,()=> 'https://example.com/'+track.slug+'.mp3'));
});
for(const mode of ['game','composer','year','system'])test(mode+' uses ten different tracks, distinct options and a clock tied to playback',()=>{
  const recent=[];
  let now=0;
  for(let set=0;set<3;set++){
    const round=createMusicChallenge({tracks,recent,mode,clock:()=>now,random:()=>.4});
    const systems=new Set();
    for(let i=1;i<=10;i++){
      assert.equal(round.next().phase,'loading');
      const t=round.cue();
      assert.ok(!recent.includes(t.id));
      if(mode==='composer')assert.ok(t.composer.trim());
      recent.push(t.id);systems.add(t.system);
      assert.equal(round.answer(t.id).phase,'loading');
      now+=20000;
      assert.equal(round.begin('wrong').phase,'loading');
      const state=round.begin(t.id);
      assert.equal(state.remainingMs,15000);
      assert.equal(new Set(state.options.map(o=>o.title)).size,mode==='system'?2:4);
      now+=2000;
      assert.equal(round.begin(t.id).remainingMs,13000);
      if(i===10)now+=13000;
      const result=round.answer(t.id);
      assert.equal(result.result.points,i===10?0:113);
      assert.equal(round.answer(t.id).score,result.score);
      assert.equal(result.eligibleForSubmission,false);
    }
    assert.equal(systems.size,2);
    assert.equal(round.next().phase,'finished');
  }
});
test('incomplete selection cannot produce a misleading quiz',()=>{
  assert.throws(()=>createMusicChallenge({tracks:tracks.slice(0,8)}));
  assert.throws(()=>createMusicChallenge({tracks:tracks.slice(0,4)}));
  assert.throws(()=>createMusicChallenge({tracks:[...tracks,track]}));
  assert.throws(()=>createMusicChallenge({tracks:tracks.map(t=>({...t,composer:'same'})),mode:'composer'}));
});
test('delayed, blocked, replaced and revoked play attempts never start a stale clock',async()=>{
  const audio=[];
  let starts=0,errors=0,allowed=true,left=15000;
  const player=createPlayer({createAudio:()=>{
    const a={play(){return new Promise((resolve,reject)=>Object.assign(a,{resolve,reject}));},
      pause(){a.stopped=true;},removeAttribute(){},load(){}};
    audio.push(a);
    return a;
  },buildTrackUrl,meter:()=>{}});
  const play=()=>player.play(track,{allowed:()=>allowed,started:()=>starts++,remaining:()=>left,failed:()=>errors++});
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  play();play();
  audio[0].resolve();await flush();
  assert.equal(starts,0);assert.ok(audio[0].stopped);
  audio[1].reject();await flush();assert.equal(errors,1);
  play();allowed=false;audio[2].resolve();await flush();assert.equal(errors,2);
  play();assert.equal(audio.length,3);assert.equal(errors,3);
  allowed=true;play();left=0;audio[3].resolve();await flush();assert.ok(audio[3].stopped);
  assert.equal(starts,0);
  left=15000;play();audio[4].resolve();await flush();assert.equal(starts,1);
  assert.match(audio[4].src,/#t=0,8$/);
  audio[4].currentTime=8;audio[4].ontimeupdate();assert.ok(audio[4].stopped);
});
test('a failed tune can be replaced without losing points or advancing the round',()=>{
  const quiz=createMusicChallenge({tracks,mode:'game',clock:()=>5});
  quiz.next();const first=quiz.cue();
  quiz.begin(first.id);assert.equal(quiz.replaceUnavailable(),false);
  quiz.answer(first.id);quiz.next();const second=quiz.cue();
  assert.equal(quiz.replaceUnavailable(),true);
  const spare=quiz.cue();
  assert.equal(spare.system,second.system);
  assert.ok(![first.id,second.id].includes(spare.id));
  assert.equal(quiz.begin(second.id).phase,'loading');
  const s=quiz.begin(spare.id);
  assert.deepEqual([s.round,s.score,s.remainingMs],[2,115,15000]);
});
test('Creatures seeks past the intro for both first play and replay, then stops at 23 seconds',async()=>{
  const track=tracks.find(t=>t.slug==='creatures');
  let audio,starts=0;
  const player=createPlayer({buildTrackUrl,meter:()=>{},createAudio:()=>audio={
    duration:60,currentTime:0,async play(){this.onloadedmetadata();},
    pause(){this.stopped=true;},removeAttribute(){},load(){}
  }});
  for(let i=1;i<=2;i++){
    player.play(track,{allowed:()=>true,started:()=>starts++,remaining:()=>15000,failed:assert.fail});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(starts,i);
    assert.match(audio.src,/creatures\.mp3#t=15,23$/);
    assert.equal(audio.currentTime,15);
    audio.ontimeupdate();assert.ok(!audio.stopped);
    audio.currentTime=23;audio.ontimeupdate();assert.ok(audio.stopped);
  }
});

const syntheticTrack={slug:'fixture-track'};
const earlyEndFlush=()=>new Promise(resolve=>setImmediate(resolve));
function earlyEndFixture(){
 let audio,starts=0,stops=0,failures=[],meter=[];
 const player=createPlayer({buildTrackUrl,meter:on=>meter.push(on),createAudio:()=>audio={
   currentTime:0,play(){return new Promise(resolve=>audio.resolve=resolve);},
   pause(){stops++;},removeAttribute(){},load(){}
 }});
 const play=()=>player.play(syntheticTrack,{allowed:()=>true,started:()=>starts++,remaining:()=>15000,failed:v=>failures.push(v)});
 return {player,play,get audio(){return audio},get starts(){return starts},get stops(){return stops},failures,meter};
}
for(const event of ['ended','clip-boundary'])test('early '+event+' requests replacement instead of leaving loading locked',async()=>{
 const f=earlyEndFixture();f.play();
 if(event==='ended')f.audio.onended();
 else{f.audio.currentTime=8;f.audio.ontimeupdate();}
 f.audio.resolve();await earlyEndFlush();
 assert.deepEqual(f.failures,[true]);
 assert.equal(f.starts,0);assert.equal(f.stops,1);assert.ok(!f.meter.includes(true));
});
test('normal clip completion after the question begins is not a replacement',async()=>{
 const f=earlyEndFixture();f.play();f.audio.resolve();await earlyEndFlush();
 assert.equal(f.starts,1);
 f.audio.onended();
 assert.deepEqual(f.failures,[]);assert.equal(f.stops,1);
});
test('quit ignores stale early completion and play resolution',async()=>{
 const f=earlyEndFixture();f.play();const ended=f.audio.onended;
 f.player.stop();ended();f.audio.resolve();await earlyEndFlush();
 assert.equal(f.starts,0);assert.deepEqual(f.failures,[]);
});
test('already-ended media cannot start the timer if its event is still queued',async()=>{
 const f=earlyEndFixture();f.play();f.audio.ended=true;f.audio.resolve();await earlyEndFlush();
 assert.equal(f.starts,0);assert.deepEqual(f.failures,[true]);assert.equal(f.stops,1);
});
