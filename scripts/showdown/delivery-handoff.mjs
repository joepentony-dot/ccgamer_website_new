import {validDraftVotingMetadata} from './production-plan.mjs';
import {stageFixtureDelivery} from '../media-production/fixture-delivery.mjs';
// Only accepts the staged synthetic renderer result; shared handoff never
// performs provider actions or authorises real metadata publication.
export function prepareShowdownDelivery(root,render){
 if(render?.fixture!==true||render.publishEnabled!==false||render.stagedVisuals!==true||
    !Array.isArray(render.identity)||!Array.isArray(render.sourceDigests)||render.sourceDigests.length!==4||
    !validDraftVotingMetadata(render.draftVotingSource,render.deliveryMetadata))throw new Error('Qualified staged fixture receipt required');
 const roles=render.sourceDigests.map(s=>s.choice+':'+s.kind);
 if(!['A:artwork','A:footage','B:artwork','B:footage'].every(r=>roles.includes(r)))throw new Error('Incomplete staged source identity');
 const files=[...render.files].sort((a,b)=>a.filename.localeCompare(b.filename,'en'));
 const expected=[['landscape.mp4',1920,1080,42000],['shorts.mp4',1080,1920,30000],['thumbnail.png',1280,720,undefined]];
 if(files.length!==3||files.some((f,i)=>f.filename!==expected[i][0]||f.width!==expected[i][1]||f.height!==expected[i][2]||f.durationMs!==expected[i][3]))throw new Error('Showdown output contract mismatch');
 return stageFixtureDelivery({root,project:'showdown',identity:render.identity,render,metadata:render.deliveryMetadata,
    sourceDigests:render.sourceDigests.map(s=>({role:s.choice+':'+s.kind,sha256:s.sha256}))});
}
