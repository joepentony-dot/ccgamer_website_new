'use strict';
// DETACHED PROTOTYPE — not integrated in production. Uses the unchanged V3 owner.
// Initial installation requires an empty namespace. Subsequent publishing requires
// a reviewed, committed HEAD containing the exact previous generated namespace.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const v3 = require('./build-play-links.cjs');
const git = (root, args) => execFileSync('git', ['-C',root,...args], {encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:16*1024*1024});
const exists = p => {try{fs.lstatSync(p);return true}catch(e){if(e.code==='ENOENT')return false;throw e}};
const manifestText = x => JSON.stringify(x,null,2)+'\n';
const output = x => new Map([['play-links.json',manifestText(x)],...x.routes.map(r=>[`play/${r.slug}/index.html`,v3.html(r.target,r.fallback)])]);
function committedPrior(root){
  if(fs.realpathSync(root)!==root || path.resolve(git(root,['rev-parse','--show-toplevel']).trim())!==root) throw Error('Use a real isolated Git checkout root');
  const head=git(root,['rev-parse','HEAD']).trim();
  const entries=git(root,['ls-tree','-r','-z','HEAD','--','play','play-links.json']).split('\0').filter(Boolean);
  if(!entries.length)return {head,prior:null};
  const paths=new Map(entries.map(s=>{const [meta,name]=s.split('\t');return [name,meta.split(' ')]}));
  if(!paths.has('play-links.json'))throw Error('Unowned committed namespace');
  const prior=v3.validatePrior(JSON.parse(git(root,['show','HEAD:play-links.json'])));
  const expected=output(prior);
  if(paths.size!==expected.size)throw Error('Committed namespace scope mismatch');
  for(const [name,value] of expected){
    const meta=paths.get(name);
    if(!meta||meta[0]!=='100644'||meta[1]!=='blob'||git(root,['show',`HEAD:${name}`])!==value)throw Error('Committed namespace ownership mismatch: '+name);
  }
  return {head,prior};
}
function assertSingleLinkFiles(root, result){
  // Run only AFTER V3 checks have proven directory/file ownership and no symlinks.
  // A regular file may still be a hard link to an unrelated protected file.
  for(const [name] of output(result)){
    const st=fs.lstatSync(path.join(root,name));
    if(!st.isFile()||st.nlink!==1)throw Error('Unsafe generated file link count: '+name);
  }
}
function sameNamespace(root, result){
  try{v3.checkCollisions(root,result,result);assertSingleLinkFiles(root,result);return true}catch{return false}
}
function publish(root,{check=false}={}){
  root=path.resolve(root);
  const {head,prior}=committedPrior(root);
  const result=v3.build(root,prior?.routes??[]);
  if(check){if(!sameNamespace(root,result))throw Error('Generated namespace does not match current inputs');return result;}
  // An already-produced, exact current result is a no-op only after an owned
  // namespace exists in reviewed Git history. No first-install adoption.
  if(prior&&sameNamespace(root,result))return result;
  if(!prior&&(exists(path.join(root,'play'))||exists(path.join(root,'play-links.json'))))throw Error('Initial install requires absent namespace');
  v3.checkCollisions(root,result,prior);
  if(prior)assertSingleLinkFiles(root,prior);
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-publish-stage-'));
  const stage=path.join(temp,'output');
  try{
    v3.write(root,stage,prior?.routes??[]);
    v3.check(root,stage,prior?.routes??[]);
    if(git(root,['rev-parse','HEAD']).trim()!==head)throw Error('Git HEAD changed during staging');
    v3.checkCollisions(root,result,prior);
    if(prior)assertSingleLinkFiles(root,prior);
    const files=output(result);
    // Never delete. Stage first; replace only files proven to be owned, or add
    // absent files. In case of I/O failure, fail the CI run; discard checkout.
    for(const [name] of files){
      if(name==='play-links.json')continue;
      const dst=path.join(root,name);fs.mkdirSync(path.dirname(dst),{recursive:true});
      fs.copyFileSync(path.join(stage,name),dst);
    }
    fs.copyFileSync(path.join(stage,'play-links.json'),path.join(root,'play-links.json'));
    if(!sameNamespace(root,result))throw Error('Installed namespace verification failed');
    return result;
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
module.exports={publish,committedPrior};
if(require.main===module){
  const args=process.argv.slice(2),check=args[0]==='--check';
  if(check)args.shift();
  const configured=process.env.CCG_REPO_ROOT;
  if(args.length>1 || (args.length===1 && args[0].startsWith('-')) || (!args.length&&!configured))throw Error('Usage: node publish-adapter.cjs [--check] [CHECKOUT]; set CCG_REPO_ROOT when no checkout argument is supplied');
  if(configured&&args.length&&path.resolve(configured)!==path.resolve(args[0]))throw Error('Checkout argument conflicts with CCG_REPO_ROOT');
  const result=publish(configured||args[0],{check});
  console.log(JSON.stringify({routes:result.routes.length,exceptions:result.exceptions.length,check}));
}
