// Read-only verification of the actual exact-commit Cloudflare deployment.
// Never send the GitHub token to a preview host or trust PR-authored URLs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const repo='joepentony-dot/ccgamer_website_new';
const sha=process.env.CCG_PREVIEW_HEAD||'';
const pr=process.env.CCG_PREVIEW_PR||'';
assert.equal(process.env.GITHUB_REPOSITORY,repo);
assert.match(sha,/^[0-9a-f]{40}$/);
assert.match(pr,/^\d+$/);
const token=process.env.CCG_PREVIEW_GITHUB_TOKEN;
assert.ok(token,'GitHub read token required');
const receipt={sha,pr,attempts:[],passed:false};
const output='ccg-box-art-preview-verification.json';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const localRuntime=hash(fs.readFileSync('js/load-single-game.js'));
const localNames=new Set(fs.readdirSync('resources/images/games/boxes-3d'));
const catalogue=JSON.parse(fs.readFileSync('games/games.json','utf8'));
function expected(slug){
  assert.equal(catalogue.filter(game=>game?.slug===slug).length,1);
  return [slug,slug[0].toUpperCase()+slug.slice(1),slug.toUpperCase()].map(n=>n+'.webp').find(n=>localNames.has(n))||'none';
}
const routes=['20-tons','ace-of-aces'];
assert.equal(expected(routes[0]),'none');
assert.notEqual(expected(routes[1]),'none');
async function previewUrl(){
  const response=await fetch('https://api.github.com/repos/'+repo+'/issues/'+pr+'/comments?per_page=100',{
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'CCG-preview-qualification'},
    redirect:'error',signal:AbortSignal.timeout(15000)
  });
  if(!response.ok)throw Error('GitHub comment lookup HTTP '+response.status);
  const comments=await response.json();
  for(const comment of [...comments].reverse()){
    if(comment.user?.login!=='cloudflare-workers-and-pages[bot]'||comment.user?.type!=='Bot')continue;
    const body=String(comment.body||'');
    if(!body.includes('Deployment successful!')||!body.includes('| '+sha.slice(0,8)+' |'))continue;
    const match=body.match(/<a href=['"](https:\/\/[a-z0-9]+-ccgamer-website-new\.joepentony\.workers\.dev)['"]>Commit Preview URL<\/a>/);
    if(match)return match[1];
  }
  throw Error('No successful exact-head Cloudflare commit preview receipt');
}
async function get(base,path){
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000),headers:{'Cache-Control':'no-cache'}});
  if(!response.ok)throw Error(path+' HTTP '+response.status);
  return Buffer.from(await response.arrayBuffer());
}
try{
  // Bounded retry for preview build availability only. No fallback to a
  // different SHA, branch alias, production page or unverified static HTML.
  let base;
  for(let i=1;i<=12;i++){
    try{base=await previewUrl();receipt.attempts.push({i,base});break;}
    catch(error){receipt.attempts.push({i,error:error.message});if(i===12)throw error;await new Promise(resolve=>setTimeout(resolve,10000));}
  }
  receipt.preview=base;
  receipt.runtimeSha256=hash(await get(base,'/js/load-single-game.js'));
  assert.equal(receipt.runtimeSha256,localRuntime,'Preview runtime is not the exact candidate bytes');
  receipt.pages=[];
  for(const slug of routes){
    const file=expected(slug);
    const html=(await get(base,'/games/'+slug+'/')).toString('utf8');
    const marker='data-ccg-prefilled="true" data-ccg-box3d-lookup="'+slug+':'+file+'"';
    const row={slug,file,markerMatches:html.split(marker).length===2};
    receipt.pages.push(row);
    assert.ok(row.markerMatches,'Cloudflare preview does not serve the staged lookup for '+slug);
    if(file==='none'){
      assert.ok(html.includes('class="game-hero__box3d" hidden'));
    }else{
      const assetPath='/resources/images/games/boxes-3d/'+file;
      assert.ok(html.includes('src="'+assetPath+'"'));
      row.assetSha256=hash(await get(base,assetPath));
      assert.equal(row.assetSha256,hash(fs.readFileSync('.'+assetPath)),'Preview artwork differs from repository');
    }
  }
  receipt.passed=true;
  console.log('Exact Cloudflare preview box-art staging verified',JSON.stringify(receipt));
}catch(error){
  receipt.error=error.message;
  throw error;
}finally{
  fs.writeFileSync(output,JSON.stringify(receipt,null,2));
}
