import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../../..");
const recordedSource=fs.readFileSync(path.join(repo,"arcade/lost-sizzler/js/v10-42-r69-recorded-voices.js"),"utf8");
const directorSource=fs.readFileSync(path.join(repo,"arcade/lost-sizzler/js/v10-16-voice-director.js"),"utf8");

const aliasMatch=recordedSource.match(/aliases:Object\.freeze\((\{.*?\})\),\s*cues:/s);
const cueMatch=recordedSource.match(/cues:Object\.freeze\((\{.*\})\)\s*\}\);/s);
assert.ok(aliasMatch&&cueMatch,"recorded voice metadata must expose aliases and cues");
const aliases=JSON.parse(aliasMatch[1]);
const cues=JSON.parse(cueMatch[1]);
for(const entry of Object.entries(aliases))assert.ok(cues[entry[1]],"recorded alias "+entry[0]+" must resolve to cue "+entry[1]);
assert.equal(aliases["npc.alchemist.ready"],undefined,"trade-ready Alchemist must not reuse the obsolete artefact-worded Flask recording");

const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage"]});
try{
  const page=await browser.newPage();
  await page.setContent('<div class="system-buttons"></div>');
  await page.addScriptTag({content:[
    'window.__sfx=[];window.S={isEnabled:()=>true,sfx:key=>window.__sfx.push(key)};',
    'window.CCG_ASSET_OVERRIDES={audio:{voice:{}}};',
    'window.run={floor:1};window.mode="playing";',
    'window.p1={id:"P1",health:8,maxHealth:8};window.p2=null;',
    'window.host={enemies:[]};window.world={rooms:[]};window.W={roomAt:()=>-1};',
    'window.__voiceInstances=[];',
    'window.Audio=class{',
    'constructor(url){this.url=String(url||"");this.paused=true;this.currentTime=0;this.duration=240;this.readyState=0;this.volume=1;this.muted=false;this.preload="";this.listeners=new Map();window.__voiceInstances.push(this)}',
    'addEventListener(name,fn,opts){const list=this.listeners.get(name)||[];list.push({fn,once:Boolean(opts&&opts.once)});this.listeners.set(name,list)}',
    'removeEventListener(name,fn){const list=this.listeners.get(name)||[];this.listeners.set(name,list.filter(row=>row.fn!==fn))}',
    '_emit(name){const list=[...(this.listeners.get(name)||[])];for(const row of list){row.fn.call(this,{type:name,target:this});if(row.once)this.removeEventListener(name,row.fn)}}',
    'load(){this.readyState=1;queueMicrotask(()=>this._emit("loadedmetadata"))}',
    'play(){this.paused=false;return Promise.resolve()}',
    'pause(){this.paused=true}',
    'removeAttribute(){}',
    '};'
  ].join("\n")});
  await page.addScriptTag({content:recordedSource});
  await page.addScriptTag({content:directorSource});
  await page.evaluate(()=>document.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyA",bubbles:true})));
  await page.waitForTimeout(0);

  const results=await page.evaluate(async()=>{
    const api=window.CCGLostSizzlerVoice;
    const recorded=window.CCG_RECORDED_VOICE_SPRITE;
    const owner=window.CCG_OWNER_VOICE_SPRITE;
    if(!owner?.aliases||!owner?.cues)throw new Error("R169 owner voice metadata must load in the browser");
    const rows=[];
    // R169 replaces existing cues; only keys without a new take should use the R69 fallback.
    const keys=new Set([...Object.keys(recorded.aliases),...Object.keys(owner.aliases)]);
    for(const key of keys){
      const ownerId=owner.aliases[key],legacyId=recorded.aliases[key];
      const ownerCue=ownerId?owner.cues[ownerId]:null;
      const legacyCue=legacyId?recorded.cues[legacyId]:null;
      const pack=ownerCue?owner:recorded;
      const cue=ownerCue||legacyCue;
      if(!cue)throw new Error("recorded voice cue must exist for "+key);
      api.stop("test-reset");
      const before=window.__voiceInstances.length;
      const beforeSfx=window.__sfx.length;
      const started=api.lines[key]
        ? api.say(key,{cooldown:0,priority:100,interrupt:true})
        : api.sayDialogue(key,"Recorded cue "+key,{cooldown:0,priority:100,interrupt:true});
      await new Promise(resolve=>setTimeout(resolve,0));
      const created=window.__voiceInstances.slice(before).filter(audio=>audio.url===pack.src&&!audio.muted);
      const audio=created.length?created[created.length-1]:null;
      // R506 keeps the saved encounter key. Both owner takes speak the old
      // name, so the director must provide one alert without playing either.
      if(key==="loadula"){
        const repeated=api.say(key);
        rows.push({key,selected:"alert",started:Boolean(started),repeated,
          ownerId,takes:owner.alternates[key],created:window.__voiceInstances.length-before,
          sounds:window.__sfx.slice(beforeSfx),active:api.state.active?.key||null});
        api.stop("test-reset");
        continue;
      }
      rows.push({key,selected:ownerCue?"R169":"R69",started:Boolean(started),created:created.length,currentTime:audio?Number(audio.currentTime):null,expected:Number(cue.start)});
      api.stop("test-reset");
    }

    const beforeLevel=window.__voiceInstances.length;
    window.dispatchEvent(new CustomEvent("ccg:level-up",{detail:{level:2}}));
    await new Promise(resolve=>setTimeout(resolve,0));
    const levelPack=owner.aliases.levelUp?owner:recorded;
    const createdLevel=window.__voiceInstances.slice(beforeLevel).filter(audio=>audio.url===levelPack.src&&!audio.muted);
    const levelAudio=createdLevel.length?createdLevel[createdLevel.length-1]:null;
    const levelCurrentTime=levelAudio?Number(levelAudio.currentTime):null;
    const levelIds=owner.alternates?.levelUp||[owner.aliases.levelUp];
    const expectedLevelStarts=levelIds.map(id=>Number(owner.cues[id].start));
    api.stop("test-reset");
    return{
      rows,
      levelUp:{created:Boolean(levelAudio),currentTime:levelCurrentTime,expectedStarts:expectedLevelStarts}
    };
  });

  for(const row of results.rows){
    assert.equal(row.started,true,row.key+" must start through the real voice director");
    if(row.key==="loadula"){
      assert.equal(row.ownerId,"vc028");
      assert.deepEqual(row.takes,["vc028","vc141"],"both old owner takes remain catalogued");
      assert.deepEqual(row.sounds,["alert"],"Count Veyr must play exactly one warning");
      assert.equal(row.repeated,false,"repeat encounter must respect cooldown");
      assert.equal(row.created,0,"no legacy or alternate speech may start");
      assert.equal(row.active,null,"no stale voice may remain active");
      continue;
    }
    assert.ok(row.created>=1,row.key+" must create the selected "+row.selected+" sprite audio");
    assert.ok(Math.abs(row.currentTime-row.expected)<0.001,row.key+" must seek to its recorded cue start");
  }
  assert.equal(results.rows.filter(row=>row.selected==="R169").length,123,"every other owner key must select R169");
  assert.deepEqual(results.rows.filter(row=>row.selected==="alert").map(row=>row.key),["loadula"]);
  assert.equal(results.rows.filter(row=>row.selected==="R69").length,3,"three uncovered merchant dialogue keys must retain R69 fallback");
  assert.equal(results.levelUp.created,true,"authoritative ccg:level-up must start the R169 Level Up clip");
  assert.ok(results.levelUp.expectedStarts.some(start=>Math.abs(results.levelUp.currentTime-start)<0.001),
    "Level Up must seek to one of its R169 recorded alternate takes");
  // R176: a floor-generation trap banner arriving on the same turn as a
  // new-run event must never steal the initial recorded welcome. The actual
  // voice director is exercised against controlled Audio instances.
  const opening=await page.evaluate(async()=>{
    const api=window.CCGLostSizzlerVoice;
    api.stop("opening-regression");
    api.state.lastByKey.delete("trap");
    api.state.lastByKey.delete("trapsNearby");
    api.state.lastByKey.delete("welcome");
    const newRun={floor:1};
    window.run=newRun;window.mode="playing";
    window.dispatchEvent(new CustomEvent("ccg:run-started",{detail:{run:newRun}}));
    window.dispatchEvent(new CustomEvent("ccg:toast-shown",{detail:{title:"TRAP ACTIVE",text:"Generated hazard room warning."}}));
    const immediate=api.state.active?.key||null;
    await new Promise(resolve=>setTimeout(resolve,260));
    const result={immediate,after:api.state.active?.key||null,
      welcomePlayed:api.state.lastByKey.has("welcome"),trapPlayed:api.state.lastByKey.has("trap")};
    api.stop("opening-regression-end");
    return result;
  });
  assert.equal(opening.immediate,null,"generated trap banner must not speak ahead of the run welcome");
  assert.equal(opening.after,"welcome","opening welcome recording must start after the normal 180ms run-start delay");
  assert.equal(opening.welcomePlayed,true,"opening welcome must really pass through the recorded voice director");
  assert.equal(opening.trapPlayed,false,"new run must not start by announcing a stale trap");

  const pickedUp=await page.evaluate(async()=>{
    const api=window.CCGLostSizzlerVoice;
    api.stop("bronze-key-regression");
    for(const key of ["bronzeKeyCollected","chestKeyRequired"])api.state.lastByKey.delete(key);
    window.dispatchEvent(new CustomEvent("ccg:toast-shown",{detail:{title:"BRONZE KEY COLLECTED",text:"This can open a locked chest."}}));
    window.dispatchEvent(new CustomEvent("ccg:item-collected",{detail:{kind:"bronze"}}));
    await new Promise(resolve=>setTimeout(resolve,0));
    const result={active:api.state.active?.key||null,
      pickupSpoken:api.state.lastByKey.has("bronzeKeyCollected"),
      chestWarningSpoken:api.state.lastByKey.has("chestKeyRequired")};
    api.stop("bronze-key-regression-end");
    return result;
  });
  assert.equal(pickedUp.active,"bronzeKeyCollected","real bronze-key pickup must select the recorded bronze pickup clip");
  assert.equal(pickedUp.pickupSpoken,true,"bronze-key event must produce pickup speech");
  assert.equal(pickedUp.chestWarningSpoken,false,"descriptive chest text must not be mistaken for a locked-chest interaction");

  const death=await page.evaluate(async()=>{
    const api=window.CCGLostSizzlerVoice;
    api.stop("death-event-regression");api.state.lastByKey.delete("playerDeath");
    window.dispatchEvent(new CustomEvent("ccg:player-death",{detail:{requiresConfirmation:true}}));
    await new Promise(resolve=>setTimeout(resolve,0));
    const result={active:api.state.active?.key||null,spoken:api.state.lastByKey.has("playerDeath")};
    api.stop("death-event-regression-end");
    return result;
  });
  assert.equal(death.active,"playerDeath","canonical death confirmation must route to the owner's recorded death cue");
  assert.equal(death.spoken,true,"death event must start recorded speech, not merely show the overlay");

  console.log("R176 voice event routing passed: opening welcome, bronze key pickup and death recording.");
  console.log("R169 recorded voice browser catalogue passed: 123 owner recordings + Count Veyr alert + 3 R69 fallback keys + authoritative Level Up event.");
}finally{
  await browser.close();
}
