import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inspectPcmWave,qualifySuppliedClips} from '../scripts/music-challenge/verify-clip-bytes.mjs';
const at='2026-12-26T12:00:00.000Z';
const games=Array.from({length:5},(_,i)=>({system:'C64',id:'test_'+i,slug:'test-'+i,title:'Fictional '+i}));
// In-memory original silence with one differing test sample; never written or played.
function wave(i=0,frames=16000){
  const b=Buffer.alloc(44+frames*2);
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVE',8);b.write('fmt ',12);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);
  b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);
  b.write('data',36);b.writeUInt32LE(b.length-44,40);if(frames)b.writeInt16LE(i,44);return b;
}
const right=()=>({status:'verified',evidenceRef:'synthetic/licence',holderRef:'synthetic/owner',scopes:['website']});
function grant(i,bytes=wave(i)){return {clipId:'synthetic-'+i,sha256:createHash('sha256').update(bytes).digest('hex'),
  clipDurationMs:1000,gameKey:'C64:'+games[i].id,gameSlug:games[i].slug,status:'approved',revokedAt:null,
  reviewRef:'synthetic/review',reviewerId:'synthetic-reviewer',reviewedAt:'2026-12-01T00:00:00.000Z',
  validFrom:'2026-12-01T00:00:00.000Z',validUntil:'2027-01-01T00:00:00.000Z',rights:{composition:right(),recording:right()}};}
const check=(grants,clips,opts={})=>qualifySuppliedClips(games,{schemaVersion:1,grants},{scope:'website',asOf:at,clips,...opts});
test('canonical PCM inspect validates exact frame duration',()=>{
  assert.deepEqual(inspectPcmWave(wave()),{verified:true,frames:16000,sampleRate:16000,channels:1,durationMs:1000});
  assert.equal(inspectPcmWave(wave(0,15999)).reason,'duration-out-of-bounds');
  assert.equal(inspectPcmWave(wave(0,240001)).verified,false);
});
test('rejects truncated, trailing, inconsistent and unsupported WAV structure',()=>{
  for(const b of [wave().subarray(0,43),wave().subarray(0,-1),Buffer.concat([wave(),Buffer.from([0])]),new Uint8Array(44)])
    assert.equal(inspectPcmWave(b).verified,false);
  for(const [offset,value] of [[20,3],[22,3],[28,100],[32,4],[34,8]]){
    const b=wave();b.writeUInt16LE(value,offset);assert.equal(inspectPcmWave(b).verified,false);
  }
  const b=wave();b.write('LIST',36);assert.equal(inspectPcmWave(b).verified,false);
  const high=wave();high[0]|=128;assert.equal(inspectPcmWave(high).verified,false);
});
test('empty rights ledger or absent local bytes cannot qualify a pool',()=>{
  assert.equal(check([],new Map([['synthetic-0',wave()]])).offlinePoolReady,false);
  const result=check([grant(0)],new Map());assert.equal(result.byteBlocked[0].reason,'missing-local-bytes');
  assert.equal(result.publicReleaseEnabled,false);
});
test('exact hash and measured frame duration required even for approved metadata',()=>{
  const bytes=wave(0),changed=Buffer.from(bytes);changed[100]^=1;
  assert.equal(check([grant(0)],new Map([['synthetic-0',changed]])).byteBlocked[0].reason,'digest-mismatch');
  const longer=wave(0,16001);assert.equal(check([grant(0,longer)],new Map([['synthetic-0',longer]])).byteBlocked[0].reason,'duration-mismatch');
  const malformed=wave();malformed.write('JUNK',12);
  assert.equal(check([grant(0,malformed)],new Map([['synthetic-0',malformed]])).byteBlocked[0].reason,'unsupported-wave-layout');
});
test('fresh rights audit denies revoked, expired, wrong scope and duplicate hash even with exact bytes',()=>{
  const clips=new Map([['synthetic-0',wave()]]);
  for(const [grants,options] of [[[ {...grant(0),revokedAt:at}],{}],[[grant(0)],{asOf:'2027-01-01T00:00:00.000Z'}],
    [[grant(0)],{scope:'livestream'}],[[grant(0),{...grant(1),sha256:grant(0).sha256}],{}]]){
    const r=check(grants,clips,options);assert.equal(r.byteVerified,0);assert.equal(r.offlinePoolReady,false);
  }
});
test('five distinct synthetic approved and verified clips qualify offline only; no bytes/evidence exported',()=>{
  const grants=games.map((_,i)=>grant(i)),clips=new Map(grants.map((g,i)=>[g.clipId,wave(i)]));
  const r=check(grants,clips);assert.equal(r.byteVerified,5);assert.equal(r.distinctVerifiedGames,5);assert.equal(r.offlinePoolReady,true);
  assert.equal(r.publicReleaseEnabled,false);assert.doesNotMatch(JSON.stringify(r),/sha256|reviewRef|holderRef|synthetic-0|"data"/);
  clips.delete('synthetic-4');assert.equal(check(grants,clips).offlinePoolReady,false);
});
