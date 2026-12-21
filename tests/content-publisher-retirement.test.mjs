import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {RETIREMENT_SOURCES,planContentRetirement} from '../admin/js/content-publisher-retirement.mjs';
import {auditRetirement,prepareRetirement,validateRetirementReview} from '../scripts/plan-content-retirement.mjs';
const game={slug:'fixture-retire-alpha',id:'fixture_retire_alpha',videoid:'abcdefghijkl'.slice(0,11),title:'Fixture Retirement Alpha',description:'Curated copy',thumbnail:'resources/images/thumbnails/all/fixture.webp'};
const feature={type:'retro-specials',slug:'fixture-retire-video',id:'fixture-retire-video',youtubeId:'12345678901',title:'Fixture Retirement Video'};
const other={slug:'other-record',id:'other_record',title:'Other record'};
const datasets={game:[game,other],'retro-specials':[feature],'retro-events':[],'amiga-demo-music':[]};
const head='a'.repeat(40);
test('retirement plan is exact, nonmutating, preserves assets and sibling records',()=>{
  const p=planContentRetirement({type:'game',slug:game.slug,head,datasets});
  assert.deepEqual(p.remainingRecords,[other]);assert.equal(datasets.game.length,2);assert.equal(p.preserveArtwork,true);
  assert.deepEqual(p.routeFiles,['games/'+game.slug+'/index.html','games/'+game.slug+'.html']);
  const video=planContentRetirement({type:feature.type,slug:feature.slug,head,datasets});
  assert.deepEqual(video.remainingRecords,[]);assert.equal(video.sourcePath,'data/retro-specials.json');
});
test('retirement rejects missing, duplicate, traversal and unpinned source and detects dependencies',()=>{
  for(const [type,slug,sha,data] of [['game','../bad',head,datasets],['game','missing',head,datasets],['game',game.slug,'main',datasets],['game',game.slug,head,{...datasets,game:[game,game]}],['game',game.slug,head,{game:[game]}]])assert.throws(()=>planContentRetirement({type,slug,head:sha,datasets:data}));
  const p=planContentRetirement({type:'game',slug:game.slug,head,datasets:{...datasets,'retro-specials':[{...feature,relatedGameSlugs:[game.slug]}]}});
  assert.deepEqual(p.dependencies,[{type:'retro-specials',slug:feature.slug,row:1}]);
});
function fixture(t,type='game',record=game) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-retirement-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const g=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  const write=(file,content)=>{const dest=path.join(root,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,content)};
  g('init','-q','-b','main');g('config','user.email','fixture@example.invalid');g('config','user.name','Fixture');
  for(const [name,file] of Object.entries(RETIREMENT_SOURCES))write(file,JSON.stringify(datasets[name]));
  const route=(type==='game'?'games':type)+'/'+record.slug,canonical='https://www.cheekycommodoregamer.co.uk/'+route+'/';
  write(route+'/index.html','<html data-ccg-page="'+(type==='game'?'single-game':'retro-video')+'"><link rel="canonical" href="'+canonical+'"></html>');
  write(route+'.html','<html><meta http-equiv="refresh" content="0; url=/'+route+'/"><link rel="canonical" href="'+canonical+'"></html>');
  write('resources/images/thumbnails/all/fixture.webp','shared asset');
  g('add','.');g('commit','-qm','synthetic catalogue');return {root,g,write,route};
}
for(const [type,record] of [['game',game],[feature.type,feature]])test('offline review preparation removes only owned '+type+' source and route pair on the exact dedicated branch',t=>{
  const {root,g,route}=fixture(t,type,record);const plan=auditRetirement(root,type,record.slug);
  assert.equal(plan.ready,true);assert.equal(g('status','--porcelain'),'');
  assert.throws(()=>prepareRetirement(root,plan,plan.proof),/dedicated/);
  g('switch','-qc','admin/publisher-retirement/'+type+'/'+record.slug);
  assert.throws(()=>prepareRetirement(root,plan,'wrong'),/confirmation/);
  assert.equal(g('status','--porcelain'),'');
  prepareRetirement(root,plan,plan.proof);
  assert.equal(fs.existsSync(path.join(root,route+'/index.html')),false);assert.equal(fs.existsSync(path.join(root,route+'.html')),false);
  assert.equal(fs.existsSync(path.join(root,'resources/images/thumbnails/all/fixture.webp')),true);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,RETIREMENT_SOURCES[type]),'utf8')),plan.remainingRecords);
  assert.equal(g('rev-parse','HEAD'),plan.head);assert.equal(g('diff','--name-only').split('\n').length,3);
});
test('repository audit blocks dependent Arena/other workstream files and unexpected route files; no mutation',t=>{
  const {root,g,write,route}=fixture(t);write('arena/private-mapping.json',JSON.stringify({entry:game.slug}));write(route+'/manual.txt','retained');
  g('add','.');g('commit','-qm','dependent source');const plan=auditRetirement(root,'game',game.slug);
  assert.equal(plan.ready,false);assert.ok(plan.references.includes('arena/private-mapping.json'));assert.ok(plan.extraRouteFiles.includes(route+'/manual.txt'));
  g('switch','-qc','admin/publisher-retirement/game/'+game.slug);
  assert.throws(()=>prepareRetirement(root,plan,plan.proof),/Unresolved/);assert.equal(g('status','--porcelain'),'');
});
test('retirement refuses dirty tree, stale revision and unowned route',t=>{
  const {root,g,write,route}=fixture(t);g('switch','-qc','admin/publisher-retirement/game/'+game.slug);const plan=auditRetirement(root,'game',game.slug);
  write('README.md','new work');assert.throws(()=>prepareRetirement(root,plan,plan.proof),/not clean/);
  g('add','.');g('commit','-qm','new head');assert.throws(()=>prepareRetirement(root,plan,plan.proof),/changed/);
  write(route+'/index.html','unrelated');g('add','.');g('commit','-qm','wrong route');assert.throws(()=>auditRetirement(root,'game',game.slug),/ownership/);
});

