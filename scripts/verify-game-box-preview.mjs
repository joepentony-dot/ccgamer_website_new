// Verify the real served Pages staging output against the release's own _site.
// The same read-only contract runs before upload on loopback and after deployment
// on the custom domain. Cloudflare commit previews are not the Pages artifact.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=path.resolve('_site');
const base=new URL(process.env.CCG_BOX_BASE_URL||'');
assert.ok(base.origin==='https://www.cheekycommodoregamer.co.uk' ||
  (base.protocol==='http:'&&base.hostname==='127.0.0.1'&&base.port),
  'Expected actual Pages custom domain or local staged server');
assert.equal(base.pathname,'/');
assert.equal(base.username+base.password+base.search+base.hash,'');
const sha=process.env.GITHUB_SHA||'local-staging';
const output=process.env.CCG_BOX_RECEIPT||'ccg-served-release-contract.json';
const attempts=Number(process.env.CCG_BOX_ATTEMPTS||1);
assert.ok(Number.isInteger(attempts)&&attempts>=1&&attempts<=6);
const receipt={sha,origin:base.origin,attempts:[],passed:false};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=relative=>fs.readFileSync(path.join(root,relative));
const catalogue=JSON.parse(read('games/games.json'));
const names=new Set(fs.readdirSync(path.join(root,'resources/images/games/boxes-3d')));
const candidates=slug=>[slug,slug[0].toUpperCase()+slug.slice(1),slug.toUpperCase()].map(n=>n+'.webp');
const expected=slug=>candidates(slug).find(n=>names.has(n))||'none';
const valid=slug=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)&&fs.existsSync(path.join(root,'games',slug,'index.html'));
const slugs=catalogue.map(game=>game?.slug).filter(slug=>typeof slug==='string'&&valid(slug));
const absent=expected('20-tons')==='none'?'20-tons':slugs.find(slug=>expected(slug)==='none');
const present=expected('ace-of-aces')!=='none'?'ace-of-aces':slugs.find(slug=>expected(slug)!=='none');
assert.ok(absent&&present&&slugs.includes(absent)&&slugs.includes(present),'Both staged artwork states must be represented');
const boxRoutes=[absent,present];
// Exact audited snapshot, imported from the release's own normaliser.
import {createRequire} from 'node:module';
const owner=createRequire(import.meta.url)('./normalize-public-header-shell.js');
const allFontRoutes=owner.GAME_FONT_PILOT_ROUTES.map(route=>route.split('/')[1]);
const fontRoutes=['20-tons','zeewolf','1942','another-world','ace-of-aces','wasteland','agony','gloom'];
assert.ok(allFontRoutes.every(slug=>slugs.includes(slug)),'Approved font route missing in exact staging');
const pilot='/resources/css/ccg-master-game-font-pilot.css';
const scope=owner.SCOPED_REGRESSION_PATH;
const originalScope=owner.ORIGINAL_REGRESSION_PATH;
function scopeLinks(html,slug){
  const route='games/'+slug+'/index.html';
  const reversed=owner.applyScopedGameRegressionCss(html,route,true);
  assert.notEqual(reversed,html,'Missing scoped regression stylesheet: '+slug);
  assert.equal(owner.applyScopedGameRegressionCss(reversed,route),html);
}
const combined='https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Roboto:wght@300;400;500;700&display=swap';
function markup(body,slug,file){
  const marker='data-ccg-prefilled="true" data-ccg-box3d-lookup="'+slug+':'+file+'"';
  assert.equal(body.split(marker).length,2,'Exact lookup marker required: '+slug);
  assert.equal(body.split('data-ccg-box3d-lookup=').length,2,'Ambiguous box lookup: '+slug);
  if(file==='none'){
    assert.equal(body.split('class="game-hero__box3d" hidden').length,2,'Absent slot must remain hidden');
    assert.match(body,/<img class="game-hero__box3d-img"\s+alt=""/);
    assert.ok(!body.includes('data-ccg-box3d-prefilled='));
  }else{
    assert.ok(body.includes('data-ccg-box3d-prefilled="true"'));
    assert.ok(body.includes('src="/resources/images/games/boxes-3d/'+file+'"'));
    assert.ok(!body.includes('class="game-hero__box3d" hidden'));
  }
}
async function fetchBytes(relative){
  const url=new URL(relative,base);
  assert.equal(url.origin,base.origin);
  url.searchParams.set('deployment',sha);
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Cache-Control':'no-cache'}});
  if(!r.ok)throw Error(relative+' HTTP '+r.status);
  return Buffer.from(await r.arrayBuffer());
}
async function asset(relative){
  const local=hash(read(relative.slice(1)));
  const served=hash(await fetchBytes(relative));
  assert.equal(served,local,'Served asset differs from exact staging: '+relative);
  return {path:relative,sha256:served};
}
function fontLinks(html){
  assert.equal(html.split('href="'+combined+'"').length,2,'Combined font link must be unique');
  assert.equal(html.split('href="'+pilot+'"').length,2,'Pilot master link must be unique');
  assert.ok(!html.includes('href="/resources/css/ccg-master.css"'),'Original master link must not remain');
}
function topPicks(html){
  const grid=html.match(/<div id="genreGamesGrid"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(grid,'Missing collection grid');
  const links=[...grid[1].matchAll(/<article class="ccg-card ccg-game-card ccg-game-card--fallback">[\s\S]*?<a href="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(links.length,24,'Expected 24 first-paint cards');
  assert.equal(new Set(links).size,24);
  return links;
}
try{
  for(let i=1;i<=attempts;i++){
    const row={attempt:i,assets:[],pages:[]};receipt.attempts.push(row);
    try{
      row.assets.push(await asset('/js/load-single-game.js'));
      for(const slug of boxRoutes){
        const file=expected(slug);
        const local=read('games/'+slug+'/index.html').toString('utf8');
        markup(local,slug,file);
        const live=(await fetchBytes('/games/'+slug+'/')).toString('utf8');
        markup(live,slug,file);
        row.pages.push({slug,file,markerVerified:true});
        if(file!=='none')row.assets.push(await asset('/resources/images/games/boxes-3d/'+file));
      }
      // Check every audited route in exact staging; independently sample both
      // platforms and artwork states over HTTP without 669 production requests.
      for(const slug of allFontRoutes) fontLinks(read('games/'+slug+'/index.html').toString('utf8'));
      row.stagedFontRoutes=allFontRoutes.length;
      for(const slug of allFontRoutes)scopeLinks(read('games/'+slug+'/index.html').toString('utf8'),slug);
      row.stagedScopedCssRoutes=allFontRoutes.length;
      const home=read('home.html').toString('utf8');
      assert.ok(home.includes(originalScope)&&!home.includes(scope),'Homepage must retain its full regression stylesheet');
      const servedHome=(await fetchBytes('/home.html')).toString('utf8');
      assert.ok(servedHome.includes(originalScope)&&!servedHome.includes(scope),'Served homepage must retain full regression stylesheet');
      for(const slug of fontRoutes){
        const html=(await fetchBytes('/games/'+slug+'/')).toString('utf8');
        fontLinks(html);
        scopeLinks(html,slug);
        row.pages.push({slug,fontLinksVerified:true,scopedCssVerified:true});
      }
      row.assets.push(await asset(pilot));
      row.assets.push(await asset(scope));
      row.assets.push(await asset(originalScope));
      const collection='/games/collections/top-picks.html';
      const links=topPicks(read(collection.slice(1)).toString('utf8'));
      assert.deepEqual(topPicks((await fetchBytes(collection)).toString('utf8')),links,'Served Top Picks fallback differs from staging');
      row.pages.push({path:collection,firstPaintCards:links.length});
      receipt.passed=true;
      console.log('Exact served release contract verified',JSON.stringify(receipt));
      break;
    }catch(error){
      row.error=error.message;
      if(i===attempts)throw error;
      await new Promise(resolve=>setTimeout(resolve,10000));
    }
  }
}catch(error){receipt.error=error.message;throw error;}
finally{
  fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});
  fs.writeFileSync(output,JSON.stringify(receipt,null,2));
}
