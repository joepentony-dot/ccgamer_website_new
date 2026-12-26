// Private read-only pilot readiness. No publication/scheduling, permissions,
// credential lookup or asset acquisition. The report is never a release receipt.
import {auditMediaRights} from './media-rights.mjs';
import {createTournament} from './engine.mjs';
import {planMatch,draftVotingModes} from './production-plan.mjs';
import {votingSourceReadiness} from './voting-source-readiness.mjs';
const H=3600000,DAY=24*H;
const fail=message=>{throw new Error(message);};
const unique=a=>new Set(a).size===a.length;
export function pilotWorkload(rematchAllowance=4){
  if(!Number.isSafeInteger(rematchAllowance)||rematchAllowance<0||rematchAllowance>64)fail('Invalid planning allowance');
  // Four dependency waves, one opening per day, wait 48h after each wave's
  // final opening. Final and third-place playoff share the last wave.
  const waves=[8,4,2,2],baseMatches=waves.reduce((a,b)=>a+b,0);
  const baseDays=waves.reduce((a,b)=>a+b+1,0),attempts=baseMatches+rematchAllowance;
  // Two videos per attempt; 1 publication check + 2 settlement video checks
  // + two scans of two videos. Each scan needs at least one page per video.
  // This is a call count based on the current reader, NOT an API quota allocation.
  return {waves,baseMatches,baseDays,rematchAllowance,planningDays:baseDays+rematchAllowance,
    baseVideos:baseMatches*2,scenarioVideos:attempts*2,baseThumbnailDesigns:baseMatches,
    minimumReadCallsPerAttempt:7,baseMinimumReadCalls:baseMatches*7,scenarioMinimumReadCalls:attempts*7,
    proposedReadBudgetPerAttempt:40,scenarioReadBudget:attempts*40,uploadQuotaVerified:false,
    noSchedule:true,rematchesUnbounded:true};
}
export function inspectPilot({catalogue,ledger,proposal,at,through}){
  if(proposal?.schemaVersion!==1||typeof proposal.id!=='string'||!/^[a-z0-9-]{1,100}$/.test(proposal.id)||
     !['C64','AMIGA'].includes(proposal.system)||typeof proposal.genre!=='string'||!proposal.genre||
     !Array.isArray(proposal.candidateKeys)||proposal.candidateKeys.length!==16||!unique(proposal.candidateKeys)||
     !proposal.candidateKeys.every(k=>typeof k==='string'))fail('Invalid sixteen-game proposal');
  const workload=pilotWorkload(proposal.rematchAllowance),audit=auditMediaRights(catalogue,ledger,{at,through});
  const relevant=audit.catalogue.filter(e=>e.system===proposal.system&&e.genres.includes(proposal.genre)),inScope=new Map(relevant.map(e=>[e.key,e]));
  const eligible=new Set(audit.eligible.map(e=>e.key));
  const candidates=proposal.candidateKeys.map(key=>{
    const e=inScope.get(key);if(!e)fail('Candidate outside canonical pilot genre/system');
    return {key,title:e.title,system:e.system,slug:e.slug,mediaMetadataEligible:eligible.has(key)};
  }).sort((a,b)=>a.title.localeCompare(b.title,'en')||a.key.localeCompare(b.key,'en'));
  const seeds=proposal.seedOrder;
  if(seeds!==null&&(!Array.isArray(seeds)||seeds.length!==16||!unique(seeds)||seeds.some(k=>!proposal.candidateKeys.includes(k))))fail('Invalid explicit seed list');
  const qualified=candidates.every(e=>e.mediaMetadataEligible);
  const horizonAdequate=Number.isSafeInteger(at+workload.planningDays*DAY)&&through>=at+workload.planningDays*DAY;
  const firstRound=[];
  if(qualified&&horizonAdequate&&seeds){
    const state=createTournament({id:proposal.id,genre:proposal.genre,entrants:seeds,hours:48});
    for(const m of state.matches.filter(m=>m.round===1)){
      const p=planMatch({state,matchId:m.id,catalogue:audit.eligible,grants:audit.grants,reviewAt:at,plannedThrough:through});
      const votingDrafts=draftVotingModes.map(draftVotingSource=>{
        const draft=planMatch({state,matchId:m.id,catalogue:audit.eligible,grants:audit.grants,reviewAt:at,plannedThrough:through,draftVotingSource});
        return {source:draftVotingSource,description:draft.metadata.description,pinnedComment:draft.metadata.pinnedComment,deadline:null,publishEnabled:false};
      });
      firstRound.push({votingDrafts,matchId:m.id,players:p.players.map(({choice,key,title})=>({choice,key,title})),hours:p.hours,
        variants:p.variants.map(({format,width,height,durationMs})=>({format,width,height,durationMs})),thumbnail:{width:p.thumbnail.width,height:p.thumbnail.height}});
    }
  }
  // No caller-provided boolean or reference is accepted as a release gate.
  const gates=[
    {id:'candidate-catalogue',status:'checked',detail:'16 distinct canonical entries in same system/genre'},
    {id:'media-metadata',status:qualified?'checked':'blocked',detail:candidates.filter(e=>e.mediaMetadataEligible).length+'/16 metadata-eligible'},
    {id:'requested-horizon-length',status:horizonAdequate?'checked':'blocked',detail:'Provisional '+workload.planningDays+'-day requested interval; not proof of permission'},
    {id:'seed-order',status:seeds?'draft-only':'blocked',detail:'Explicit owner-approved ordering required'},
    ...['actual-byte-and-format-qualification','real-media-review','youtube-contest-use-and-retention-permission','youtube-api-scopes-and-shared-quota','trusted-storage-and-account-security','shared-publishing-owner','native-browser-and-obs-streamerbot','fresh-main-ci-independent-review-master-control','production-verification'].map(id=>({id,status:'unverified'}))
  ];
  return {mode:'private-readiness-only',publishEnabled:false,scheduleEnabled:false,releaseQualified:false,id:proposal.id,
    genre:proposal.genre,system:proposal.system,catalogueCount:audit.catalogue.length,genreSystemCount:relevant.length,
    eligibleInGenreSystem:relevant.filter(e=>eligible.has(e.key)).length,selectedEligible:candidates.filter(e=>e.mediaMetadataEligible).length,
    rightsFrom:new Date(at).toISOString(),rightsThrough:new Date(through).toISOString(),workload,candidates,firstRound,gates,voting:votingSourceReadiness()};
}
