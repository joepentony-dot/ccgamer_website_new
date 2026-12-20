// Offline, no network, no Git ref changes. Default is read-only. A working
// tree patch may be prepared only on a dedicated review branch, from the
// exact clean HEAD, with no unresolved tracked references. Never merges.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {sameGameRecord} from '../admin/js/content-publisher-write-guard.mjs';
import {RETIREMENT_SOURCES,planContentRetirement} from '../admin/js/content-publisher-retirement.mjs';
function git(root,args,options={}) {
  return execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024,...options});
}
function attrs(tag) {
  const out={};for(const a of String(tag).matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))out[a[1].toLowerCase()]=a[2]??a[3];return out;
}
function assertOwnedOutput(type,route,filename,html) {
  const canonical='https://www.cheekycommodoregamer.co.uk'+route;
  const own=[...html.matchAll(/<link\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(a=>a.rel==='canonical');
  if(own.length!==1||own[0].href!==canonical)throw new Error('Unverified route ownership: '+filename);
  if(filename.endsWith('/index.html')){
    const marker=type==='game'?'single-game':'retro-video';
    if(attrs(html.match(/<html\b[^>]*>/i)?.[0])['data-ccg-page']!==marker)throw new Error('Unverified canonical page: '+filename);
  }else{
    const redirects=[...html.matchAll(/<meta\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(a=>a['http-equiv']?.toLowerCase()==='refresh');
    if(redirects.length!==1||!['0; url='+route,'0; url='+canonical].includes(redirects[0].content))throw new Error('Unverified redirect: '+filename);
  }
}
export function auditRetirement(root,type,slug,revision='HEAD') {
  if(revision!=='HEAD'&&!/^[a-f0-9]{40}$/.test(revision))throw new Error('Invalid immutable audit revision.');
  const head=git(root,['rev-parse',revision]).trim();
  const datasets=Object.fromEntries(Object.entries(RETIREMENT_SOURCES).map(([name,file])=>[name,JSON.parse(git(root,['show',head+':'+file]))]));
  const planned=planContentRetirement({type,slug,head,datasets});
  const tracked=git(root,['ls-tree','-r','--name-only','-z',head]).split('\0').filter(Boolean);
  const owned=new Set([planned.sourcePath,...planned.routeFiles]);
  const outputs=planned.routeFiles.filter(file=>tracked.includes(file));
  if(outputs.length!==2)throw new Error('Both canonical and redirect output must be present and owned; inspect separately.');
  for(const file of outputs)assertOwnedOutput(type,planned.route,file,git(root,['show',head+':'+file]));
  // Scan tracked text at the pinned commit, including scripts, archives,
  // emulator/Arena/Dungeon references, routes and generated indexes. A
  // reference is a blocker, not permission to rewrite another workstream.
  let hits='';
  try {hits=git(root,['grep','-I','-i','-l','-z','-F',...planned.needles.flatMap(needle=>['-e',needle]),head,'--','.']);}
  catch(error){if(error.status!==1)throw error;}
  const references=[...new Set(hits.split('\0').filter(Boolean).map(item=>item.startsWith(head+':')?item.slice(head.length+1):item).filter(file=>!owned.has(file)))].sort();
  const extraRouteFiles=tracked.filter(file=>file.startsWith(planned.route.slice(1))&&!outputs.includes(file));
  // Retain artwork, ROMs, manuals, video metadata and shared resources.
  // No blind recursive deletions or global stale cleanup.
  const proof=type+'/'+slug+'@'+head;
  return {...planned,outputs,references,extraRouteFiles,proof,ready:planned.dependencies.length===0&&references.length===0&&extraRouteFiles.length===0};
}
export function prepareRetirement(root,plan,confirmation) {
  if(!plan.ready||confirmation!==plan.proof)throw new Error('Unresolved references or incorrect exact-revision confirmation; nothing changed.');
  if(git(root,['status','--porcelain']).trim())throw new Error('Working tree is not clean; nothing changed.');
  const branch=git(root,['symbolic-ref','--short','HEAD']).trim();
  if(branch!=='admin/publisher-retirement/'+plan.type+'/'+plan.slug)throw new Error('Use the dedicated retirement review branch; nothing changed.');
  const fresh=auditRetirement(root,plan.type,plan.slug);
  if(!fresh.ready||fresh.proof!==confirmation)throw new Error('Source or dependency evidence changed; nothing changed.');
  const target=path.join(root,fresh.sourcePath);
  const original=fs.readFileSync(target);
  const oldOutputs=fresh.outputs.map(file=>[file,fs.readFileSync(path.join(root,file))]);
  // All checks before mutation; restore exact files on local I/O failure.
  try {
    fs.writeFileSync(target,JSON.stringify(fresh.remainingRecords,null,2)+'\n');
    for(const file of fresh.outputs)fs.unlinkSync(path.join(root,file));
  }catch(error){
    fs.writeFileSync(target,original);
    for(const [file,bytes] of oldOutputs)fs.writeFileSync(path.join(root,file),bytes);
    throw error;
  }
  return fresh.outputs;
}
export function validateRetirementReview(root,base,head,branch) {
  if(!/^[a-f0-9]{40}$/.test(base||'')||! /^[a-f0-9]{40}$/.test(head||''))throw new Error('Invalid review revision.');
  const match=String(branch).match(/^admin\/publisher-retirement\/(game|retro-specials|retro-events|amiga-demo-music)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if(!match)throw new Error('Unexpected retirement review branch.');
  const plan=auditRetirement(root,match[1],match[2],base);
  if(!plan.ready)throw new Error('Base still contains dependencies or unowned route files. Separate dependency review required.');
  const rows=git(root,['diff','--no-renames','--name-status','-z',base,head]).split('\0').filter(Boolean);
  const actual=new Map();for(let i=0;i<rows.length;i+=2)actual.set(rows[i+1],rows[i]);
  const expected=new Map([[plan.sourcePath,'M'],...plan.outputs.map(file=>[file,'D'])]);
  if(actual.size!==expected.size||[...expected].some(([file,status])=>actual.get(file)!==status))throw new Error('Retirement review may alter only the selected catalogue and owned route pair.');
  const proposed=JSON.parse(git(root,['show',head+':'+plan.sourcePath]));
  if(!sameGameRecord(proposed,plan.remainingRecords))throw new Error('Retirement review altered unrelated catalogue records.');
  return true;
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
  try{
    if(process.argv[2]==='--validate-review') {
      const [,base,head,branch,...rest]=process.argv.slice(2);
      if(rest.length)throw new Error('Invalid review validation arguments.');
      validateRetirementReview(process.cwd(),base,head,branch);
      console.log('Exact reviewed retirement diff passed. Independent review, workflow qualification and owner merge approval remain required.');
    }else {
    const [type,slug,flag,confirmation,...rest]=process.argv.slice(2);
    if(rest.length||(flag&&flag!=='--prepare')||(!flag&&confirmation))throw new Error('Usage: node scripts/plan-content-retirement.mjs TYPE SLUG [--prepare TYPE/SLUG@HEAD]');
    const root=git(process.cwd(),['rev-parse','--show-toplevel']).trim(),plan=auditRetirement(root,type,slug);
    const {record,remainingRecords,needles,...report}=plan;
    console.log(JSON.stringify(report,null,2));
    if(flag==='--prepare'){
      prepareRetirement(root,plan,confirmation);
      console.log('Local review patch prepared. Inspect diff, regenerate owned indexes/SEO, run all validation, obtain independent review and explicit merge approval. No commit, PR or deployment was made.');
    }
    }
  }catch(error){console.error(error.message);process.exitCode=1;}
}
