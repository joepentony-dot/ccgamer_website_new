import {validDraftVotingMetadata} from './production-plan.mjs';
import {withVisualInputs} from './visual-inputs.mjs';
import {renderFixturePack} from '../media-production/fixture-renderer.mjs';
import {rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const fail=m=>{throw new Error(m);};
const key=x=>typeof x==='string'&&/^[A-Za-z0-9:_-]{1,200}$/.test(x);
const safeLabel=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9 .!?-]{0,31}$/.test(x);
// Private fixture only. Require the trusted staged-match path and derive A/B
// names, scene timings and digest-bound inputs directly from the checked plan.
export function buildStagedFixture(pack){
 if(pack?.publishEnabled!==false||!Array.isArray(pack.inputs)||pack.inputs.length!==4||
    !Array.isArray(pack.qualified)||pack.qualified.length!==4||!Array.isArray(pack.plan?.players)||pack.plan.players.length!==2||
    !Array.isArray(pack.plan.identity)||pack.plan.identity.length!==3||!key(pack.plan.identity[0])||!key(pack.plan.identity[1])||
    !Number.isSafeInteger(pack.plan.identity[2]))fail('Expected trusted visual fixture input');
 const mode=pack.plan.draftVotingSource;
 if(!validDraftVotingMetadata(mode,pack.plan.metadata))fail('Draft voting metadata mismatch');
 const [a,b]=pack.plan.players;
 if(a.choice!=='A'||b.choice!=='B'||![a.title,b.title].every(safeLabel)||a.title.length>26||b.title.length>26)fail('Unsupported fixture labels');
 const visuals=[];
 for(const p of [a,b])for(const kind of ['artwork','footage']){
  const asset=p[kind],input=pack.inputs.find(x=>x.grantId===asset.grantId),media=pack.qualified.find(x=>x.grantId===asset.grantId);
  if(!input||!media||media.choice!==p.choice||media.kind!==kind||input.sha256!==asset.sha256)fail('Staged asset identity mismatch');
  visuals.push({choice:p.choice,kind,path:input.path,sha256:input.sha256,...(kind==='footage'?{startMs:asset.startMs,durationMs:asset.durationMs}:{})});
 }
 return {visuals,fixture:{fixture:true,publishEnabled:false,brand:'CCG RETRO GAMING SHOWDOWN',audio:'none',
  scenes:[{id:'intro',heading:'RETRO GAMING SHOWDOWN',line1:'A - '+a.title,line2:'B - '+b.title,accent:'cyan'},
   {id:'A',heading:'A - '+a.title,line1:'Synthetic motion footage',line2:'Option A',accent:'cyan'},
   {id:'B',heading:'B - '+b.title,line1:'Synthetic motion footage',line2:'Option B',accent:'amber'},
   {id:'vote',heading:mode==='website-member'?'VOTE ON THE CCG WEBSITE':'VOTE A OR B IN COMMENTS',line1:mode==='website-member'?'Signed-in CCG members only':'One vote per YouTube channel',line2:mode==='website-member'?'Comments do not count':'A or B across both videos',accent:'cyan'}],
  variants:structuredClone(pack.plan.variants),thumbnail:{heading:'WHICH GAME WINS?',line1:'A - '+a.title,line2:'B - '+b.title,accent:'amber'}}};
}
export async function renderStagedRehearsal(options){
 let output;
 try{
  const result=await withVisualInputs({...options,consume:async pack=>{
   const {visuals,fixture}=buildStagedFixture(pack);
   output=await renderFixturePack(fixture,{stagedVisuals:visuals});
   return {...output,identity:pack.plan.identity,draftVotingSource:pack.plan.draftVotingSource,deliveryMetadata:structuredClone(pack.plan.metadata),sourceDigests:visuals.map(v=>({choice:v.choice,kind:v.kind,sha256:v.sha256}))};
  }});
  // Return success only after scope cleanup, revision check and staged-byte recheck.
  // Also re-read the produced file bytes before handing the private result to the caller.
  for(const f of result.files){
   const content=await readFile(join(result.directory,f.filename));
   if(content.length!==f.bytes||createHash('sha256').update(content).digest('hex')!==f.sha256)fail('Rendered output changed after qualification');
  }
  return result;
 }catch(error){if(output)await rm(output.directory,{recursive:true,force:true});throw error;}
}
