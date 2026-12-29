import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const html=read('emulator/c64/index.html');
function checkScope(page){
 const flags=[...page.matchAll(/window\s*\.\s*CCG_ARENA_TOP5_([A-Z_]+)\s*=\s*([^;]+);/g)].map(m=>[m[1],m[2]]);
 assert.deepEqual(flags,[['ENABLED','true'],['DROPZONE_ENABLED','true'],['PARADROID_ENABLED','true'],['AZTEC_ENABLED','false'],['AZTEC_PILOT_ENABLED','false']]);
}
test('only Crossfire, Dropzone and Paradroid have production switches',()=>{
 checkScope(html);
 for(const key of ['ENABLED','DROPZONE_ENABLED','PARADROID_ENABLED','AZTEC_ENABLED','AZTEC_PILOT_ENABLED']){
   const flag='window.CCG_ARENA_TOP5_'+key;
   assert.throws(()=>checkScope(html+'\n'+flag+' = true;'));
   assert.throws(()=>checkScope(html.replace(flag+' = '+(key.startsWith('AZTEC')?'false':'true'),flag+' = '+(key.startsWith('AZTEC')?'true':'false'))));
 }
 assert.throws(()=>checkScope(html+'window.CCG_ARENA_TOP5_URIDIUM_ENABLED = true;'));
 assert.ok(read('js/ccg-c64/app.js').includes('rankedEnabled: window.CCG_ARENA_TOP5_ENABLED===true && window.CCG_ARENA_TOP5_PARADROID_ENABLED===true'));
 assert.match(read('js/ccg-c64/arena/games/dropzone/preview.mjs'),/win\.CCG_ARENA_TOP5_DROPZONE_ENABLED===true/);
});
test('all three community cabinets resolve the same version of the shared board skin',()=>{
 const css=path=>read('resources/css/ccg-high-score-arena-'+path+'.css');
 const pin='?ccg_rev=20261229_community_arena_v1';
 assert.ok(read('js/ccg-c64/app.js').includes('artwork/desktop-cabinet.mjs'+pin));
 assert.ok(read('js/ccg-c64/artwork/desktop-cabinet.mjs').includes('ccg-c64-desktop-cabinets.css'+pin));
 for(const name of ['preview','future-cabinets'])assert.ok(css(name).includes('arena/view/arena-board.css'+pin));
 assert.ok(css('dropzone').includes('ccg-high-score-arena-preview.css'+pin));
 for(const [file,name] of [['arena-preview.js','preview'],['arena/games/dropzone/preview.mjs','dropzone'],['arena/view/future-cabinet.mjs','future-cabinets']]){
  assert.ok(read('js/ccg-c64/'+file).includes('ccg-high-score-arena-'+name+'.css'+pin));
 }
});
