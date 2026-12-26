import {probeVisual} from '../media-production/probe-visual.mjs';
import {withStagedMatch} from './staged-match.mjs';
// No actual renderer yet. Trusted caller receives format-qualified, scoped staged paths.
export async function withVisualInputs(options){
 const {consume,...rest}=options;
 if(typeof consume!=='function')throw new Error('Trusted visual consumer required');
 return withStagedMatch({...rest,consume:async pack=>{
  const qualified=[];
  for(const player of pack.plan.players)for(const kind of ['artwork','footage']){
   const asset=player[kind],input=pack.inputs.find(x=>x.grantId===asset.grantId);
   if(!input||input.sha256!==asset.sha256)throw new Error('Staged asset identity mismatch');
   const media=await probeVisual({path:input.path,kind,startMs:asset.startMs,durationMs:asset.durationMs});
   qualified.push({choice:player.choice,grantId:asset.grantId,...media});
  }
  return consume({...pack,qualified,publishEnabled:false});
 }});
}