test('deployed retirement requires exact source, both 404/410 routes and all enumerated sitemaps',async()=>{
  const {verifyRetirementDeployment}=await import('../admin/js/content-publisher-retirement.mjs');
  const origin='https://www.cheekycommodoregamer.co.uk',route='/games/'+game.slug+'/';
  const sitemap='<sitemapindex><sitemap><loc>'+origin+'/sitemap-games.xml</loc></sitemap><sitemap><loc>'+origin+'/sitemap-retro-videos.xml</loc></sitemap></sitemapindex>';
  const records={
    '/games/games.json':{status:200,json:async()=>[other]},
    [route]:{status:404},[route.slice(0,-1)+'.html']:{status:410},
    '/sitemap.xml':{status:200,text:async()=>sitemap},
    '/sitemap-games.xml':{status:200,text:async()=>'<urlset></urlset>'},
    '/sitemap-retro-videos.xml':{status:200,text:async()=>'<urlset></urlset>'}
  };
  const options={type:'game',slug:game.slug,expectedRecords:[other],fetcher:async(url,opts)=>{
    assert.equal(opts.redirect,'error');const parsed=new URL(url);assert.equal(parsed.origin,origin);const row=records[parsed.pathname];assert.ok(row,parsed.pathname);return {...row,ok:row.status===200,redirected:false};
  }};
  assert.equal(await verifyRetirementDeployment(options),true);
  for(const [key,wrong] of [[route,{status:200}],[route.slice(0,-1)+'.html',{status:302}],['/games/games.json',{status:200,json:async()=>[game,other]}],['/sitemap-games.xml',{status:200,text:async()=>'<urlset><url><loc>'+origin+route+'</loc></url></urlset>'}],['/sitemap.xml',{status:200,text:async()=>sitemap.replace('sitemap-games.xml','missing.xml')}]]) {
    const saved=records[key];records[key]=wrong;assert.equal(await verifyRetirementDeployment(options),false);records[key]=saved;
  }
});

test('review gate accepts only exact single-record retirement diff, refuses unrelated mutations',t=>{
  const {root,g,write}=fixture(t),branch='admin/publisher-retirement/game/'+game.slug;
  const plan=auditRetirement(root,'game',game.slug);g('switch','-qc',branch);prepareRetirement(root,plan,plan.proof);
  g('add','-A');g('commit','-qm','retirement');const approved=g('rev-parse','HEAD');
  assert.equal(validateRetirementReview(root,plan.head,approved,branch),true);
  write('games/games.json',JSON.stringify([{...other,title:'unrelated change'}]));g('add','-A');g('commit','-qm','unrelated editorial overwrite');
  assert.throws(()=>validateRetirementReview(root,plan.head,g('rev-parse','HEAD'),branch),/unrelated catalogue/);
  write('unrelated.txt','new');g('add','-A');g('commit','-qm','unrelated file');
  assert.throws(()=>validateRetirementReview(root,plan.head,g('rev-parse','HEAD'),branch),/only the selected/);
});
