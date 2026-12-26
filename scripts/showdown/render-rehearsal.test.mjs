import test from 'node:test';
import assert from 'node:assert/strict';
import {showdownFixture} from './render-rehearsal.mjs';
import {validateFixture} from '../media-production/fixture-renderer.mjs';
test('known silent fixture with both publication layout timings validates',()=>assert.doesNotThrow(()=>validateFixture(showdownFixture())));
test('live flag, audio, invalid sizes, filter syntax, missing scene and timeline gap rejected',()=>{
 for(const modify of [p=>p.publishEnabled=true,p=>p.audio='stream',p=>p.variants[0].width=720,p=>p.scenes[0].heading='bad:text',p=>p.variants[0].segments.pop(),p=>p.variants[0].segments[1][1]++,p=>p.variants[0].segments[1][0]='intro']){
  const p=showdownFixture();modify(p);assert.throws(()=>validateFixture(p));
 }
});
