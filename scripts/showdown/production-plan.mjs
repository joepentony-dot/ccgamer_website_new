// Renderer-neutral private production manifest. No file reads, media acquisition,
// video render, upload, metadata write or schedule. Reuse shared production owner later.
const fail=message=>{throw new Error(message);};
const time=x=>Number.isSafeInteger(x)&&x>=0;
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&!/[\u0000-\u001f\u007f]/.test(x);
const key=x=>text(x)&&/^[A-Za-z0-9:_-]{1,200}$/.test(x);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const safePath=x=>typeof x==='string'&&/^(?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_.-]+$/.test(x)&&!x.split('/').some(p=>p==='..'||p==='.');
const scopes=['shorts','landscape','thumbnail'];
function approvedAsset(grants,entrant,kind,at,through){
  const candidates=grants.filter(g=>g?.entrantKey===entrant&&g.kind===kind&&g.status==='approved'&&g.revoked!==true);
  if(candidates.length!==1)fail('Missing or ambiguous approved '+kind+' for '+entrant);
  const g=candidates[0];
  const required=kind==='artwork'?scopes:['shorts','landscape'];
  if(!key(g.id)||!safePath(g.path)||!digest(g.sha256)||!text(g.evidenceRef)||!time(g.reviewedAt)||g.reviewedAt>at||
     !time(g.validFrom)||g.validFrom>at||!(g.expiresAt===null||(time(g.expiresAt)&&g.expiresAt>through))||
     !Array.isArray(g.scopes)||!required.every(scope=>g.scopes.includes(scope)))fail('Rights scope, evidence or validity inadequate');
  // Footage audio is never approved implicitly. Render must discard source audio.
  if(kind==='footage'&&(!Number.isSafeInteger(g.startMs)||g.startMs<0||!Number.isSafeInteger(g.durationMs)||g.durationMs<16000))fail('Insufficient approved footage');
  return {grantId:g.id,path:g.path,sha256:g.sha256,...(kind==='footage'?{startMs:g.startMs,durationMs:g.durationMs,mute:true}:{})};
}
export const draftVotingModes=Object.freeze(['youtube-comments','website-member']);
export const draftVotingInstruction=mode=>{
  if(mode==='youtube-comments')return 'One valid A or B comment per YouTube channel across both videos.';
  if(mode==='website-member')return 'One valid A or B vote per signed-in CCG member on the CCG website. YouTube comments are discussion only and do not count. Verified match link required before publication.';
  fail('Unknown draft voting source');
};
export function validDraftVotingMetadata(mode,metadata){
  if(!draftVotingModes.includes(mode)||metadata?.votingSource!==mode||metadata.deadline!==null)return false;
  const alternative=draftVotingModes.find(x=>x!==mode);
  return ['description','pinnedComment'].every(k=>typeof metadata[k]==='string'&&
    metadata[k].includes(draftVotingInstruction(mode))&&!metadata[k].includes(draftVotingInstruction(alternative)));
}
function resolveDraftSource(state,requested){
  if(state.voteSource!==undefined&&state.voteSource!=='website-fixture')fail('Unknown tournament voting source');
  if(state.voteSource==='website-fixture'&&(!/^fixture-[a-z0-9-]{1,80}$/.test(state.id)||!state.entrants.every(k=>/^demo:[0-9]+$/.test(k))))fail('Synthetic website tournament required');
  const source=requested??(state.voteSource==='website-fixture'?'website-member':'youtube-comments');
  if(!draftVotingModes.includes(source)||(state.voteSource==='website-fixture'&&source!=='website-member'))fail('Draft voting source mismatch');
  return source;
}
export function planMatch({state,matchId,catalogue,grants,reviewAt,plannedThrough,draftVotingSource}){
  if(!key(state?.id)||!key(matchId)||!Array.isArray(catalogue)||!Array.isArray(grants)||!time(reviewAt)||!time(plannedThrough)||plannedThrough<=reviewAt)fail('Invalid plan input');
  const source=resolveDraftSource(state,draftVotingSource);
  const m=state.matches.find(x=>x.id===matchId);
  if(!m||m.result||m.slots.some(x=>!key(x))||(m.attempts.length&&m.attempts.at(-1).status!=='tie'))fail('Match not ready to plan');
  const players=m.slots.map((k,i)=>{
    const rows=catalogue.filter(x=>x.key===k);
    if(rows.length!==1||!text(rows[0].title)||rows[0].title.length>150||!text(rows[0].system))fail('Missing or ambiguous catalogue identity');
    return {choice:i?'B':'A',key:k,title:rows[0].title,system:rows[0].system,
      artwork:approvedAsset(grants,k,'artwork',reviewAt,plannedThrough),footage:approvedAsset(grants,k,'footage',reviewAt,plannedThrough)};
  });
  if(new Set(players.flatMap(p=>[p.artwork.grantId,p.footage.grantId])).size!==4)fail('Grant ID reused');
  const attempt=m.attempts.length+1,hours=attempt===1?state.hours:24;
  const title=players.map(p=>p.title).join(' vs ');
  const heading='CCG Retro Gaming Showdown: '+title+(attempt>1?' (Rematch)':'');
  // YouTube title max 100 characters; shorten by Unicode code points without dropping A/B metadata.
  const shortTitle=Array.from(heading).length<=100?heading:Array.from(heading).slice(0,99).join('')+'…';
  const instructions='A: '+players[0].title+' ('+players[0].system+')\nB: '+players[1].title+' ('+players[1].system+')\n'+draftVotingInstruction(source)+' Voting lasts '+hours+' hours from confirmed opening. Exact opening and deadline must be supplied by the publication owner.';
  return {version:1,mode:'private-draft',publishEnabled:false,identity:[state.id,matchId,attempt],reviewAt,plannedThrough,
    players,hours,draftVotingSource:source,metadata:{votingSource:source,title:shortTitle,description:instructions,pinnedComment:instructions,deadline:null},
    // Same player labels, independent layouts and silent placeholder music bed.
    variants:[{format:'shorts',width:1080,height:1920,durationMs:30000,segments:[['intro',0,2000],['A',2000,14000],['B',14000,26000],['vote',26000,30000]]},
      {format:'landscape',width:1920,height:1080,durationMs:42000,segments:[['intro',0,4000],['A',4000,20000],['B',20000,36000],['vote',36000,42000]]}],
    thumbnail:{width:1280,height:720,labels:['A','B'],artworkGrantIds:players.map(p=>p.artwork.grantId)},
    audio:{source:'none',stripFootageAudio:true},requires:['asset-byte-digest-verification','rights-and-policy-recheck','shared-render-owner','explicit-publication-approval','verified-publication-receipt']};
}
