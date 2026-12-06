'use strict';
// Offline candidate. Run only against a qualified checkout, output to an empty staging directory.
const fs = require('node:fs');
const path = require('node:path');
const slugOK = /^[a-z0-9][a-z0-9-]{0,100}$/;
const origin = 'https://www.cheekycommodoregamer.co.uk';
const marker = /<a\b[^>]*\bdata-ccg-play-in-emulator="true"[^>]*>/gi;
const targetPattern = /^\/emulator\/c64\/\?game=([a-z0-9][a-z0-9-]{0,100})&amp;autoplay=1$/;
const html = (target, fallback) => `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,follow"><meta http-equiv="refresh" content="0;url=${target}"><title>CCG | Play C64 game</title></head><body><main><h1>Play C64 game</h1><p><a href="${target}">Continue to game</a></p><p><a href="${fallback}">Return to game page</a></p></main></body></html>\n`;
function build(root, previous = []) {
  const games = JSON.parse(fs.readFileSync(path.join(root,'games/games.json'),'utf8'));
  if (!Array.isArray(games) || !Array.isArray(previous)) throw Error('Invalid catalogue or prior routes');
  const slugs = new Map(); const videos = new Map();
  for (const g of games) { if(g.slug) slugs.set(g.slug,(slugs.get(g.slug)||0)+1); if(g.videoid) videos.set(g.videoid,(videos.get(g.videoid)||0)+1); }
  const routes = new Map(); const exceptions=[];
  for (const g of games.filter(g=>g.system==='C64')) {
    if (!slugOK.test(g.slug||'') || slugs.get(g.slug)!==1) { exceptions.push({slug:g.slug,reason:'invalid or ambiguous slug'});continue; }
    const fallback=`/games/${g.slug}/`;
    const page=fs.readFileSync(path.join(root,'games',g.slug,'index.html'),'utf8');
    const anchors=page.match(marker)||[];
    if(anchors.length>1) throw Error(`Multiple play anchors: ${g.slug}`);
    if(!anchors.length){exceptions.push({slug:g.slug,reason:'no approved generated play anchor'});continue;}
    const href=anchors[0].match(/\bhref="([^"]+)"/);
    const match=href&&href[1].match(targetPattern);
    if(!match)throw Error(`Invalid play target: ${g.slug}`);
    const videoId=/^[A-Za-z0-9_-]{11}$/.test(g.videoid||'')&&videos.get(g.videoid)===1?g.videoid:null;
    routes.set(g.slug,{slug:g.slug,videoId,status:'play',shortUrl:`${origin}/play/${g.slug}/`,target:href[1],fallback});
  }
  const historicalSlugs = new Set();
  for(const old of previous){
    if(historicalSlugs.has(old.slug))throw Error(`Duplicate historical route: ${old.slug}`);
    historicalSlugs.add(old.slug);
    if(!slugOK.test(old.slug||'')||old.fallback!==`/games/${old.slug}/`||slugs.get(old.slug)!==1||!games.some(g=>g.system==='C64'&&g.slug===old.slug))throw Error(`Historical route requires manual reconciliation: ${old.slug}`);
    if(!routes.has(old.slug)) routes.set(old.slug,{slug:old.slug,videoId:null,status:'fallback',shortUrl:`${origin}/play/${old.slug}/`,target:old.fallback,fallback:old.fallback});
  }
  return {routes:[...routes.values()].sort((a,b)=>a.slug.localeCompare(b.slug)),exceptions};
}
function expectedFiles(result){
  const files=new Map();
  for(const r of result.routes)files.set(`play/${r.slug}/index.html`,html(r.target,r.fallback));
  files.set('play-links.json',JSON.stringify(result,null,2)+'\n');
  return files;
}
function isolated(root,out){
  const a=path.resolve(root),b=path.resolve(out),rel=path.relative(a,b),back=path.relative(b,a);
  if(!rel||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel))||(!back.startsWith('..'+path.sep)&&back!=='..'&&!path.isAbsolute(back)))throw Error('Staging must be separate from checkout');
}
function write(root,out,previous=[]){
  isolated(root,out);
  realAncestors(path.dirname(path.resolve(out)));
  if(lstatOrNull(out))throw Error('Staging directory already exists');
  const result=build(root,previous);
  fs.mkdirSync(out,{recursive:true});
  for(const [name,content] of expectedFiles(result)){const file=path.join(out,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,content,{flag:'wx'});}
  return result;
}
function check(root,out,previous=[]){
  isolated(root,out);
  realAncestors(path.resolve(out));
  const result=build(root,previous), expected=expectedFiles(result), actual=new Set(), expectedDirs=new Set();
  for(const name of expected.keys()){let d=path.posix.dirname(name);while(d!=='.'){expectedDirs.add(d);d=path.posix.dirname(d);}}
  const walk=(dir,prefix='')=>{
    if(!fs.lstatSync(dir).isDirectory())throw Error(`Not a real directory: ${dir}`);
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const name=prefix+entry.name, file=path.join(dir,entry.name);
      if(entry.isDirectory()){if(!expectedDirs.has(name))throw Error(`Unexpected staged directory: ${name}`);walk(file,name+'/');}
      else if(entry.isFile())actual.add(name);
      else throw Error(`Unexpected file type: ${name}`);
    }
  };
  walk(out);
  for(const [name,content] of expected){if(!actual.delete(name)||fs.readFileSync(path.join(out,name),'utf8')!==content)throw Error(`Missing or stale generated file: ${name}`);}
  if(actual.size)throw Error(`Unexpected staged files: ${[...actual].join(', ')}`);
  return result;
}
// Strict preflight: a prior manifest must be obtained from a trusted, reviewed
// release checkpoint, not inferred from a directory name or page title.
function validatePrior(prior){
  if(!prior || !Array.isArray(prior.routes) || !Array.isArray(prior.exceptions))throw Error('Invalid trusted prior manifest');
  const seen=new Set();
  for(const r of prior.routes){
    if(!r || !slugOK.test(r.slug||'') || seen.has(r.slug) || r.fallback!==`/games/${r.slug}/` || r.shortUrl!==`${origin}/play/${r.slug}/` || !['play','fallback'].includes(r.status) || (r.status==='play'?!targetPattern.test(r.target):r.target!==r.fallback))throw Error('Invalid trusted prior route');
    seen.add(r.slug);
  }
  return prior;
}
function lstatOrNull(p){try{return fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function realAncestors(p){
  const absolute=path.resolve(p),parsed=path.parse(absolute);let cur=parsed.root;
  for(const part of absolute.slice(parsed.root.length).split(path.sep).filter(Boolean)){
    cur=path.join(cur,part);const st=lstatOrNull(cur);
    if(st&&!st.isDirectory())throw Error(`Unsafe directory ancestor: ${cur}`);
    if(!st)break;
  }
}
function checkCollisions(root,result,prior=null){
  root=path.resolve(root);realAncestors(root);
  const rootStat=lstatOrNull(root);if(!rootStat?.isDirectory())throw Error('Missing checkout directory');
  const previous=prior===null?null:validatePrior(prior);
  const old=previous?expectedFiles(previous):new Map();
  const proposed=expectedFiles(result);
  const play=path.join(root,'play'),manifest=path.join(root,'play-links.json');
  const manifestStat=lstatOrNull(manifest);
  if(manifestStat){if(!manifestStat.isFile()||!old.has('play-links.json')||fs.readFileSync(manifest,'utf8')!==old.get('play-links.json'))throw Error('Unowned or changed manifest collision');}
  else if(previous)throw Error('Trusted prior manifest missing from checkout');
  const playStat=lstatOrNull(play);
  if(playStat&&!playStat.isDirectory())throw Error('Unsafe play directory');
  // Whole namespace is owned or absent: never silently overwrite, remove, or
  // claim unknown pages, extra assets, empty directories, or symlinks.
  const seen=new Set();
  if(playStat)for(const name of fs.readdirSync(play)){
    const dir=path.join(play,name),st=lstatOrNull(dir),rel=`play/${name}/index.html`;
    if(!slugOK.test(name)||!st?.isDirectory()||!old.has(rel))throw Error(`Unowned route collision: ${name}`);
    const children=fs.readdirSync(dir);
    if(children.length!==1||children[0]!=='index.html')throw Error(`Unexpected route assets: ${name}`);
    const file=path.join(dir,'index.html');
    if(!lstatOrNull(file)?.isFile()||fs.readFileSync(file,'utf8')!==old.get(rel))throw Error(`Unowned or changed route collision: ${name}`);
    seen.add(rel);
  }
  for(const name of old.keys())if(name!=='play-links.json'&&!seen.has(name))throw Error(`Missing trusted prior route: ${name}`);
  for(const name of old.keys())if(!proposed.has(name))throw Error(`Historical route would disappear: ${name}`);
  return true;
}
module.exports={build,write,check,checkCollisions,html,validatePrior};
if(require.main===module){const args=process.argv.slice(2),verify=args[0]==='--check';if(verify)args.shift();const [root,out,prior]=args;if(!root||!out)throw Error('Usage: node build-play-links.cjs [--check] QUALIFIED_CHECKOUT STAGING_DIRECTORY [previous-play-links.json]');const priorManifest=prior?validatePrior(JSON.parse(fs.readFileSync(prior,'utf8'))):null;const old=priorManifest?priorManifest.routes:[];checkCollisions(root,build(root,old),priorManifest);const x=(verify?check:write)(path.resolve(root),path.resolve(out),old);console.log(`${x.routes.length} routes, ${x.exceptions.length} exceptions`);}
