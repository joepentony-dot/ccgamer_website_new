import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {verifyPairedFontCatalogueReports} from '../scripts/verify-paired-font-catalogue-network.mjs';

const slugs=['ace-of-aces','wasteland','agony','gloom'];
const origin='http://127.0.0.1:8123';
function fixture(slug,device,requests=[{url:origin+'/games/games.json',statusCode:200,transferSize:793193}]){
  const route=origin+'/games/'+slug+'/';
  return {requestedUrl:route,finalDisplayedUrl:route,configSettings:{formFactor:device},
    audits:{'network-requests':{details:{items:requests}}}};
}
function withMatrix(fn){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-font-network-'));
  try{
    for(const slug of slugs)for(const device of ['mobile','desktop'])
      for(const version of ['baseline','candidate'])for(let rep=1;rep<=4;rep++){
        fs.writeFileSync(path.join(dir,[slug,device,version,rep].join('-')+'.json'),JSON.stringify(fixture(slug,device)));
      }
    fn(dir);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('all 64 baseline/candidate cold reports qualify, using existing network gate',()=>withMatrix(dir=>{
  const r=verifyPairedFontCatalogueReports(dir,slugs);
  assert.equal(r.expected,64);assert.equal(r.results.length,64);assert.deepEqual(r.failures,[]);
}));
test('independently identifies redundant index, missing report, wrong device and invalid JSON',()=>withMatrix(dir=>{
  const file=name=>path.join(dir,name+'.json');
  const redundant=fixture('wasteland','mobile');
  redundant.audits['network-requests'].details.items.push({url:origin+'/games/games-search.json?v=0',statusCode:200,transferSize:328599});
  fs.writeFileSync(file('wasteland-mobile-candidate-4'),JSON.stringify(redundant));
  fs.unlinkSync(file('gloom-desktop-baseline-2'));
  fs.writeFileSync(file('agony-mobile-baseline-1'),JSON.stringify(fixture('agony','desktop')));
  fs.writeFileSync(file('ace-of-aces-desktop-candidate-3'),'invalid json');
  const r=verifyPairedFontCatalogueReports(dir,slugs);
  assert.equal(r.expected,64);assert.equal(r.results.length,60);assert.equal(r.failures.length,4);
  assert.ok(r.failures.some(f=>f.filename==='wasteland-mobile-candidate-4.json'&&/redundant/.test(f.message)));
  assert.ok(r.failures.some(f=>f.filename==='gloom-desktop-baseline-2.json'&&/ENOENT/.test(f.message)));
  assert.ok(r.failures.some(f=>f.filename==='agony-mobile-baseline-1.json'&&/device/.test(f.message)));
  assert.ok(r.failures.some(f=>f.filename==='ace-of-aces-desktop-candidate-3.json'));
}));
test('rejects invalid, duplicate, empty, or unbounded slugs',()=>{
  for(const bad of [null,[],['../bad'],['wasteland','wasteland'],[...slugs,'20-tons']]){
    assert.throws(()=>verifyPairedFontCatalogueReports('.',bad),/canonical font-pilot slugs/);
  }
});
