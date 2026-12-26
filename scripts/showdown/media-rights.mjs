// Offline metadata gate for game artwork and silent captured footage.
// No rights are inferred from catalogue artwork paths, credits, existing videos or ownership of an upload.
const fail=message=>{throw new Error(message);};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9:_-]{1,200}$/.test(x);
const ref=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(x);
const time=x=>Number.isSafeInteger(x)&&x>=0;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const path=x=>typeof x==='string'&&x.length<=512&&/^(?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_.-]+$/.test(x)&&!x.split('/').some(x=>x==='.'||x==='..');
const allowed=['shorts','landscape','thumbnail'];
export function catalogueIndex(records){
 if(!Array.isArray(records))fail('Invalid catalogue');
 const map=new Map(),slugs=new Set();
 for(const r of records){
  if(!['C64','AMIGA'].includes(r?.system)||!id(r.id)||typeof r.slug!=='string'||!r.slug.trim()||
      typeof r.title!=='string'||!r.title.trim()||!Array.isArray(r.genres)||r.genres.some(g=>typeof g!=='string'||!g.trim()))fail('Invalid canonical identity');
  const key=r.system+':'+r.id;
  if(map.has(key)||slugs.has(r.slug))fail('Ambiguous canonical catalogue');
  slugs.add(r.slug);map.set(key,{key,title:r.title,system:r.system,slug:r.slug,genres:[...new Set(r.genres)]});
 }
 return map;
}
function validateGrant(g,catalogue,at,through){
 const entry=catalogue.get(g?.entrantKey);
 if(!entry||entry.slug!==g.gameSlug)return 'catalogue-identity';
 if(!['artwork','footage'].includes(g.kind)||!id(g.id)||!hash(g.sha256)||!path(g.path))return 'asset-identity';
 if(g.status!=='approved'||g.revoked!==false)return 'not-approved-or-revoked';
 if(!ref(g.reviewRef)||!ref(g.reviewerId)||!ref(g.holderRef)||!ref(g.evidenceRef))return 'missing-opaque-review-evidence';
 if(!time(g.reviewedAt)||g.reviewedAt>at||!time(g.validFrom)||g.validFrom>at||
    !(g.expiresAt===null&&g.perpetual===true||time(g.expiresAt)&&g.expiresAt>through&&g.expiresAt>g.validFrom&&g.reviewedAt<g.expiresAt))return 'invalid-rights-horizon';
 const required=g.kind==='artwork'?allowed:['shorts','landscape'];
 if(!Array.isArray(g.scopes)||new Set(g.scopes).size!==g.scopes.length||!g.scopes.every(s=>allowed.includes(s))||
    !required.every(s=>g.scopes.includes(s)))return 'missing-scope';
 // Captured footage is not presumed licensed because the capture itself is owned.
 if(g.kind==='footage'&&(g.gameVisualRights!=='verified'||g.captureRights!=='verified'||
    g.audioPolicy!=='strip'||!time(g.startMs)||!time(g.durationMs)||g.durationMs<16000||g.durationMs>120000||
    !Number.isSafeInteger(g.startMs+g.durationMs)))return 'footage-rights-or-range';
 if(g.kind==='artwork'&&g.artworkRights!=='verified')return 'artwork-rights';
 return null;
}
export function auditMediaRights(records,ledger,{at,through}={}){
 if(!time(at)||!time(through)||through<=at||ledger?.schemaVersion!==1||!Array.isArray(ledger.grants))fail('Invalid audit inputs');
 const catalogue=catalogueIndex(records), counts=field=>ledger.grants.reduce((m,g)=>m.set(g?.[field],(m.get(g?.[field])??0)+1),new Map());
 const ids=counts('id'),paths=counts('path'),hashes=counts('sha256');
 const blocked=[],byGame=new Map();
 for(let i=0;i<ledger.grants.length;i++){
  const g=ledger.grants[i];let reason=validateGrant(g,catalogue,at,through);
  if(!reason&&(ids.get(g.id)!==1||paths.get(g.path)!==1||hashes.get(g.sha256)!==1))reason='ambiguous-asset';
  if(reason){blocked.push({index:i,reason});continue;}
  const bucket=byGame.get(g.entrantKey)??[];bucket.push(g);byGame.set(g.entrantKey,bucket);
 }
 const eligible=[],grants=[];
 for(const [key,list] of byGame){
  if(list.length!==2||!list.some(g=>g.kind==='artwork')||!list.some(g=>g.kind==='footage'))continue;
  eligible.push(catalogue.get(key));grants.push(...list.map(g=>structuredClone(g)));
 }
 const allGenres=[...new Set([...catalogue.values()].flatMap(g=>g.genres))].sort();
 const genres=allGenres.map(genre=>{
  const count=eligible.filter(g=>g.genres.includes(genre)).length;
  return {genre,eligibleGames:count,sizes:[16,32,64].filter(n=>count>=n)};
 });
 // Private trusted grant set for planner; never send raw grants to public clients.
 return {catalogue:[...catalogue.values()],eligible,grants,blocked,genres,publishEnabled:false};
}
export function publicFreeReadiness(audit){
 return {catalogueCount:audit.catalogue.length,eligibleGames:audit.eligible.length,
  blockedGrants:audit.blocked.length,genres:audit.genres.map(g=>structuredClone(g)),publishEnabled:false};
}
