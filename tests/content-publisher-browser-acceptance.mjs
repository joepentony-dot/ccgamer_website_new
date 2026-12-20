// Native browser rehearsal, using production page/modules and only synthetic
// transport responses. Every request is intercepted; no real GitHub/Supabase
// credentials, public site writes, GitHub Actions or paid APIs are possible.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {buildRelatedItems}=require('../scripts/generate-retro-pages.js');
const { chromium }=require(process.env.CCG_BROWSER_MODULE || 'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const origin='https://publisher-e2e.invalid', site='https://www.cheekycommodoregamer.co.uk';
const repo='joepentony-dot/ccgamer_website_new';
const root=process.cwd(), sourcePath='games/games.json', awardPath='data/zzap64-awards/1990.json';
const description='This synthetic game description covers the original release, the controls, the artwork and the different stages. It gives readers factual context about the platform and explains how the archive brings together relevant video coverage, historical information and preserved reference material for retro game research.';
const summary='A synthetic archive video description for a safe isolated browser rehearsal of the publishing tool.';
const game={slug:'fixture-game',id:'fixture_game',system:'C64',title:'Fixture Game',sorttitle:'Fixture Game',year:1988,genres:['Action'],collections:['Adventure'],description,videoid:'abcdefghijk',thumbnail:'resources/images/thumbnails/all/fixture-game.webp',pdf:'',disk:[],download_status:'',lemon:[],zzap:[],ccg_rating:6,ccg_rating_reason:'',credits:{publisher:['Fixture Publisher'],producer:'',coder:[],graphics:[],musician:[],re_releaser:[],developer:''},developer:''};
const feature={id:'fixture-video',type:'retro-specials',slug:'fixture-video',title:'Fixture Video',youtubeId:'ZYXWVUTSRQP',membersOnly:false,summary,description,seo:{title:'Fixture Video',description:summary},order:0,collection:'retro-specials',created_at:'2020-01-01T00:00:00Z'};
const relatedFixtures=[1,2,3].map((number,index)=>({...feature,id:'fixture-related-'+number,slug:'fixture-related-'+number,title:'Fixture Related '+number,youtubeId:'RELATED000'+number,seo:{...feature.seo,title:'Fixture Related '+number},order:index+1}));
const sha=value=>createHash('sha1').update(value).digest('hex');
const blobs=new Map(),trees=new Map(),commits=new Map(),refs=new Map(),reviews=[];
const writes=[], unexpected=[], errors=[], reports=[];
let dispatches=0, deployedFiles, workflowRun=null, workflowJobReads=0, reviewMap={years:[1989],entries:{}};
function blob(bytes){const content=Buffer.from(bytes);const id=sha(content);blobs.set(id,content);return id;}
function tree(files){const id=sha(JSON.stringify([...files].sort()));trees.set(id,new Map(files));return id;}
function commit(treeSha,parents,message=''){const result={sha:sha(JSON.stringify([treeSha,parents,message])),tree:{sha:treeSha},parents:parents.map(sha=>({sha}))};commits.set(result.sha,result);return result;}
const baseFiles=new Map([[sourcePath,blob(JSON.stringify([game]))],['data/retro-specials.json',blob(JSON.stringify([feature,...relatedFixtures]))],['data/retro-events.json',blob('[]')],['data/amiga-demo-music.json',blob('[]')],['data/video-metadata.json',blob('{"videos":{}}')]]);
const first=commit(tree(baseFiles),[],'test fixture');refs.set('main',first.sha);deployedFiles=new Map(baseFiles);
function filesAt(revision){return trees.get(commits.get(refs.get(revision)||revision)?.tree.sha);}
function changedPaths(a,b){const left=filesAt(a),right=filesAt(b);return [...new Set([...left.keys(),...right.keys()])].filter(p=>left.get(p)!==right.get(p)).map(filename=>({filename,status:left.has(filename)?right.has(filename)?'modified':'removed':'added'}))}
function distance(from,to){const pending=[[to,0]],seen=new Set();while(pending.length){const [node,depth]=pending.shift();if(!node||seen.has(node))continue;if(node===from)return depth;seen.add(node);for(const parent of commits.get(node)?.parents||[])pending.push([parent.sha,depth+1]);}return -1;}
function simulateReviewedMerge(pr){assert.equal(pr.state,'open');refs.set('main',pr.head.sha);pr.state='closed';pr.merged=true;pr.merge_commit_sha=pr.head.sha;deployedFiles=new Map(filesAt(pr.head.sha));}
function simulateGameBuild(slug) {
  const parent=refs.get('main'),files=new Map(filesAt(parent)),record=JSON.parse(blobs.get(files.get(sourcePath))).find(game=>game.slug===slug);
  assert.ok(record);
  const url=site+'/games/'+slug+'/';
  const html='<html data-ccg-page="single-game"><head><link rel="canonical" href="'+url+'"><meta property="og:url" content="'+url+'"><meta name="robots" content="index,follow"></head><body><h1 id="gameHeroTitle">'+record.title+'</h1><p>'+record.description+'</p></body></html>';
  files.set('games/'+slug+'/index.html',blob(html));
  const built=commit(tree(files),[parent],'synthetic generated game page');refs.set('main',built.sha);deployedFiles=files;
}
function simulateFeatureBuild(type,slug) {
  const parent=refs.get('main'),files=new Map(filesAt(parent)),records=JSON.parse(blobs.get(files.get('data/'+type+'.json'))),record=records.find(video=>video.slug===slug);
  assert.ok(record);
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const url=site+'/'+type+'/'+slug+'/',title=esc(record.seo.title),description=esc(record.seo.description);
  const html='<html data-ccg-page="retro-video" data-ccg-video-watch="true"><head><link rel="canonical" href="'+url+'"><meta property="og:url" content="'+url+'"><meta property="og:video" content="https://www.youtube.com/embed/'+record.youtubeId+'"><meta property="og:title" content="'+title+'"><meta name="description" content="'+description+'"><meta property="og:description" content="'+description+'"><title>'+title+'</title></head><body><h1 class="retro-video-page__title">'+esc(record.title)+'</h1><p class="retro-video-page__summary">'+esc(record.summary)+'</p><section class="retro-video-page__description-block"><h2>About this feature</h2><p class="retro-video-page__description">'+esc(record.description)+'</p></section>'+(record.membersOnly?'<p class="game-tag">Members only</p>':'')+buildRelatedItems(records,slug,'/'+type+'/')+'</body></html>';
  files.set(type+'/'+slug+'/index.html',blob(html));
  const built=commit(tree(files),[parent],'synthetic generated feature page');refs.set('main',built.sha);deployedFiles=files;
}
function simulateIntakeMainMerge(slug,intakeSha) {
  // Mirror authoritative publishing: preserve saved intake SHA as a parent
  // of the generated snapshot, then create a true protected-main merge.
  const parent=refs.get('main'),files=new Map(filesAt(parent)),intake=filesAt(intakeSha);
  const record=JSON.parse(blobs.get(intake.get(sourcePath))).find(game=>game.slug===slug);
  const current=JSON.parse(blobs.get(files.get(sourcePath)));
  assert.ok(record);assert.ok(!current.some(game=>game.slug===slug));
  files.set(sourcePath,blob(JSON.stringify([...current,record])));
  files.set(record.thumbnail,intake.get(record.thumbnail));
  files.set('data/video-metadata.json',deployedFiles.get('data/video-metadata.json'));
  const page='games/'+slug+'/index.html',url=site+'/games/'+slug+'/';
  const html='<html data-ccg-page="single-game"><head><link rel="canonical" href="'+url+'"><meta property="og:url" content="'+url+'"><meta name="robots" content="index,follow"></head><body><h1 id="gameHeroTitle">'+record.title+'</h1><p>'+record.description+'</p></body></html>';
  files.set(page,blob(html));
  const output=commit(tree(files),[parent,intakeSha],'synthetic generated intake snapshot');
  const merged=commit(output.tree.sha,[parent,output.sha],'synthetic protected generated-output merge');
  refs.set('main',merged.sha);
  // Simulate split deployment: HTML has arrived but the source catalogue
  // and optimized thumbnail are still stale. This is not verified live.
  deployedFiles=new Map(deployedFiles);deployedFiles.set(page,files.get(page));
  return files;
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
  if(endpoint.includes('/actions/workflows/games-publishing.yml/runs'))return json({workflow_runs:workflowRun?[workflowRun]:[]});
  if(workflowRun&&endpoint==='/actions/runs/'+workflowRun.id)return json(workflowRun);
  if(workflowRun&&endpoint==='/actions/runs/'+workflowRun.id+'/jobs'){workflowJobReads++;return json({jobs:[{steps:['Sync verified YouTube metadata','Run authoritative publishing command','Confirm generated public HTML is canonical','Verify generated publishing diff','Confirm protected files are unchanged'].map(name=>({name,conclusion:'success',status:'completed'}))}]});}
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
  // The publisher-specific layout is served from the admin-only namespace:
  // the actual CSS must load in the browser, not merely be referenced in HTML.
  assert.ok(await page.evaluate(()=>Array.from(document.styleSheets).some(sheet=>new URL(sheet.href||location.href).pathname==='/admin/css/ccg-content-publisher.css')));
  assert.equal(await page.locator('.publisher-dashboard-grid').evaluate(node=>getComputedStyle(node).display),'grid');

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
  assert.match(await page.locator('[data-feature-receipt-status]').textContent(),/Review #/);
  simulateReviewedMerge(reviews.at(-1));simulateFeatureBuild('retro-specials','fixture-video');
  await click(page,'[data-action="check-feature-receipt"]');await idle(page);assert.match(await page.locator('[data-feature-receipt-status]').textContent(),/verified live/);
  const featureHead=refs.get('main'),featureReviewCount=reviews.length;await click(page,'[data-action="rollback-feature-receipt"]');await idle(page);
  assert.equal(reviews.length,featureReviewCount+1);assert.equal(refs.get('main'),featureHead);
  assert.equal(JSON.parse(blobs.get(filesAt(reviews.at(-1).head.sha).get('data/retro-specials.json')))[0].description,description);
  simulateReviewedMerge(reviews.at(-1));simulateFeatureBuild('retro-specials','fixture-video');await click(page,'[data-action="check-feature-receipt"]');await idle(page);assert.match(await page.locator('[data-feature-receipt-status]').textContent(),/verified live/);
  reports.push('feature edit → preflight → protected review → verified watch page → reviewed rollback → verified original watch page');
  // Related-only publication must not become live when the JSON deployment
  // lands before the newly generated related cards.
  await page.reload();await page.waitForFunction(()=>document.body.dataset.publisherReady==='true');await tab(page,'video');
  await page.locator('[data-feature-edit-mode]').selectOption('edit');await page.locator('[data-feature-edit-select]').selectOption('retro-specials:fixture-video');
  await fill(page,'feature','relatedSlugs','fixture-related-3, fixture-related-2, fixture-related-1');
  await preflight(page,'feature');const relatedParent=refs.get('main');await submit(page,'[data-publish-feature]',reviews.length+1);
  assert.equal(refs.get('main'),relatedParent);
  const priorFeature=JSON.parse(blobs.get(filesAt(relatedParent).get('data/retro-specials.json')))[0];
  const nextFeature=JSON.parse(blobs.get(filesAt(reviews.at(-1).head.sha).get('data/retro-specials.json')))[0];
  assert.deepEqual(Object.keys(nextFeature).filter(key=>JSON.stringify(nextFeature[key])!==JSON.stringify(priorFeature[key])),['relatedSlugs']);
  simulateReviewedMerge(reviews.at(-1));
  await tab(page,'status');await page.locator('[data-feature-receipt-select]').selectOption('feature/retro-specials/fixture-video');
  const relatedWrites=writes.length;
  await click(page,'[data-action="check-feature-receipt"]');await idle(page);
  assert.match(await page.locator('[data-feature-receipt-status]').textContent(),/public deployment is still unconfirmed/i);
  simulateFeatureBuild('retro-specials','fixture-video');
  await click(page,'[data-action="check-feature-receipt"]');await idle(page);
  assert.match(await page.locator('[data-feature-receipt-status]').textContent(),/verified live/);
  assert.equal(writes.length,relatedWrites);
  reports.push('related-only feature edit → protected review → source deployed but old related cards blocked → generated related cards verified');
  // New feature, including real form validation, exact source, review and deployed watch page.
  await tab(page,'video');await page.locator('[data-feature-edit-mode]').selectOption('create');await page.locator('[data-feature-field="type"]').selectOption('retro-events');
  await fill(page,'feature','title','Fixture New Feature');await fill(page,'feature','slug','fixture-new-feature');
  await fill(page,'feature','youtubeUrl','https://www.youtube.com/watch?v=98765432101');await fill(page,'feature','summary',summary);await fill(page,'feature','description',description);
  await preflight(page,'feature');const newFeatureHead=refs.get('main');await submit(page,'[data-publish-feature]',reviews.length+1);
  assert.equal(refs.get('main'),newFeatureHead);await page.locator('[data-feature-receipt-select]').selectOption('feature/retro-events/fixture-new-feature');
  simulateReviewedMerge(reviews.at(-1));simulateFeatureBuild('retro-events','fixture-new-feature');await click(page,'[data-action="check-feature-receipt"]');await idle(page);assert.match(await page.locator('[data-feature-receipt-status]').textContent(),/verified live/);
  reports.push('new video feature → preflight → protected review → verified watch page');

  // Existing game editor: source guard parity, artwork optimization and review.
  await tab(page,'game');await page.locator('[data-game-edit-mode]').selectOption('edit');await page.locator('[data-game-edit-select]').selectOption('fixture-game');await fill(page,'game','description','A short description with too few words for the publish-time source contract.');
  await preflight(page,'game','blocked');await fill(page,'game','description',description+' Additional source detail.');await preflight(page,'game');
  const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const c=canvas.getContext('2d');c.fillStyle='#126';c.fillRect(0,0,640,480);return canvas.toDataURL('image/png').split(',')[1];});
  await page.locator('[data-game-box3d-file]').setInputFiles({name:'box.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await page.waitForFunction(()=>document.querySelector('[data-box3d-optimization-status]').textContent.includes('3D box ready'));
  await preflight(page,'game');await submit(page,'[data-publish-game]',reviews.length+1);
  await receiptValue(page,'game-edit','fixture-game');await click(page,'[data-action="check-source-receipt"]');await idle(page);assert.match(await page.locator('[data-source-receipt-status]').textContent(),/Review is open/);simulateReviewedMerge(reviews.at(-1));simulateGameBuild('fixture-game');
  await click(page,'[data-action="check-source-receipt"]');await idle(page);assert.match(await page.locator('[data-source-receipt-status]').textContent(),/deployment verified/);
  const editedHead=refs.get('main'),gameReviewCount=reviews.length;await click(page,'[data-action="rollback-source-receipt"]');await idle(page);assert.equal(reviews.length,gameReviewCount+1);assert.equal(refs.get('main'),editedHead);
  const restored=JSON.parse(blobs.get(filesAt(reviews.at(-1).head.sha).get(sourcePath)));assert.equal(restored[0].description,description);
  assert.ok(!filesAt(reviews.at(-1).head.sha).has('resources/images/games/boxes-3d/fixture-game.webp'));
  simulateReviewedMerge(reviews.at(-1));simulateGameBuild('fixture-game');await click(page,'[data-action="check-source-receipt"]');await idle(page);assert.match(await page.locator('[data-source-receipt-status]').textContent(),/deployment verified/);
  reports.push('game edit → invalid source rejected → WebP box optimized → protected review → generated deployment → reviewed field/art rollback → verified deployment');
  // Runtime-only edit must recover without inventing a generated HTML commit.
  await page.reload();await page.waitForFunction(()=>document.body.dataset.publisherReady==='true');
  await tab(page,'game');await page.locator('[data-game-edit-mode]').selectOption('edit');await page.locator('[data-game-edit-select]').selectOption('fixture-game');
  await fill(page,'game','pdf','https://example.org/fixture-manual.pdf');
  await page.locator('[data-game-collections] input[type="checkbox"]').first().uncheck({force:true});
  await preflight(page,'game');
  const runtimeParent=refs.get('main'),runtimePage='games/fixture-game/index.html',priorPublic=new Map(deployedFiles);
  const previousRecord=JSON.parse(blobs.get(filesAt(runtimeParent).get(sourcePath)))[0];
  await submit(page,'[data-publish-game]',reviews.length+1);
  const nextRecord=JSON.parse(blobs.get(filesAt(reviews.at(-1).head.sha).get(sourcePath)))[0];
  assert.deepEqual(Object.keys(nextRecord).filter(key=>JSON.stringify(nextRecord[key])!==JSON.stringify(previousRecord[key])).sort(),['collections','pdf']);
  assert.equal(refs.get('main'),runtimeParent);
  simulateReviewedMerge(reviews.at(-1));
  assert.equal(filesAt(refs.get('main')).get(runtimePage),filesAt(runtimeParent).get(runtimePage));
  const nextPublic=new Map(deployedFiles);deployedFiles=priorPublic;
  await receiptValue(page,'game-edit','fixture-game');const runtimeWrites=writes.length;
  await click(page,'[data-action="check-source-receipt"]');await idle(page);
  assert.match(await page.locator('[data-source-receipt-status]').textContent(),/Public deployment is not yet confirmed/);
  deployedFiles=nextPublic;
  await click(page,'[data-action="check-source-receipt"]');await idle(page);
  assert.match(await page.locator('[data-source-receipt-status]').textContent(),/deployment verified/);
  assert.equal(writes.length,runtimeWrites);
  reports.push('runtime-only manual and collection edit → protected review → stale catalogue blocked → unchanged canonical and exact live catalogue verified');
  // New intake: a lost dispatch response must not start another workflow after reload.
  await tab(page,'game');await page.locator('[data-game-edit-mode]').selectOption('create');await click(page,'[data-action="reset-game"]');
  await fill(page,'game','title','Fixture New Game');await page.locator('[data-game-field="system"]').selectOption('C64');await fill(page,'game','year',1988);
  await fill(page,'game','publisher','Fixture Publisher');await fill(page,'game','description',description);await fill(page,'game','youtubeUrl','https://www.youtube.com/watch?v=12345678901');
  await page.locator('[data-game-genres] input[type="checkbox"]').first().check({force:true});
  await page.locator('[data-game-thumbnail-file]').setInputFiles({name:'thumbnail.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await page.waitForFunction(()=>document.querySelector('[data-thumbnail-optimization-status]').textContent.includes('Optimised:'));
  await preflight(page,'game');const beforeIntake=refs.get('main'),beforeIntakeReviews=reviews.length;await click(page,'[data-publish-game]');await waitUntil(()=>dispatches===1);
  await page.waitForFunction(()=>document.querySelector('[data-publisher-recovery-message]').textContent.includes('Publication status could not be confirmed'));
  assert.equal(refs.get('main'),beforeIntake);assert.equal(reviews.length,beforeIntakeReviews);await page.reload();await page.waitForFunction(()=>document.body.dataset.publisherReady==='true');
  await receiptValue(page,'game-intake','fixture-new-game');await click(page,'[data-action="resume-source-intake"]');
  await page.waitForFunction(()=>document.querySelector('[data-publisher-recovery-message]').textContent.includes('previous workflow dispatch is unconfirmed'));
  assert.equal(dispatches,1);reports.push('new game → WebP thumbnail → isolated intake → ambiguous dispatch recovery without duplication');
  // The previously ambiguous run becomes visible, finishes, preserves the
  // original intake ancestry and publishes in stages. Do not show Live until
  // the exact public source *and* artwork are deployed.
  const intakeSha=refs.get('admin/intake-fixture-new-game');assert.ok(intakeSha);
  workflowRun={id:50001,status:'completed',conclusion:'success',display_title:'Game intake fixture-new-game:'+intakeSha,run_attempt:1};
  // The completed metadata workflow has returned a verified video record;
  // the strict completion guard must also see this upstream success.
  deployedFiles.set('data/video-metadata.json',blob(JSON.stringify({videos:{'12345678901':{title:'Fixture New Game',publishedAt:'2026-12-20T10:00:00Z',duration:'PT8M',thumbnailUrl:'https://i.ytimg.com/vi/12345678901/hqdefault.jpg'}}})));
  await click(page,'[data-action="resume-game-publication"]');await waitUntil(()=>workflowJobReads>0);
  const finalDeployment=simulateIntakeMainMerge('fixture-new-game',intakeSha);
  await page.waitForFunction(()=>document.querySelector('[data-source-receipt-status]').textContent.includes('Public deployment is not yet confirmed'));
  const jobState=await page.evaluate(sha=>Object.keys(localStorage).filter(k=>k.startsWith('ccg_publisher_last_game_publication_v2:')).map(k=>JSON.parse(localStorage.getItem(k))).filter(row=>row.sourceSha===sha).map(row=>row.status),intakeSha);
  assert.ok(jobState.length>0);assert.ok(jobState.every(status=>status!=='live'),'canonical-only deployment must never mark the last saved job live');
  assert.doesNotMatch(await page.locator('[data-pipeline-step="live"] b').textContent(),/^Live$|verified/i);
  deployedFiles=new Map(finalDeployment);
  await page.waitForFunction(()=>document.querySelector('[data-source-receipt-status]').textContent.includes('deployment verified'));
  await page.waitForFunction(()=>document.querySelector('[data-pipeline-step="live"]').classList.contains('is-ok'));
  assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('[data-pipeline-step]')).every(node=>node.classList.contains('is-ok'))),'all seven publication stages must be verified');
  assert.equal(dispatches,1);reports.push('recovered run → protected generated-output ancestry → partial deployment blocked → exact catalogue/artwork/live confirmation');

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
