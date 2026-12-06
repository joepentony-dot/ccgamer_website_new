#!/usr/bin/env node
// Read-only archive index parity diagnostic; executes the current repository matcher,
// not a substitute algorithm. No browser timings, network or file writes.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function audit(source,full,index,check) {
 const slice=(start,end,from=0)=>{
  const a=source.indexOf(start,from),b=source.indexOf(end,a+start.length);
  check(a>=0&&b>a,"archive source boundary missing: "+start);return source.slice(a,b);
 };
 const normalize=slice("function normalizeGame(","function extractFallbackGamesFromHtml(");
 const start=source.indexOf("function normalizeSearchText("),end=source.indexOf("\nfunction ",source.indexOf("function matchesSearchQuery(")+20);
 check(start>=0&&end>start&&source.indexOf("function matchesSearchQuery(")>start,"search source boundaries");
 const lookup=new Function("let CCG_SEARCH_CACHE=new WeakMap();\n"+normalize+source.slice(start,end)+"\nreturn {normalizeGame,mapSearchEntryToGame,getGameSearchData,getSearchQueryData,matchesSearchQuery};")();
 check(Array.isArray(full)&&Array.isArray(index)&&full.length>0&&full.length===index.length,"catalogue counts");
 const fullMap=new Map(full.map(g=>[g.slug,g])),idxMap=new Map(index.map(g=>[g.slug,g]));
 check(fullMap.size===full.length&&idxMap.size===index.length,"unique slugs");
 let fieldChecks=0,tokenChecks=0,phraseChecks=0;
 const mismatches=[];
 for(const raw of full){
  const row=idxMap.get(raw.slug);check(!!row,"missing index slug "+raw.slug);
  for(const key of ["title","sorttitle","system","thumbnail","year","genres"]){
   check(JSON.stringify(row[key])===JSON.stringify(raw[key]),raw.slug+" "+key+" mismatch");fieldChecks++;
  }
  const g=lookup.normalizeGame(raw),x=lookup.mapSearchEntryToGame(row);
  const keys=new Set([...lookup.getGameSearchData(g).tokenSet,...lookup.getGameSearchData(x).tokenSet]);
  const compare=(query,kind)=>{
   const q=lookup.getSearchQueryData(query);
   if(!q.normalized)return;
   const a=lookup.matchesSearchQuery(g,q),b=lookup.matchesSearchQuery(x,q);
   if(a!==b)mismatches.push({slug:g.slug,query,kind,full:a,index:b});
  };
  for(const q of keys){compare(q,"token");tokenChecks++;}
  for(const q of new Set([g.title,g.sorttitle,g.slug,g.id,...(row.publisher||[]),...(row.composer||[])].filter(Boolean))){
   compare(q,"phrase");phraseChecks++;
  }
 }
 return {count:full.length,fieldChecks,tokenChecks,phraseChecks,mismatches};
}
const fullText=read('games/games.json'),indexText=read('games/games-search.json');
const report=audit(read('js/games-library.js'),JSON.parse(fullText),JSON.parse(indexText),assert.ok);
console.log(JSON.stringify({...report,fullBytes:Buffer.byteLength(fullText),indexBytes:Buffer.byteLength(indexText)},null,2));
assert.equal(report.mismatches.length,0,'archive search index differs from authoritative fallback on tested queries');

// Verify the diagnostic rejects structural errors and detects actual matcher drift.
// Clones are in-memory only. Never rewrite catalogue data.
const source=read('js/games-library.js');
const full=JSON.parse(fullText),compact=JSON.parse(indexText);
for (const mode of ['missing','duplicate','wrong-system','wrong-thumbnail']) {
  const bad=structuredClone(compact);
  if(mode==='missing')bad.pop();
  if(mode==='duplicate')bad[1]=bad[0];
  if(mode==='wrong-system')bad[0].system='UNKNOWN';
  if(mode==='wrong-thumbnail')bad[0].thumbnail='wrong.png';
  assert.throws(()=>audit(source,full,bad,assert.ok),assert.AssertionError,mode);
}
const drift=structuredClone(compact);
drift[0].publisher=['ZZUNRELATEDTEST'];
assert(audit(source,full,drift,assert.ok).mismatches.some(x=>x.query.toLowerCase().includes('zzunrelatedtest')),'matcher drift control not detected');
console.log('Archive index diagnostic: 5/5 negative controls passed');
