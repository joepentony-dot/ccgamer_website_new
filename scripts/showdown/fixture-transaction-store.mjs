// Disposable SQLite contract rehearsal, NOT a proposed production database.
// Mirrors CAS, globally unique video claims and atomic receipt/state requirements
// for CCG's existing PHP/PDO backend owner. No network, auth, API or migration.
import {DatabaseSync} from 'node:sqlite';
import {lstatSync,openSync,closeSync} from 'node:fs';
import {isAbsolute,dirname} from 'node:path';
import {createTournament} from './engine.mjs';
import {isDeepStrictEqual} from 'node:util';
import {checkCommitContract} from './transaction-contract.mjs';
const fail=m=>{throw new Error(m);};
const fixtureId=x=>typeof x==='string'&&/^fixture-[a-z0-9-]{1,80}$/.test(x);
const fixtureVideo=x=>typeof x==='string'&&/^V[0-9]{10}$/.test(x);
export function openFixtureStore(path,{faultAfterClaims=false}={}){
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
  CREATE TABLE IF NOT EXISTS fixture_video_claims(video_id TEXT PRIMARY KEY, tournament_id TEXT NOT NULL REFERENCES fixture_tournaments(id), op_key TEXT NOT NULL REFERENCES fixture_receipts(op_key) DEFERRABLE INITIALLY DEFERRED);`);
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
 return Object.freeze({seed,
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
