import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {posix} from 'node:path';

const root = new URL('../',import.meta.url);
const arenaRevision = '?ccg_rev=20261228_arena_refresh_v1';
// The cabinet release changed only the two launch files in this import chain.
const cabinetRevision = '?ccg_rev=20261228_cabinet_scores_v1';
const entry = 'emulator/c64/index.html';
const source = new Map();
const routes = [
 [entry,'/js/ccg-c64/coi-bootstrap.js'],
 ['coi-bootstrap.js','/js/ccg-c64/app.js'],
 ['app.js','./arena-preview.js','./arena/games/dropzone/preview.mjs','./arena/view/future-cabinet.mjs','./arena/view/future-cabinet.mjs'],
 ['arena-preview.js','./arena/client/arena-top5-host.mjs','./arena/view/arena-entry-panel.mjs','./arena/client/arena-participation.mjs'],
 ['arena/games/dropzone/preview.mjs','../../client/arena-top5-dropzone-host.mjs','../../view/arena-entry-panel.mjs','../../client/arena-participation.mjs','../../client/arena-supabase-transport.mjs'],
 ['arena/view/future-cabinet.mjs','../client/arena-supabase-transport.mjs','../games/aztec-challenge/ranked-cabinet.mjs','../games/paradroid/ranked-cabinet.mjs'],
 ['arena/games/paradroid/ranked-cabinet.mjs','../../client/arena-participation.mjs','../../view/arena-entry-panel.mjs'],
 ...['paradroid','aztec-challenge'].flatMap(game=>[
  ['arena/games/'+game+'/ranked-cabinet.mjs','./native-ranked-controller.mjs'],
  ['arena/games/'+game+'/native-ranked-controller.mjs','../../client/arena-observed-host.mjs']
 ]),
 ['arena/games/aztec-challenge/ranked-cabinet.mjs','../../client/arena-participation.mjs','../../client/arena-supabase-transport.mjs','../../view/arena-entry-panel.mjs'],
 ['arena/view/arena-entry-panel.mjs','../client/arena-supabase-transport.mjs'],
 ['arena/client/arena-participation.mjs','./arena-supabase-transport.mjs'],
 ...['arena-top5-host','arena-top5-dropzone-host','arena-observed-host'].map(name=>['arena/client/'+name+'.mjs','./arena-supabase-transport.mjs','./arena-supabase-ranked-run.mjs','./arena-board-reader.mjs'])
];
for(const [file,...paths] of routes){
 const parent=file===entry?entry:'js/ccg-c64/'+file;
 source.set(parent,readFileSync(new URL(parent,root),'utf8'));
 for(const path of new Set(paths)){
  const target=path.startsWith('/')?path.slice(1):posix.join(posix.dirname(parent),path);
  const revision=file===entry||file==='coi-bootstrap.js'?cabinetRevision:arenaRevision;
  test(parent+' loads '+target+' at '+revision,()=>{
   const refs=Array.from(source.get(parent).matchAll(/["']([^"'?\s]+\.m?js)(\?[^"']*)?["']/g))
    .filter(m=>m[1]===path).map(m=>m[2]);
   assert.deepEqual(refs,paths.filter(p=>p===path).map(()=>revision));
   assert.ok(readFileSync(new URL(target,root)).length);
  });
 }
}
