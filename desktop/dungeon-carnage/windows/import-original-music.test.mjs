import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {TRACKS,remapMusicUrls} from "./import-original-music.mjs";

const base="https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/";

test("exact 16-track recovered Supabase inventory; no duplicates",()=>{
  assert.equal(TRACKS.length,16);
  assert.equal(new Set(TRACKS.map(t=>t[1])).size,16);
  assert.equal(TRACKS.reduce((total,t)=>total+t[2],0),72233137);
  assert.ok(TRACKS.every(([,name,size,etag])=>name.endsWith(".mp3")&&size>1000000&&/^[0-9a-f]{32}$/.test(etag)));
  assert.equal(new Set(TRACKS.map(t=>t[3])).size,16,"Storage ETag fingerprints must be unique");
  const counts={};
  for(const [category] of TRACKS)counts[category]=(counts[category]||0)+1;
  assert.deepEqual(counts,{
    lostSizzlerDanger:3,
    lostSizzlerExploration:5,
    lostSizzlerNamed:3,
    lostSizzlerSanctuary:2,
    lostSizzlerStalker:3
  });
});
test("rewrites only original soundtrack references to portable local MP3 URLs",()=>{
  const sample=TRACKS.map(([category,name])=>[base+category+"/"+name,base+category+"/"+name]).flat().join("\n");
  const result=remapMusicUrls(sample);
  assert.ok(!result.includes("supabase.co"));
  for(const [category,name] of TRACKS){
    const local="assets/audio/music/originals/"+category+"/"+name;
    assert.equal(result.split(local).length-1,2);
  }
});
const localBase="assets/audio/music/ccg-originals/";
const localSource=name=>localBase+name.replace(/^\d+-\d+-/,"");
test("rewrites complete R283 local catalogue to portable MP3 URLs",()=>{
  const sample=TRACKS.flatMap(([,name])=>[localSource(name),localSource(name)]).join("\n");
  const result=remapMusicUrls(sample);
  assert.ok(!result.includes(localBase));
  for(const [category,name] of TRACKS){
    assert.equal(result.split("assets/audio/music/originals/"+category+"/"+name).length-1,2);
  }
});
test("rejects incomplete local and mixed canonical inventories",()=>{
  const partial=TRACKS.slice(1).map(([,name])=>localSource(name)).join("\n");
  assert.throws(()=>remapMusicUrls(partial),/Canonical soundtrack URL missing/);
  const mixed=TRACKS.map(([category,name],i)=>i===0?base+category+"/"+name:localSource(name)).join("\n");
  assert.throws(()=>remapMusicUrls(mixed),/Mixed canonical soundtrack routes/);
  const both=TRACKS.flatMap(([category,name])=>[base+category+"/"+name,localSource(name)]).join("\n");
  assert.throws(()=>remapMusicUrls(both),/Mixed canonical soundtrack routes/);
});
test("rejects partial soundtrack recovery and stale/misidentified sources",()=>{
  const sample=TRACKS.slice(1).map(([category,name])=>base+category+"/"+name).join("\n");
  assert.throws(()=>remapMusicUrls(sample),/Canonical soundtrack URL missing/);
});

test("verified originals override R119 preview-only WAV selection if present",()=>{
  const urls=TRACKS.map(([category,name])=>base+category+"/"+name).join("\n");
  const guard=[
    "/* Offline packages must play bundled tracks; preview-only */",
    "if(window.CCGDungeonCarnageItchPackage===true){",
    '  const offlineMusic=window.CCG_ASSET_OVERRIDES.audio.music;',
    '  for(const [state,localTrack] of Object.entries({normal:"assets/audio/music/exploration.wav"})){',
    '    offlineMusic.playlists[state]=[localTrack];',
    "  }",
    "}",
    "/* Every enhancement URL inherits */"
  ].join("\n");
  const patched=remapMusicUrls(urls+"\n"+guard);
  assert.doesNotMatch(patched,/preview-only|exploration\.wav|offlineMusic/);
  assert.match(patched,/verified original MP3 tracks now own offline playback/);
  assert.match(patched,/Every enhancement URL inherits/);
});

test("real game asset catalogue remaps every original track without remote playback",()=>{
  const actual=fs.readFileSync("arcade/lost-sizzler/js/asset-overrides.js","utf8");
  const patched=remapMusicUrls(actual);
  assert.ok(patched!==actual,"Expected real owner soundtrack to be remapped");
  assert.ok(!patched.includes(base),"No remaining Supabase original-music URLs");
  assert.ok(!patched.includes(localBase),"No remaining website-local original-music URLs");
  assert.ok(!patched.includes("if(window.CCGDungeonCarnageItchPackage===true){"),"Verified original music must own standalone playback");
  assert.match(patched,/verified original MP3 tracks now own offline playback/);
  for(const [category,name] of TRACKS){
    assert.ok(patched.includes("assets/audio/music/originals/"+category+"/"+name),
      "Original must have an actual local runtime reference: "+name);
  }
});
