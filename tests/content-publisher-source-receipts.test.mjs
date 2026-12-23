import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openSourceReceipts, planGameEditRollback, planAwardsRollback, awardsDeploymentMatches, checkSourceReceipt, planSourceRollback, resolveReceiptContent, GAME_PATH} from '../admin/js/content-publisher-source-receipts.mjs';
const sha=c=>c.repeat(40);
const base=sha('a'),source=sha('b'),tree=sha('c'),head=sha('d');
const config={owner:'joepentony-dot',repo:'ccgamer_website_new',branch:'main'};
const previous={slug:'alpha',id:'alpha',system:'C64',title:'Alpha',videoid:'abcdefghijk',description:'Curated',thumbnail:'resources/images/thumbnails/all/alpha.webp',credits:{publisher:['Original']},zzap:[]};
const edited={...previous,title:'Alpha edited',description:'Edited'};
const later={...edited,credits:{publisher:['Original'],coder:'Verified credit'},zzap:['verified link']};
const sibling={...previous,slug:'beta',id:'beta',thumbnail:'resources/images/thumbnails/all/beta.webp'};
const awards=[{year:1990,month:'January',system:'C64',title:'Alpha',award:'Sizzler',score:90}];
const awardPath='data/zzap64-awards/1990.json';
const awardMap={years:[1989,1990],entries:{'1990|january|c64|Alpha':{precision:'page',issue:57,page:25,url:'https://www.zzap64.co.uk/cgi-bin/displaypage.pl?issue=57&page=25'}}};
const memory=()=>{const map=new Map();return {get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const store=storage=>openSourceReceipts({storage,userId:'alice',config,now:()=>1});
const rev=(kind='game-edit',slug='alpha',assets=[])=>({kind,slug,...(kind==='awards'?{}:{videoId:edited.videoid}),assets,baseSha:base,sourceSha:source,treeSha:tree});
const receipt=(kind='game-edit',slug='alpha',assets=[])=>store(memory()).prepare(rev(kind,slug,assets));
function file(data,blob=sha('e')) {return {type:'file',encoding:'base64',sha:blob,content:Buffer.from(JSON.stringify(data)).toString('base64')}}
function missing(){return Object.assign(new Error('not found'),{status:404})}
function fake({files={},paths=[GAME_PATH],headSha=head,review=false}={}) {
  const calls=[];
  const request=async endpoint=>{
    calls.push(endpoint);
    if(endpoint==='/git/commits/'+source)return {sha:source,tree:{sha:tree},parents:[{sha:base}]};
    if(endpoint==='/compare/'+base+'...'+source)return {ahead_by:1,behind_by:0,files:paths.map(filename=>({filename}))};
    if(endpoint==='/compare/'+base+'...'+headSha)return {ahead_by:3,behind_by:0};
    if(endpoint==='/git/ref/heads/main')return {ref:'refs/heads/main',object:{sha:headSha}};
    if(endpoint==='/git/ref/heads/admin/intake-alpha')return {ref:'refs/heads/admin/intake-alpha',object:{sha:source}};
    if(endpoint.startsWith('/git/ref/heads/admin/publisher-review/'))throw missing();
    if(endpoint.startsWith('/pulls?'))return [];
    if(endpoint.startsWith('/contents/')) {
      const [path,query]=endpoint.slice(10).split('?ref=');
      const result=files[decodeURIComponent(query)]?.[decodeURIComponent(path)];
      if(!result)throw missing();return result;
    }
    throw Error('unexpected '+endpoint);
  };
  return {calls,request};
}
test('source receipt scopes game intake and edit to one logical game across reload, users and repositories',()=>{
  const storage=memory(),a=store(storage),row=a.prepare(rev('game-intake'));
  assert.equal(store(storage).get('game-edit','alpha').sourceSha,source);
  assert.throws(()=>a.prepare(rev()),/unresolved/);
  assert.equal(openSourceReceipts({storage,userId:'bob',config}).list().length,0);
  assert.equal(openSourceReceipts({storage,userId:'alice',config:{...config,repo:'other'}}).list().length,0);
  a.update(row,'live');
  const next=a.prepare({...rev(),sourceSha:sha('f')});assert.equal(next.kind,'game-edit');
  assert.throws(()=>a.update(row,'live'),/changed/);
  assert.equal(JSON.stringify(next).includes('Curated'),false);
});
test('failed durable storage stops a source receipt and stale rollback cannot overwrite newer receipt',()=>{
  const storage=memory(),s=store(storage);const row=s.prepare(rev());
  const rollback=s.prepareRollback(row,{...rev(),sourceSha:sha('f')});
  assert.equal(rollback.rollbackOf,source);assert.equal(rollback.status,'prepared');
  assert.throws(()=>s.prepareRollback(row,rev()),/changed/);
  const broken=memory();broken.setItem=()=>{};assert.throws(()=>store(broken).prepare(rev()),/not retained/);
});
test('existing-game rollback restores only changed fields and preserves later verified enrichment and siblings',()=>{
  const plan=planGameEditRollback({receipt:receipt(),previous:[previous,sibling],submitted:[edited,sibling],current:[sibling,later]});
  assert.deepEqual(plan.records,[sibling,{...later,title:previous.title,description:previous.description}]);
});
test('existing-game rollback blocks later editorial edits, route moves, identity duplicates and collisions',()=>{
  for(const invalid of [{...later,description:'Newer editorial'},{...later,system:'AMIGA'}])assert.throws(()=>planGameEditRollback({receipt:receipt(),previous:[previous],submitted:[edited],current:[invalid]}),/differ/);
  assert.throws(()=>planGameEditRollback({receipt:receipt(),previous:[previous],submitted:[edited],current:[edited,edited]}),/duplicated/);
  assert.throws(()=>planGameEditRollback({receipt:receipt(),previous:[previous],submitted:[edited],current:[edited,{...sibling,id:'alpha'}]}),/conflict/);
  assert.throws(()=>planGameEditRollback({receipt:receipt('game-intake'),previous:[],submitted:[edited],current:[edited]}),/separate review/);
});
test('award rollback only allows unchanged newly created year; refuses pre-existing or superseded data',()=>{
  const r=receipt('awards','1990');
  assert.deepEqual(planAwardsRollback({receipt:r,before:null,intended:awards,current:awards}),{path:awardPath,recordCount:1});
  assert.throws(()=>planAwardsRollback({receipt:r,before:awards,intended:awards,current:awards}),/unchanged newly/);
  assert.throws(()=>planAwardsRollback({receipt:r,before:null,intended:awards,current:[{...awards[0],score:99}]}),/unchanged newly/);
});
test('award deployment requires exact source, exact review keys and direct scan URLs; rollback verifies absence',()=>{
  assert.equal(awardsDeploymentMatches(1990,awards,awards,awardMap),true);
  assert.equal(awardsDeploymentMatches(1990,awards,[{...awards[0],score:99}],awardMap),false);
  assert.equal(awardsDeploymentMatches(1990,awards,awards,{...awardMap,entries:{wrong:{precision:'page'}}}),false);
  const bad=structuredClone(awardMap);bad.entries['1990|january|c64|Alpha'].url='https://www.zzap64.co.uk.evil.test/cgi-bin/displaypage.pl?issue=57&page=25';
  assert.equal(awardsDeploymentMatches(1990,awards,awards,bad),false);
  assert.equal(awardsDeploymentMatches(1990,null,null,{years:[1989],entries:{}}),true);
  assert.equal(awardsDeploymentMatches(1990,null,null,awardMap),false);
});
test('immutable source check recovers a saved game intake without writing or dispatching',async()=>{
  const f=fake({files:{[base]:{[GAME_PATH]:file([sibling])},[source]:{[GAME_PATH]:file([sibling,edited])},[head]:{[GAME_PATH]:file([sibling])}}});
  const result=await checkSourceReceipt({receipt:receipt('game-intake'),config,request:f.request,verifyGame:()=>{throw Error('not live')}});
  assert.equal(result.resume,true);assert.equal(result.status,'intake');
  assert.ok(f.calls.every(call=>!call.includes('/dispatches')));
});
test('game recovery checks changed editor fields, artwork and live verifier; newer changed title is not confirmed',async()=>{
  const f=fake({files:{[base]:{[GAME_PATH]:file([previous])},[source]:{[GAME_PATH]:file([edited])},[head]:{[GAME_PATH]:file([later])}}});
  let invoked=false;
  const result=await checkSourceReceipt({receipt:receipt(),config,request:f.request,verifyGame:async options=>{invoked=true;assert.deepEqual(options.expected,later);return true}});
  assert.equal(result.status,'live');assert.equal(invoked,true);
  const stale=fake({files:{[base]:{[GAME_PATH]:file([previous])},[source]:{[GAME_PATH]:file([edited])},[head]:{[GAME_PATH]:file([{...later,title:'Changed again'}])}}});
  assert.equal((await checkSourceReceipt({receipt:receipt(),config,request:stale.request,verifyGame:()=>{throw Error('must not verify')}})).status,'unconfirmed');
});
test('receipt classifies only exact box-only edits for canonical-page verification, including reviewed removal', async()=>{
  const box='resources/images/games/boxes-3d/alpha.webp';
  const art=file('artwork',sha('1'));
  const cases=[
    {assets:[box],paths:[box],submitted:previous,asset:art,boxOnly:true},
    {assets:[box],paths:[GAME_PATH,box],submitted:edited,asset:art,boxOnly:false},
    {assets:[box],paths:[GAME_PATH],submitted:previous,asset:art,boxOnly:false},
    {assets:[],paths:[GAME_PATH],submitted:edited,boxOnly:false},
    {assets:[previous.thumbnail],paths:[previous.thumbnail],submitted:previous,asset:art,boxOnly:false},
    {assets:[box],paths:[box],submitted:previous,rollback:true,boxOnly:true},
    {assets:[box],paths:[box],submitted:previous,boxOnly:false}
  ];
  for(const c of cases){
    const files={
      [base]:{[GAME_PATH]:file([previous]),[box]:art},
      [source]:{[GAME_PATH]:file([c.submitted])},
      [head]:{[GAME_PATH]:file([c.submitted])}
    };
    if(c.asset){for(const key of [source,head])files[key][c.assets[0]]=c.asset;}
    const row={...receipt('game-edit','alpha',c.assets),...(c.rollback?{rollbackOf:sha('f')}:{})};
    let called=false;
    const result=await checkSourceReceipt({receipt:row,config,request:fake({files,paths:c.paths}).request,
      verifyGame:async options=>{called=true;assert.equal(options.boxArtworkOnly,c.boxOnly);assert.equal(options.revision,source);return true;}});
    assert.equal(called,true);assert.equal(result.status,'live');
  }
  const stale={ [base]:{[GAME_PATH]:file([previous])},
    [source]:{[GAME_PATH]:file([previous]),[box]:art},
    [head]:{[GAME_PATH]:file([previous]),[box]:file('newer',sha('2'))} };
  assert.equal((await checkSourceReceipt({receipt:receipt('game-edit','alpha',[box]),config,request:fake({files:stale,paths:[box]}).request,
    verifyGame:()=>{throw Error('must not verify mismatched asset')}})).status,'unconfirmed');
});

test('intake verification tolerates added source links and credits without losing supplied editorial data',async()=>{
  const f=fake({files:{[base]:{[GAME_PATH]:file([])},[source]:{[GAME_PATH]:file([edited]),[edited.thumbnail]:file('image')},[head]:{[GAME_PATH]:file([later]),[edited.thumbnail]:file('image')}}});
  assert.equal((await checkSourceReceipt({receipt:receipt('game-intake'),config,request:f.request,verifyGame:async()=>true})).status,'live');
});
test('award recovery never claims live from same count or another repository',async()=>{
  const f=fake({paths:[awardPath],files:{[source]:{[awardPath]:file(awards)},[head]:{[awardPath]:file(awards)}}});
  assert.equal((await checkSourceReceipt({receipt:receipt('awards','1990'),config,request:f.request,verifyAwards:async()=>false})).status,'accepted');
  const outside={...config,repo:'other'};
  assert.equal((await checkSourceReceipt({receipt:receipt('awards','1990'),config:outside,request:f.request,verifyAwards:()=>{throw Error('must not probe production')}})).status,'accepted');
});
test('rollback supports exact award deletion and rejects unexpected changed paths in a receipt',async()=>{
  const f=fake({paths:[awardPath],files:{[source]:{[awardPath]:file(awards)},[head]:{[awardPath]:file(awards)}}});
  assert.deepEqual((await planSourceRollback({receipt:receipt('awards','1990'),request:f.request,head})).files,[{path:awardPath,delete:true}]);
  const malicious=fake({paths:[awardPath,'index.html']});
  await assert.rejects(planSourceRollback({receipt:receipt('awards','1990'),request:malicious.request,head}),/outside/);
});
test('artwork rollback restores exact prior blob, refuses later replacement and never overwrites siblings',async()=>{
  const asset=previous.thumbnail;
  const image=Buffer.alloc(64);image.write('RIFF',0);image.write('WEBP',8);image.write('VP8X',12);image[24]=99;image[27]=99;
  const artwork=blob=>({type:'file',encoding:'base64',sha:blob,content:image.toString('base64')});
  const paths=[GAME_PATH,asset], r=receipt('game-edit','alpha',[asset]);
  const files={[base]:{[GAME_PATH]:file([previous]),[asset]:artwork(sha('1'))},[source]:{[GAME_PATH]:file([edited]),[asset]:artwork(sha('2'))},[head]:{[GAME_PATH]:file([later]),[asset]:artwork(sha('2'))}};
  const plan=await planSourceRollback({receipt:r,request:fake({paths,files}).request,head});
  assert.deepEqual(plan.files[1],{path:asset,blobSha:sha('1')});
  files[head][asset]=artwork(sha('3'));
  await assert.rejects(planSourceRollback({receipt:r,request:fake({paths,files}).request,head}),/artwork differs/);
});
test('source recovery UI and writers persist before ref mutation and use review-only rollback',()=>{
  const js=readFileSync('admin/js/content-publisher.js','utf8'),edit=readFileSync('admin/js/content-publisher-existing-game-update.js','utf8'),status=readFileSync('admin/js/content-publisher-status-reconciler.js','utf8');
  assert.match(js,/data-source-receipt-select/);
  assert.match(js,/onPrepared\?\.\(\{sourceSha:chosen,baseSha:headSha,treeSha:tree.sha\}\)/);
  assert.ok(js.indexOf('onPrepared?.({sourceSha:chosen')<js.indexOf("method:'POST',body:{ref:intakeRef"));
  assert.match(edit,/onPrepared\?\.\(\{sourceSha:commit.sha/);
  assert.match(js,/identity:reviewIdentity\(row.kind,row.slug\),reviewOnly:true/);
  assert.match(status,/saveStoredJob\(marked,true\)/);
  assert.match(status,/job.dispatchRequestedAt && \(!run \|\| run.id===job.dispatchPriorRunId\)/);
});

test('large catalogue content resolves immutable blob bytes, refuses mismatched blob identity',async()=>{
  const metadata={type:'file',sha:sha('e'),encoding:'none',content:''};
  const expected=file([previous],sha('e'));
  const read=await resolveReceiptContent(async endpoint=>{assert.equal(endpoint,'/git/blobs/'+sha('e'));return expected;},metadata,GAME_PATH);
  assert.equal(read.content,expected.content);
  await assert.rejects(resolveReceiptContent(async()=>({...expected,sha:sha('f')}),metadata,GAME_PATH),/Unable to verify/);
});

test('same-path thumbnail receipt permits unchanged page only for genuine same-size WebP replacement',async()=>{
  const path=previous.thumbnail;
  function image(width,height,marker,hash){
    const bytes=Buffer.alloc(32);bytes.write('RIFF',0);bytes.write('WEBP',8);bytes.write('VP8X',12);bytes.writeUIntLE(width-1,24,3);bytes.writeUIntLE(height-1,27,3);bytes[31]=marker;
    return {type:'file',encoding:'base64',sha:sha(hash),content:bytes.toString('base64')};
  }
  const original=image(320,400,1,'1'),replacement=image(320,400,2,'2');
  for(const [prior,next,paths,submitted,wanted] of [
    [original,replacement,[path],previous,{path,width:320,height:400}],
    [original,image(321,400,2,'2'),[path],previous,null],
    [null,replacement,[path],previous,null],
    [original,original,[path],previous,null],
    [original,replacement,[GAME_PATH,path],previous,null],
    [original,replacement,[GAME_PATH,path],edited,null]
  ]){
    const files={[base]:{[GAME_PATH]:file([previous]),...(prior?{[path]:prior}:{})},
      [source]:{[GAME_PATH]:file([submitted]),[path]:next},[head]:{[GAME_PATH]:file([submitted]),[path]:next}};
    const result=await checkSourceReceipt({receipt:receipt('game-edit','alpha',[path]),config,request:fake({files,paths}).request,verifyGame:async options=>{
      assert.deepEqual(options.thumbnailArtworkOnly,wanted);assert.equal(options.revision,source);return true;
    }});
    assert.equal(result.status,'live');
  }
});

test('only a single immutable allowlisted runtime edit gets the unchanged-canonical-page proof',async()=>{
  const collected={...previous,collections:['adventure']};
  const fields={collections:['adventure'],pdf:'https://example.org/manual.pdf',disk:['https://example.org/game.d64'],download_status:'authorised',lemon:['https://www.lemon64.com/game/alpha'],zzap:['https://www.zzap64.co.uk/alpha']};
  const eligible=[...Object.entries(fields).map(([key,value])=>({...previous,[key]:value})),{...previous,...fields}];
  for(const [submitted,current,priorRecords,submittedRecords,paths,wanted] of [
    ...eligible.map(record=>[record,record,[previous,sibling],[record,sibling],[GAME_PATH],base]),
    [collected,collected,[previous,sibling],[collected,sibling],[GAME_PATH],base],
    [collected,{...collected,title:'Later'},[previous],[collected],[GAME_PATH],null],
    [{...collected,title:'Edited'},{...collected,title:'Edited'},[previous],[{...collected,title:'Edited'}],[GAME_PATH],null],
    [collected,collected,[previous,sibling],[collected,{...sibling,title:'Other edit'}],[GAME_PATH],null],
    [collected,collected,[previous],[collected],['resources/images/games/boxes-3d/alpha.webp'],null],
    ...[{...collected,ccg_rating:9},{...collected,description:'New description'},{...collected,unrecognised:'new'}].map(record=>[record,record,[previous],[record],[GAME_PATH],null]),
    [previous,previous,[previous],[previous],[GAME_PATH],null]
  ]){
    const assets=paths.filter(path=>path!==GAME_PATH);
    const files={[base]:{[GAME_PATH]:file(priorRecords)},[source]:{[GAME_PATH]:file(submittedRecords)},[head]:{[GAME_PATH]:file([current])}};
    const result=await checkSourceReceipt({receipt:receipt('game-edit','alpha',assets),config,request:fake({files,paths}).request,
      verifyGame:async options=>{assert.deepEqual(options.expected,current);assert.equal(options.catalogueOnlyBaseSha,wanted);return true;}});
    assert.equal(result.status,'live');
  }
});

test('publisher, optimiser, reconciler and writer share the same receipt account module and writer URL',()=>{
  const main=readFileSync('admin/js/content-publisher.js','utf8'),optimiser=readFileSync('admin/js/content-publisher-image-optimizer.js','utf8'),reconciler=readFileSync('admin/js/content-publisher-status-reconciler.js','utf8'),writer=readFileSync('admin/js/content-publisher-existing-game-update.js','utf8'),html=readFileSync('admin/content-publisher.html','utf8');
  const version=(source,stem)=>source.match(new RegExp(stem.replaceAll('.','\\.')+'\\?v=([^"\\x27]+)'))?.[1];
  assert.ok(version(main,'content-publisher-status-reconciler.js'));
  assert.equal(version(main,'content-publisher-status-reconciler.js'),version(optimiser,'content-publisher-status-reconciler.js'));
  assert.ok(version(main,'content-publisher-source-receipts.mjs'));
  assert.equal(version(main,'content-publisher-source-receipts.mjs'),version(reconciler,'content-publisher-source-receipts.mjs'));
  assert.equal(version(main,'content-publisher-source-receipts.mjs'),version(writer,'content-publisher-source-receipts.mjs'));
  assert.ok(version(main,'content-publisher-existing-game-update.js'));
  assert.equal(version(main,'content-publisher-existing-game-update.js'),version(reconciler,'content-publisher-existing-game-update.js'));
  assert.equal(version(main,'content-publisher-live-verification.mjs'),version(writer,'content-publisher-live-verification.mjs'));
  assert.equal(version(html,'content-publisher.js'),version(html,'content-publisher-image-optimizer.js'));
  assert.match(main,/await verifyPublishedCatalogueOnlyRevision\(options\)/);
});

test('real versioned writer reaches its first read only when the authenticated publisher account is shared',async()=>{
  // Import the exact URLs actually declared in the dashboard, not unversioned test aliases.
  const main=readFileSync('admin/js/content-publisher.js','utf8');
  const specifier=stem=>main.match(new RegExp("['\\\"](\\./"+stem.replaceAll('.','\\.')+"\\?v=[^'\\\"]+)['\\\"]"))?.[1];
  const load=stem=>import(new URL('../admin/js/'+specifier(stem).slice(2),import.meta.url).href);
  const receiptModule=await load('content-publisher-source-receipts.mjs');
  const writerModule=await load('content-publisher-existing-game-update.js');
  const saved={window:globalThis.window,document:globalThis.document,fetch:globalThis.fetch};
  const validation={hidden:true,innerHTML:'',classList:{toggle(){}}};
  const fields=new Map([
    ['[data-game-edit-select]',{value:'alpha'}],
    ['[data-github-token]',{value:'fixture-not-a-real-token'}],
    ['[data-game-validation]',validation]
  ]);
  const calls=[];
  try {
    globalThis.window={localStorage:memory()};
    globalThis.document={querySelector:key=>fields.get(key)||null,querySelectorAll:()=>[]};
    globalThis.fetch=async(url,options)=>{
      calls.push({url,method:options.method});
      // Stop immediately at the first read. No network or repository write is permitted.
      throw Error('fixture stopped after initial read');
    };
    receiptModule.setSourceReceiptAccount(null);
    await writerModule.ccgUpdateExistingGame(previous);
    assert.match(validation.innerHTML,/Cannot identify the account/);
    assert.equal(calls.length,0);
    receiptModule.setSourceReceiptAccount('fixture-user');
    await writerModule.ccgUpdateExistingGame(previous);
    assert.deepEqual(calls,[{url:'https://api.github.com/repos/joepentony-dot/ccgamer_website_new/git/ref/heads/main',method:'GET'}]);
    assert.match(validation.innerHTML,/fixture stopped after initial read/);
    const accountReceipt=receiptModule.sourceReceipts(config).prepare(rev());
    assert.equal(accountReceipt.status,'prepared');
    await writerModule.ccgUpdateExistingGame(previous);
    assert.equal(calls.length,1,'unresolved receipt must stop before another read');
    assert.match(validation.innerHTML,/earlier publication is unresolved/);
  } finally {
    receiptModule.setSourceReceiptAccount(null);
    for (const [key,value] of Object.entries(saved)) {
      if(value===undefined) delete globalThis[key]; else globalThis[key]=value;
    }
  }
});
