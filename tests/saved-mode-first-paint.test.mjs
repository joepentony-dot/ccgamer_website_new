import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const archive=require('../scripts/upgrade-games-index.js');
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const marker=/<script data-ccg-saved-mode-first-paint>([\s\S]*?)<\/script>/g;
const pages=['games/index.html','emulation.html'];
for(const file of pages){
 test(file+' applies validated saved mode before header parsing',()=>{
  const html=read(file),matches=[...html.matchAll(marker)];
  assert.equal(matches.length,1);
  const body=html.match(/<body\b[^>]*>/i);
  assert.ok(body&&body[0].includes('data-ccg-mode="c64" data-mode="c64"'));
  assert.equal(matches[0].index,body.index+body[0].length);
  assert.ok(matches[0].index<html.indexOf('<header'));
  const head=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  for(const saved of ['c64','amiga',null,'invalid','AMIGA','','blocked'])for(const mismatch of [false,true]){
   const root=new Map(),attrs=new Map([['data-mode','c64'],['data-ccg-mode','c64']]);
   const node=map=>({getAttribute:k=>map.get(k)??null,setAttribute:(k,v)=>map.set(k,v),classList:{add(){}}});
   const doc={documentElement:node(root),body:null,addEventListener(){}};
   const storage={getItem(){if(saved==='blocked')throw Error('storage denied');return saved}};
   const scope={document:doc,localStorage:storage};
   vm.runInNewContext(head,scope);doc.body=node(attrs);
   if(mismatch)root.set('data-mode','different');
   vm.runInNewContext(matches[0][1],scope);
   const expected=saved==='amiga'&&!mismatch?'amiga':'c64';
   assert.equal(attrs.get('data-mode'),expected);assert.equal(attrs.get('data-ccg-mode'),expected);
  }
 });
}
test('archive generator preserves first-paint script on normal and forced rebuild',()=>{
 const html=read(pages[0]),games=JSON.parse(read('games/games.json'));
 const original=[...html.matchAll(marker)][0][0];
 for(const input of [html,html.replace(/<title>[\s\S]*?<\/title>/i,'<title>stale</title>')]){
  const built=archive.build(input,games);
  assert.equal([...built.matchAll(marker)].length,1);
  assert.ok(built.includes(original));
 }
});
