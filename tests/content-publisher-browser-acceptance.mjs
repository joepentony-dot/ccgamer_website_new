// Native browser rehearsal, using production page/modules and only synthetic
// transport responses. Every request is intercepted; no real GitHub/Supabase
// credentials, public site writes, GitHub Actions or paid APIs are possible.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const { chromium }=require(process.env.CCG_BROWSER_MODULE || 'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const origin='https://publisher-e2e.invalid', site='https://www.cheekycommodoregamer.co.uk';
const repo='joepentony-dot/ccgamer_website_new';
const root=process.cwd(), sourcePath='games/games.json', awardPath='data/zzap64-awards/1990.json';
const description='This synthetic game description covers the original release, the controls, the artwork and the different stages. It gives readers factual context about the platform and explains how the archive brings together relevant video coverage, historical information and preserved reference material for retro game research.';
const summary='A synthetic archive video description for a safe isolated browser rehearsal of the publishing tool.';
const game={slug:'fixture-game',id:'fixture_game',system:'C64',title:'Fixture Game',sorttitle:'Fixture Game',year:1988,genres:['Action'],collections:[],description,videoid:'abcdefghijk',thumbnail:'resources/images/thumbnails/all/fixture-game.webp',pdf:'',disk:[],download_status:'',lemon:[],zzap:[],ccg_rating:6,ccg_rating_reason:'',credits:{publisher:['Fixture Publisher'],producer:'',coder:[],graphics:[],musician:[],re_releaser:[],developer:''},developer:''};
const feature={id:'fixture-video',type:'retro-specials',slug:'fixture-video',title:'Fixture Video',youtubeId:'ZYXWVUTSRQP',membersOnly:false,summary,description,seo:{title:'Fixture Video',description:summary},order:0,collection:'retro-specials',created_at:'2020-01-01T00:00:00Z'};
const sha=value=>createHash('sha1').update(value).digest('hex');
const blobs=new Map(),trees=new Map(),commits=new Map(),refs=new Map(),reviews=[];
const writes=[], unexpected=[], errors=[], reports=[];
let dispatches=0, deployedFiles, reviewMap={years:[1989],entries:{}};
function blob(bytes){const content=Buffer.from(bytes);const id=sha(content);blobs.set(id,content);return id;}
function tree(files){const id=sha(JSON.stringify([...files].sort()));trees.set(id,new Map(files));return id;}
function commit(treeSha,parents,message=''){const result={sha:sha(JSON.stringify([treeSha,parents,message])),tree:{sha:treeSha},parents:parents.map(sha=>({sha}))};commits.set(result.sha,result);return result;}
const baseFiles=new Map([[sourcePath,blob(JSON.stringify([game]))],['data/retro-specials.json',blob(JSON.stringify([feature]))],['data/retro-events.json',blob('[]')],['data/amiga-demo-music.json',blob('[]')],['data/video-metadata.json',blob('{"videos":{}}')]]);
const first=commit(tree(baseFiles),[],'test fixture');refs.set('main',first.sha);deployedFiles=new Map(baseFiles);
function filesAt(revision){return trees.get(commits.get(refs.get(revision)||revision)?.tree.sha);}
function changedPaths(a,b){const left=filesAt(a),right=filesAt(b);return [...new Set([...left.keys(),...right.keys()])].filter(p=>left.get(p)!==right.get(p)).map(filename=>({filename,status:left.has(filename)?right.has(filename)?'modified':'removed':'added'}))}
function distance(from,to){let i=0;while(to){if(to===from)return i;to=commits.get(to)?.parents[0]?.sha;i++;}return -1;}
function simulateReviewedMerge(pr){assert.equal(pr.state,'open');refs.set('main',pr.head.sha);pr.state='closed';pr.merged=true;pr.merge_commit_sha=pr.head.sha;deployedFiles=new Map(filesAt(pr.head.sha));}
function simulateGameBuild(slug) {
  const parent=refs.get('main'),files=new Map(filesAt(parent)),record=JSON.parse(blobs.get(files.get(sourcePath))).find(game=>game.slug===slug);
  assert.ok(record);
  const url=site+'/games/'+slug+'/';
  const html='<html data-ccg-page="single-game"><head><link rel="canonical" href="'+url+'"><meta property="og:url" content="'+url+'"><meta name="robots" content="index,follow"></head><body><h1 id="gameHeroTitle">'+record.title+'</h1><p>'+record.description+'</p></body></html>';
  files.set('games/'+slug+'/index.html',blob(html));
  const built=commit(tree(files),[parent],'synthetic generated game page');refs.set('main',built.sha);deployedFiles=files;
}
function pageHistory(revision,filename) {
  let current=revision;while(current){const row=commits.get(current),parent=row?.parents[0]?.sha;if(!row)return [];
    if(filesAt(current).get(filename)!==filesAt(parent)?.get(filename))return [{sha:current}];current=parent;}
  return [];
}
const json=(r,status=200)=>({status,contentType:'application/json',body:JSON.stringify(r),headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-allow-headers':'authorization, content-type, accept, x-github-api-version'}});
function github(req,u) {
  const endpoint=decodeURIComponent(u.pathname.slice(('/repos/'+repo).length)),method=req.method(),body=['POST','PATCH','PUT'].includes(method)?req.postDataJSON()||{}:{};
  if(method==='OPTIONS')return json({},200);
  if(method!=='GET')writes.push({method,endpoint,body});
  if(endpoint==='/git/ref/heads/main'&&method==='GET')return json({ref:'refs/heads/main',object:{sha:refs.get('main')}});
  if(endpoint.startsWith('/git/ref/heads/')&&method==='GET'){const name=endpoint.slice(15);return refs.has(name)?json({ref:'refs/heads/'+name,object:{sha:refs.get(name)}}):json({},404);}
  if(endpoint.startsWith('/git/matching-refs/heads/')){const prefix=endpoint.slice(25);return json([...refs].filter(([name])=>name.startsWith(prefix)).map(([name,sha])=>({ref:'refs/heads/'+name,object:{sha}})));}
  if(endpoint.startsWith('/contents/')){const name=endpoint.slice(10),files=filesAt(u.searchParams.get('ref')||'main');const id=files?.get(name);return id?json({type:'file',sha:id,encoding:'base64',content:blobs.get(id).toString('base64')}):json({},404);}
  if(endpoint==='/git/blobs'&&method==='POST')return json({sha:blob(Buffer.from(body.content,body.encoding==='base64'?'base64':'utf8'))},201);
  if(endpoint.startsWith('/git/blobs/')&&method==='GET'){const id=endpoint.slice(11);return blobs.has(id)?json({sha:id,encoding:'base64',content:blobs.get(id).toString('base64')}):json({},404);}
  if(endpoint==='/git/trees'&&method==='POST'){const files=new Map(trees.get(body.base_tree)||[]);for(const row of body.tree){if(row.sha===null)files.delete(row.path);else files.set(row.path,row.sha);}return json({sha:tree(files)},201);}
  if(endpoint==='/git/commits'&&method==='POST')return json(commit(body.tree,body.parents,body.message),201);
  if(endpoint.startsWith('/git/commits/')&&method==='GET'){const result=commits.get(endpoint.slice(13));return result?json(result):json({},404);}
  if(endpoint.startsWith('/git/refs/heads/')&&method==='PATCH')return json({message:'protected branch'},403);
  if(endpoint==='/git/refs'&&method==='POST'){const name=body.ref.slice(11);if(refs.has(name))return json({},422);refs.set(name,body.sha);return json({ref:body.ref,object:{sha:body.sha}},201);}
  if(endpoint==='/pulls'&&method==='GET'){const wanted=u.searchParams.get('head')?.split(':').slice(1).join(':');const state=u.searchParams.get('state');return json(reviews.filter(pr=>(!wanted||pr.head.ref===wanted)&&(!state||state==='all'||pr.state===state)));}
  if(endpoint==='/pulls'&&method==='POST'){const n=reviews.length+100,pr={number:n,state:'open',head:{ref:body.head,sha:refs.get(body.head),repo:{full_name:repo}},base:{ref:body.base,repo:{full_name:repo}},html_url:'https://github.com/'+repo+'/pull/'+n};reviews.push(pr);return json(pr,201);}
  if(endpoint.startsWith('/pulls/')&&method==='GET')return json(reviews.find(pr=>pr.number===Number(endpoint.slice(7)))||{},200);
  if(endpoint==='/commits'&&method==='GET')return json(pageHistory(u.searchParams.get('sha')||refs.get('main'),u.searchParams.get('path')));
  if(endpoint.startsWith('/compare/')){const [a,b]=endpoint.slice(9).split('...'),ahead=distance(a,b),behind=distance(b,a);return json({ahead_by:Math.max(0,ahead),behind_by:ahead>=0?0:Math.max(1,behind),status:ahead===0?'identical':ahead>0?'ahead':'behind',files:changedPaths(a,b)});}
  if(endpoint.includes('/actions/workflows/games-publishing.yml/runs'))return json({workflow_runs:[]});
  if(endpoint.includes('/actions/workflows/games-publishing.yml/dispatches')){dispatches++;return json({message:'lost dispatch confirmation'},503);}
  unexpected.push(method+' '+endpoint);return json({message:'unexpected synthetic request'},500);
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg','.woff2':'font/woff2'};
function fakeSession(role){return role?{user:{id:'fixture-account-'+role,email:'fixture@example.invalid',app_metadata:{role}},expires_at:Math.floor(Date.now()/1000)+3600}:null;}
async function context(role,viewport={width:1366,height:900}){
  const ctx=await browser.newContext({viewport,serviceWorkers:'block'});
  await ctx.route('**/*',async route=>{
    try{
      const req=route.request(),u=new URL(req.url()),p=decodeURIComponent(u.pathname);
      if(u.origin==='https://api.github.com'&&p.startsWith('/repos/'+repo))return route.fulfill(github(req,u));
      if(u.origin===origin||u.origin===site){
        if(p==='/js/ccg-supabase-client.js')return route.fulfill({contentType:'text/javascript',body:`window.ccgSupabase={isReady:true,getClient:async()=>({auth:{getSession:async()=>({data:{session:${JSON.stringify(fakeSession(role))}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}})};`});
        if(p==='/resources/js/auth/auth-core.js')return route.fulfill({contentType:'text/javascript',body:'export const getCurrentUser=async()=>null, loginUser=async()=>({}), sendPasswordReset=async()=>({}), updatePassword=async()=>({});'});
        if(p==='/admin/login.html')return route.fulfill({contentType:'text/html',body:'<h1>Fixture login</h1>'});
        if(p==='/data/zzap64-review-links.json')return route.fulfill(json(reviewMap));
        const deployedPath=p.endsWith('/')?p+'index.html':p;const id=deployedFiles.get(deployedPath.slice(1));if(id)return route.fulfill({contentType:mime[path.extname(deployedPath)]||'application/octet-stream',body:blobs.get(id),headers:{'access-control-allow-origin':'*'}});
        if(p===awardPath.replace(/^/,'/')||p.startsWith('/data/publisher-enrichment'))return route.fulfill(json({},404));
        const filename=path.resolve(root,'.'+p);if(filename.startsWith(root+path.sep)&&fs.existsSync(filename)&&fs.statSync(filename).isFile())return route.fulfill({path:filename,contentType:mime[path.extname(filename)]||'application/octet-stream'});
        // Nonessential images/fonts/scripts unrelated to publishing cannot escape
        // the harness. Missing MODULES fail naturally, not silently.
        if(req.resourceType()==='script' && !p.startsWith('/admin/js/')&& !p.startsWith('/resources/js/'))return route.fulfill({contentType:'text/javascript',body:''});
        return route.fulfill({status:404,body:''});
      }
      return route.fulfill({status:404,body:''});
    }catch(e){unexpected.push(String(e));return route.fulfill(json({},500));}
  });
  return ctx;
}
const waitUntil=async predicate=>{const end=Date.now()+15000;while(!predicate()){if(Date.now()>end)throw new Error('Fixture operation did not settle');await new Promise(resolve=>setTimeout(resolve,50));}};
const start=async page=>{await page.goto(origin+'/admin/content-publisher.html');await page.waitForFunction(()=>document.body.dataset.publisherReady==='true');await page.locator('[data-tab="overview"]').waitFor({state:'visible'});assert.equal(await page.locator('[data-connection-badge]').textContent(),'Live data loaded');};
const idle=page=>page.waitForFunction(()=>!document.body.dataset.publisherOperation);
const fill=(page,kind,name,value)=>page.locator('[data-'+kind+'-field="'+name+'"]').fill(String(value));
const click=(page,selector)=>page.locator(selector).click();
const tab=(page,name)=>click(page,'[data-tab="'+name+'"]');
const preflight=async(page,kind,result='pass')=>{const count=writes.length;await click(page,'[data-preflight="'+kind+'"]');await page.waitForFunction(([kind,result])=>document.querySelector('[data-preflight-result="'+kind+'"]').dataset.state===result,[kind,result]);await idle(page);assert.equal(writes.length,count,'preflight must be read-only');};
const receiptValue=async(page,kind,slug)=>{await tab(page,'status');await page.locator('[data-source-receipt-select]').selectOption(kind+':'+slug);};
const submit=async(page,selector,expectedReviews)=>{await click(page,selector);await waitUntil(()=>reviews.length>=expectedReviews);await idle(page);await page.waitForFunction(selector=>!document.querySelector(selector).disabled,selector);assert.equal(reviews.length,expectedReviews);};
try{
  for(const role of [null,'member']){
    const ctx=await context(role),page=await ctx.newPage();await page.goto(origin+'/admin/content-publisher.html');await page.waitForURL('**/admin/login.html?reason=*');assert.equal(writes.length,0);await ctx.close();reports.push('role gate '+(role||'anonymous'));
  }
  const ctx=await context('admin'),page=await ctx.newPage();page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(15000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await start(page);
  await page.locator('[data-github-details] summary').click();await page.locator('[data-github-token]').fill('synthetic-token-not-a-credential');
  await page.locator('[data-github-token]').dispatchEvent('change');
  // Awards: real draft restore, read-only preflight, protected-main review,
  // verified simulated deployment and reviewed deletion rollback.
  await tab(page,'zzap');await fill(page,'zzap','year',1990);await fill(page,'zzap','records','January | Fixture Award | Sizzler | 90 | C64');
  await preflight(page,'zzap');await page.waitForFunction(()=>document.querySelector('[data-zzap-form] [data-draft-status]').textContent.includes('Draft saved'));
  await page.reload();await page.waitForFunction(()=>document.body.dataset.publisherReady==='true');await tab(page,'zzap');await click(page,'[data-zzap-form] [data-draft-restore]');
  assert.equal(await page.locator('[data-zzap-field="year"]').inputValue(),'1990');await preflight(page,'zzap');await submit(page,'[data-publish-zzap]',1);
  assert.equal(refs.get('main'),first.sha);await receiptValue(page,'awards','1990');await click(page,'[data-action="check-source-receipt"]');await idle(page);
  assert.match(await page.locator('[data-source-receipt-status]').textContent(),/Review is open/);
  simulateReviewedMerge(reviews[0]);reviewMap={years:[1989,1990],entries:{'1990|january|c64|Fixture Award':{precision:'page',issue:57,page:20,url:'https://www.zzap64.co.uk/cgi-bin/displaypage.pl?issue=57&page=20'}}};
  await click(page,'[data-action="check-source-receipt"]');await idle(page);assert.match(await page.locator('[data-source-receipt-status]').textContent(),/deployment verified/);
  const awardHead=refs.get('main');await click(page,'[data-action="rollback-source-receipt"]');await idle(page);assert.equal(reviews.length,2);assert.equal(refs.get('main'),awardHead);assert.equal(filesAt(reviews[1].head.sha).has(awardPath),false);
  simulateReviewedMerge(reviews[1]);reviewMap={years:[1989],entries:{}};await click(page,'[data-action="check-source-receipt"]');await idle(page);assert.match(await page.locator('[data-source-receipt-status]').textContent(),/deployment verified/);reports.push('award draft → preflight → protected PR → verified deployment → reviewed rollback → verified absence');
  // Existing feature edit preflight and reviewed source update.
  await tab(page,'video');await page.locator('[data-feature-edit-mode]').selectOption('edit');await page.locator('[data-feature-edit-select]').selectOption('retro-specials:fixture-video');await fill(page,'feature','description',description+' Updated editorial text.');
  await preflight(page,'feature');await submit(page,'[data-publish-feature]',3);await page.locator('[data-feature-receipt-select]').selectOption('feature/retro-specials/fixture-video');await click(page,'[data-action="check-feature-receipt"]');await idle(page);
  assert.match(await page.locator('[data-feature-receipt-status]').textContent(),/Review #/);reports.push('feature edit → preflight → protected review → read-only recovery');
  // Existing game editor: source guard parity, artwork optimization and review.
  await tab(page,'game');await page.locator('[data-game-edit-mode]').selectOption('edit');await page.locator('[data-game-edit-select]').selectOption('fixture-game');await fill(page,'game','description','A short description with too few words for the publish-time source contract.');
  await preflight(page,'game','blocked');await fill(page,'game','description',description+' Additional source detail.');await preflight(page,'game');
  const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const c=canvas.getContext('2d');c.fillStyle='#126';c.fillRect(0,0,640,480);return canvas.toDataURL('image/png').split(',')[1];});
  await page.locator('[data-game-box3d-file]').setInputFiles({name:'box.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await page.waitForFunction(()=>document.querySelector('[data-box3d-optimization-status]').textContent.includes('3D box ready'));
  await preflight(page,'game');await submit(page,'[data-publish-game]',4);
  await receiptValue(page,'game-edit','fixture-game');await click(page,'[data-action="check-source-receipt"]');await idle(page);assert.match(await page.locator('[data-source-receipt-status]').textContent(),/Review is open/);simulateReviewedMerge(reviews[3]);simulateGameBuild('fixture-game');
  await click(page,'[data-action="check-source-receipt"]');await idle(page);assert.match(await page.locator('[data-source-receipt-status]').textContent(),/deployment verified/);
  const editedHead=refs.get('main');await click(page,'[data-action="rollback-source-receipt"]');await idle(page);assert.equal(reviews.length,5);assert.equal(refs.get('main'),editedHead);
  const restored=JSON.parse(blobs.get(filesAt(reviews[4].head.sha).get(sourcePath)));assert.equal(restored[0].description,description);
  assert.ok(!filesAt(reviews[4].head.sha).has('resources/images/games/boxes-3d/fixture-game.webp'));
  simulateReviewedMerge(reviews[4]);simulateGameBuild('fixture-game');await click(page,'[data-action="check-source-receipt"]');await idle(page);assert.match(await page.locator('[data-source-receipt-status]').textContent(),/deployment verified/);
  reports.push('game edit → invalid source rejected → WebP box optimized → protected review → generated deployment → reviewed field/art rollback → verified deployment');
  // New intake: a lost dispatch response must not start another workflow after reload.
  await tab(page,'game');await page.locator('[data-game-edit-mode]').selectOption('create');await click(page,'[data-action="reset-game"]');
  await fill(page,'game','title','Fixture New Game');await page.locator('[data-game-field="system"]').selectOption('C64');await fill(page,'game','year',1988);
  await fill(page,'game','publisher','Fixture Publisher');await fill(page,'game','description',description);await fill(page,'game','youtubeUrl','https://www.youtube.com/watch?v=12345678901');
  await page.locator('[data-game-genres] input[type="checkbox"]').first().check({force:true});
  await page.locator('[data-game-thumbnail-file]').setInputFiles({name:'thumbnail.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await page.waitForFunction(()=>document.querySelector('[data-thumbnail-optimization-status]').textContent.includes('Optimised:'));
  await preflight(page,'game');const beforeIntake=refs.get('main');await click(page,'[data-publish-game]');await waitUntil(()=>dispatches===1);
  await page.waitForFunction(()=>document.querySelector('[data-publisher-recovery-message]').textContent.includes('Publication status could not be confirmed'));
  assert.equal(refs.get('main'),beforeIntake);assert.equal(reviews.length,5);await page.reload();await page.waitForFunction(()=>document.body.dataset.publisherReady==='true');
  await receiptValue(page,'game-intake','fixture-new-game');await click(page,'[data-action="resume-source-intake"]');
  await page.waitForFunction(()=>document.querySelector('[data-publisher-recovery-message]').textContent.includes('previous workflow dispatch is unconfirmed'));
  assert.equal(dispatches,1);reports.push('new game → WebP thumbnail → isolated intake → ambiguous dispatch recovery without duplication');
  // Retirement UI never mutates a catalogue or ref, and cannot verify an unmerged review.
  await tab(page,'status');const beforeRetirement=writes.length;
  await page.locator('[data-retirement-type]').selectOption('game');
  await page.locator('[data-retirement-slug]').fill('fixture-game');
  await click(page,'[data-action="audit-retirement"]');await idle(page);
  assert.match(await page.locator('[data-retirement-status]').textContent(),/Repository audit and review are required/);
  assert.equal(await page.locator('[data-retirement-command]').inputValue(),'node scripts/plan-content-retirement.mjs game fixture-game');
  await page.locator('[data-retirement-pr]').fill('999');await click(page,'[data-action="verify-retirement"]');await idle(page);
  assert.match(await page.locator('[data-retirement-verify-status]').textContent(),/not been verified as merged/);
  assert.equal(writes.length,beforeRetirement);reports.push('retirement audit read-only; unmerged review rejected');
  // Mobile viewport: actual dashboard and controls have no horizontal overflow.
  await page.setViewportSize({width:390,height:844});await tab(page,'overview');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'mobile overview overflow');await tab(page,'status');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'mobile recovery overflow');
  reports.push('mobile overview and recovery navigation');
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  assert.equal(writes.some(w=>w.endpoint.endsWith('/merge')||w.body.force===true),false);
  console.log(JSON.stringify({status:'pass',reports,reviewCount:reviews.length,dispatches,allNetworkIntercepted:true,productionWrites:0},null,2));
  await ctx.close();
}finally{await browser.close();}
