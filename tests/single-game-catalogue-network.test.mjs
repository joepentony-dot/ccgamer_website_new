import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { verifyCatalogueNetwork, verifyCatalogueReports } from '../scripts/verify-single-game-catalogue-network.mjs';

const origin='http://127.0.0.1:8976';
const slug='wasteland',device='mobile';
const canonical={url:origin+'/games/games.json',statusCode:200,transferSize:793193};
const search={url:origin+'/games/games-search.json?cache=old',statusCode:200,transferSize:328599};
function fixture(slug='wasteland',device='mobile',requests=[canonical]){
  const route=origin+'/games/'+slug+'/';
  return {requestedUrl:route,finalDisplayedUrl:route,configSettings:{formFactor:device},
    audits:{'network-requests':{details:{items:requests}}}};
}
test('cold canonical report contains one successful catalogue transfer and no search index',()=>{
  assert.deepEqual(verifyCatalogueNetwork(fixture(),{slug,device}),{
    slug,device,catalogueRequests:1,searchRequests:0,catalogueBytes:793193
  });
});
test('redundant search, duplicate/failed/missing catalogue and empty evidence fail closed',()=>{
  for (const requests of [[canonical,search],[canonical,canonical],[],[{...canonical,statusCode:503}],
    [{...canonical,transferSize:0}],[{...canonical,url:'https://example.test/games/games.json'}]]) {
    assert.throws(()=>verifyCatalogueNetwork(fixture(slug,device,requests),{slug,device}));
  }
});
test('wrong route, device or runtime failure cannot qualify',()=>{
  for(const report of [fixture('other-game'),fixture(slug,'desktop'),
    {...fixture(),runtimeError:{code:'FAILED'}},{...fixture(),finalDisplayedUrl:origin+'/games/other/'},
    {...fixture(),audits:{}}]) assert.throws(()=>verifyCatalogueNetwork(report,{slug,device}));
});
test('all four named route/device artifacts are required and independently validated',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-catalogue-network-'));
  try{
    for(const slug of ['wasteland','20-tons']) for(const device of ['mobile','desktop']){
      fs.writeFileSync(path.join(dir,slug+'-'+device+'.json'),JSON.stringify(fixture(slug,device)));
    }
    assert.equal(verifyCatalogueReports(dir).length,4);
    const filename=path.join(dir,'20-tons-desktop.json');
    fs.writeFileSync(filename,JSON.stringify(fixture('20-tons','desktop',[canonical,search])));
    assert.throws(()=>verifyCatalogueReports(dir),/20-tons\/desktop: redundant/);
    fs.unlinkSync(filename);
    assert.throws(()=>verifyCatalogueReports(dir),/ENOENT/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
