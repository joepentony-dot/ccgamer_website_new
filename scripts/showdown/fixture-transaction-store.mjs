// Disposable SQLite contract rehearsal, NOT a proposed production database.
// Mirrors CAS, globally unique video claims and atomic receipt/state requirements
// for CCG's existing PHP/PDO backend owner. No network, auth, API or migration.
import {DatabaseSync} from 'node:sqlite';
import {lstatSync,openSync,closeSync} from 'node:fs';
import {isAbsolute,dirname} from 'node:path';
import {createTournament,openWebsiteFixtureMatch,expectedPreparedSettlement} from './engine.mjs';
import {isDeepStrictEqual} from 'node:util';
import {checkCommitContract} from './transaction-contract.mjs';
import {replayReleaseEvents,projectFixture} from './presentation.mjs';
const fail=m=>{throw new Error(m);};
const fixtureId=x=>typeof x==='string'&&/^fixture-[a-z0-9-]{1,80}$/.test(x);
const fixtureVideo=x=>typeof x==='string'&&/^V[0-9]{10}$/.test(x);
export function openFixtureStore(path,{faultAfterClaims=false,faultAfterBallotDeletion=false,clock,resolveMember}={}){
 if(!isAbsolute(path)||!path.endsWith('.fixture.sqlite'))fail('Private fixture database path required');
 const parent=lstatSync(dirname(path));
 if(!parent.isDirectory()||parent.isSymbolicLink()||(parent.mode&0o077)!==0||(process.getuid&&parent.uid!==process.getuid()))fail('Owner-only fixture directory required');
 try{const st=lstatSync(path);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))fail('Invalid fixture database');}
 catch(e){if(e.code!=='ENOENT')throw e;try{closeSync(openSync(path,'wx',0o600));}catch(err){if(err.code!=='EEXIST')throw err;const st=lstatSync(path);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))fail('Invalid fixture database');}}
 const db=new DatabaseSync(path);
 try{
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=1000;');
  db.exec(`CREATE TABLE IF NOT EXISTS fixture_tournaments(id TEXT PRIMARY KEY, revision INTEGER NOT NULL CHECK(revision>=0), state TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS fixture_receipts(op_key TEXT PRIMARY KEY, tournament_id TEXT NOT NULL REFERENCES fixture_tournaments(id), receipt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS fixture_video_claims(video_id TEXT PRIMARY KEY, tournament_id TEXT NOT NULL REFERENCES fixture_tournaments(id), op_key TEXT NOT NULL REFERENCES fixture_receipts(op_key) DEFERRABLE INITIALLY DEFERRED);
  CREATE TABLE IF NOT EXISTS fixture_website_ballots(tournament_id TEXT NOT NULL REFERENCES fixture_tournaments(id),match_id TEXT NOT NULL,attempt INTEGER NOT NULL CHECK(attempt>0),member_id TEXT NOT NULL,choice TEXT NOT NULL CHECK(choice IN ('A','B')),PRIMARY KEY(tournament_id,match_id,attempt,member_id));
  CREATE TABLE IF NOT EXISTS fixture_hub_releases(tournament_id TEXT NOT NULL REFERENCES fixture_tournaments(id), sequence INTEGER NOT NULL CHECK(sequence>0), match_id TEXT NOT NULL, attempt INTEGER NOT NULL CHECK(attempt>0), action TEXT NOT NULL CHECK(action IN ('open','reveal')), released_at INTEGER NOT NULL, PRIMARY KEY(tournament_id,sequence), UNIQUE(tournament_id,match_id,attempt,action));`);
 }catch(e){db.close();throw e;}
 function transaction(fn){
  db.exec('BEGIN IMMEDIATE');
  try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}
 }
 function load(id){const row=db.prepare('SELECT revision,state FROM fixture_tournaments WHERE id=?').get(id);return row?{revision:Number(row.revision),state:JSON.parse(row.state)}:null;}
 function receiptFor(id,key){const row=db.prepare('SELECT receipt FROM fixture_receipts WHERE op_key=? AND tournament_id=?').get(key,id);return row?JSON.parse(row.receipt):undefined;}
 function seed(state){
  if(!fixtureId(state?.id)||state.entrants?.some(x=>!/^demo:[0-9]+$/.test(x)))fail('Synthetic tournament only');
  if(!isDeepStrictEqual(state,createTournament({id:state.id,genre:state.genre,entrants:state.entrants,hours:state.hours})))fail('Initial fixture state only');
  transaction(()=>{db.prepare('INSERT INTO fixture_tournaments VALUES(?,0,?)').run(state.id,JSON.stringify(state));});
 }
 // One disposable database, one immutable voting source for each tournament.
 function seedWebsite(state){
  const {voteSource,...initial}=state??{};
  if(voteSource!=='website-fixture'||!fixtureId(initial.id)||!Array.isArray(initial.entrants)||initial.entrants.some(x=>!/^demo:[0-9]+$/.test(x))||
     !isDeepStrictEqual(initial,createTournament({id:initial.id,genre:initial.genre,entrants:initial.entrants,hours:initial.hours})))fail('Initial website fixture state only');
  transaction(()=>db.prepare('INSERT INTO fixture_tournaments VALUES(?,0,?)').run(state.id,JSON.stringify(state)));
 }
 function websiteCurrent(id,matchId,attempt){
  if(!fixtureId(id)||typeof matchId!=='string'||!Number.isSafeInteger(attempt)||attempt<1)fail('Invalid website fixture identity');
  const current=load(id);
  if(current?.state.voteSource!=='website-fixture')fail('Website fixture source only');
  const m=current.state.matches.find(x=>x.id===matchId);
  if(!m)fail('Unknown match');
  return {current,m,a:m.attempts.at(-1)};
 }
 function now(){
  const t=typeof clock==='function'?clock():null;
  if(!Number.isSafeInteger(t)||t<0)fail('Invalid fixture clock');
  return t;
 }
 function saveWebsite(current,next){
  const r=db.prepare('UPDATE fixture_tournaments SET revision=?,state=? WHERE id=? AND revision=?').run(current.revision+1,JSON.stringify(next),next.id,current.revision);
  if(r.changes!==1)fail('Fixture revision conflict');
 }
 function openWebsite(id,matchId,attempt){
  return transaction(()=>{
   const {current,m}=websiteCurrent(id,matchId,attempt);
   if(m.attempts.length+1!==attempt)fail('Stale website opening');
   const next=openWebsiteFixtureMatch(current.state,matchId,{openedAt:now()});
   saveWebsite(current,next);
   return {synthetic:true,matchId,attempt,deadline:next.matches.find(x=>x.id===matchId).attempts.at(-1).deadline};
  });
 }
 async function castWebsite(input){
  const fields=['tournamentId','matchId','attempt','sessionToken','choice'];
  if(!input||typeof input!=='object'||Object.keys(input).length!==fields.length||!fields.every(k=>Object.hasOwn(input,k))||
     typeof input.sessionToken!=='string'||!input.sessionToken.length||input.sessionToken.length>256||!['A','B'].includes(input.choice)||typeof resolveMember!=='function')fail('Invalid website fixture ballot');
  const {tournamentId:id,matchId,attempt,sessionToken,choice}=input;
  const member=await resolveMember(sessionToken);
  if(typeof member?.memberId!=='string'||!/^demo-member-[1-9][0-9]{0,5}$/.test(member.memberId)||member.active!==true||member.synthetic!==true)fail('Existing active fixture member required');
  return transaction(()=>{
   const {a}=websiteCurrent(id,matchId,attempt),at=now();
   if(!a||a.number!==attempt||a.status!=='open'||at<a.openedAt||at>=a.deadline)fail('Ballot window closed or stale');
   const prior=db.prepare('SELECT choice FROM fixture_website_ballots WHERE tournament_id=? AND match_id=? AND attempt=? AND member_id=?').get(id,matchId,attempt,member.memberId);
   if(prior&&prior.choice!==choice)fail('One immutable vote per member per attempt');
   if(!prior)db.prepare('INSERT INTO fixture_website_ballots VALUES(?,?,?,?,?)').run(id,matchId,attempt,member.memberId,choice);
   return {synthetic:true,status:prior?'already-recorded':'recorded',matchId,attempt,choice};
  });
 }
 function settleWebsite(id,matchId,attempt){
  return transaction(()=>{
   const {current,m,a}=websiteCurrent(id,matchId,attempt);
   const previous=m.attempts[attempt-1];
   if(previous&&['tie','decided'].includes(previous.status))return {synthetic:true,status:previous.status,matchId,attempt,counts:previous.counts,winner:previous.status==='decided'?m.result.winner:null};
   if(!a||a.number!==attempt||a.status!=='open')fail('Stale website settlement');
   const counts={A:0,B:0};
   for(const row of db.prepare('SELECT choice,COUNT(*) AS n FROM fixture_website_ballots WHERE tournament_id=? AND match_id=? AND attempt=? GROUP BY choice').all(id,matchId,attempt))counts[row.choice]=Number(row.n);
   const next=expectedPreparedSettlement(current.state,matchId,{now:now(),counts});
   db.prepare('DELETE FROM fixture_website_ballots WHERE tournament_id=? AND match_id=? AND attempt=?').run(id,matchId,attempt);
   if(faultAfterBallotDeletion)fail('Injected website settlement failure');
   saveWebsite(current,next);
   const result=next.matches.find(x=>x.id===matchId);
   return {synthetic:true,status:result.attempts.at(-1).status,matchId,attempt,counts,winner:result.result?.winner??null};
  });
 }
 // Private owner rehearsal: no public writer, caller-supplied counts, or release timestamps.
 function releaseEvents(id){
  return db.prepare('SELECT match_id AS matchId,attempt,action,released_at AS releasedAt FROM fixture_hub_releases WHERE tournament_id=? ORDER BY sequence').all(id).map(r=>({...r}));
 }
 function stageHubRelease(input){
  const fields=['tournamentId','matchId','attempt','action','expectedReleaseRevision'];
  if(!input||Object.keys(input).length!==fields.length||!fields.every(k=>Object.hasOwn(input,k))||
     !fixtureId(input.tournamentId)||typeof input.matchId!=='string'||!Number.isSafeInteger(input.attempt)||input.attempt<1||
     !['open','reveal'].includes(input.action)||!Number.isSafeInteger(input.expectedReleaseRevision)||input.expectedReleaseRevision<0)fail('Invalid hub release request');
  const {tournamentId:id,matchId,attempt,action,expectedReleaseRevision}=input;
  return transaction(()=>{
   const current=load(id);if(!current)fail('Unknown fixture tournament');
   const events=releaseEvents(id),prior=events.findIndex(e=>e.matchId===matchId&&e.attempt===attempt&&e.action===action);
   if(prior>=0)return {synthetic:true,status:'already-staged',releaseRevision:prior+1};
   if(events.length!==expectedReleaseRevision)return {synthetic:true,status:'conflict',releaseRevision:events.length};
   const event={matchId,attempt,action,releasedAt:now()};
   replayReleaseEvents(current.state,[...events,event],event.releasedAt);
   db.prepare('INSERT INTO fixture_hub_releases VALUES(?,?,?,?,?,?)').run(id,events.length+1,matchId,attempt,action,event.releasedAt);
   return {synthetic:true,status:'staged',releaseRevision:events.length+1};
  });
 }
 function readHubDraft(id){
  if(!fixtureId(id))fail('Synthetic tournament only');
  return transaction(()=>{
   const current=load(id);if(!current)fail('Unknown fixture tournament');
   const events=releaseEvents(id),at=now(),shadow=replayReleaseEvents(current.state,events,at);
   const entries=shadow.entrants.map(key=>({key,title:'Demo game '+key.slice(5),system:''}));
   return {mode:'private-fixture-hub-draft',synthetic:true,publishEnabled:false,releaseQualified:false,tournamentId:id,
    genre:shadow.genre,revision:events.length,...projectFixture(shadow,entries,{synthetic:true,now:at})};
  });
 }
 return Object.freeze({seed,seedWebsite,openWebsite,castWebsite,settleWebsite,stageHubRelease,readHubDraft,
  async read(id,key){
   if(!fixtureId(id))fail('Synthetic tournament only');
   // Read state and receipt in one transaction; readers never see half a write.
   return transaction(()=>{const current=load(id);return current?{...current,receipt:receiptFor(id,key)}:null;});
  },
  async commit(input){
   const {tournamentId,key,expectedRevision,next,receipt,claimVideoIds}=input;
   if(!fixtureId(tournamentId)||!Array.isArray(claimVideoIds)||!claimVideoIds.every(fixtureVideo))fail('Synthetic publication claims only');
   return transaction(()=>{
    const current=load(tournamentId);
    if(!current||current.revision!==expectedRevision||receiptFor(tournamentId,key)||claimVideoIds.some(v=>db.prepare('SELECT 1 FROM fixture_video_claims WHERE video_id=?').get(v)))return{status:'conflict'};
    if(current.state.voteSource!==undefined)fail('YouTube transaction requires YouTube tournament');
    checkCommitContract({...input,current:current.state,revision:current.revision});
    for(const v of claimVideoIds)db.prepare('INSERT INTO fixture_video_claims VALUES(?,?,?)').run(v,tournamentId,key);
    if(faultAfterClaims)fail('Injected fixture failure after video claims');
    db.prepare('INSERT INTO fixture_receipts VALUES(?,?,?)').run(key,tournamentId,JSON.stringify(receipt));
    const result=db.prepare('UPDATE fixture_tournaments SET revision=?,state=? WHERE id=? AND revision=?').run(receipt.revision,JSON.stringify(next),tournamentId,expectedRevision);
    if(result.changes!==1)fail('Fixture revision conflict');
    return{status:'committed'};
   });
  },close:()=>db.close()
 });
}
