// Private synthetic admission/leaderboard transaction research only.
// No actual game audio, authentication transport, production schema or route.
import {DatabaseSync} from 'node:sqlite';
import {createHmac} from 'node:crypto';
import {isAbsolute} from 'node:path';
export const RANK_RELEASE_ENABLED=false;
const MODE='synthetic-ranked-rehearsal';
const RULESET='guess-the-game-fixture-v1';
const APP_ID=0x43434752;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const validId=x=>typeof x==='string'&&uuid.test(x)&&x!=='00000000-0000-0000-0000-000000000000';
const exact=(obj,keys)=>Boolean(obj&&typeof obj==='object'&&!Array.isArray(obj)&&
  Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k)));
const validVersion=x=>Number.isSafeInteger(x)&&x>=0;
const validProof=p=>exact(p,['id','role','session_version','source_session_id'])&&p.role==='member'&&
  validId(p.id)&&validId(p.source_session_id)&&validVersion(p.session_version);
const validQualification=(q,p,attemptId)=>exact(q,['attemptId','memberId','sourceSessionId','sessionVersion','ruleset',
  'classification','evidenceDigest','rounds','correct','score','maxScore'])&&
  q.attemptId===attemptId&&q.memberId===p.id&&q.sourceSessionId===p.source_session_id&&
  q.sessionVersion===p.session_version&&q.ruleset===RULESET&&q.classification===MODE&&
  typeof q.evidenceDigest==='string'&&/^[a-f0-9]{64}$/.test(q.evidenceDigest)&&
  q.rounds===5&&q.maxScore===575&&Number.isSafeInteger(q.correct)&&q.correct>=0&&q.correct<=5&&
  Number.isSafeInteger(q.score)&&q.score>=100*q.correct&&q.score<=115*q.correct;

export class RankRehearsalError extends Error {
  constructor(code){super(code);this.name='RankRehearsalError';this.code=code;}
}
const deny=code=>{throw new RankRehearsalError(code);};
function synchronous(fn,...args){
  try{const result=fn(...args);if(result instanceof Promise){void result.catch(()=>{});return null;}return result;}
  catch{return null;}
}
/**
 * Both callbacks represent separately trusted server-owned SYNTHETIC sources.
 * A client may supply only an opaque attempt UUID, never a proof or score.
 * This is not a live verifier, rights approval, or rank qualification issuer.
 */
export function openRankRehearsal({mode,filename,verifyExisting,readQualification,bindingKey}={}){
  if(mode!==MODE||RANK_RELEASE_ENABLED)throw new Error('Synthetic rank rehearsal only');
  if(typeof verifyExisting!=='function'||typeof readQualification!=='function')throw new TypeError('Two trusted sources required');
  if(!Buffer.isBuffer(bindingKey)||bindingKey.length<32||bindingKey.length>64)throw new TypeError('Private fixture key required');
  if(typeof filename!=='string'||(filename!==':memory:'&&!isAbsolute(filename)))throw new TypeError('Explicit private database path required');
  const key=Buffer.from(bindingKey);
  const memberKey=id=>createHmac('sha256',key).update('ccg-music-rank-rehearsal-member-v1\0'+id).digest('hex');
  const sessionKey=p=>createHmac('sha256',key).update('ccg-music-rank-rehearsal-session-v1\0'+p.id+'\0'+p.source_session_id+'\0'+p.session_version).digest('hex');
  const keyCheck=createHmac('sha256',key).update('ccg-music-rank-rehearsal-db-v1').digest('hex');
  const db=new DatabaseSync(filename);
  try{
    db.exec('PRAGMA busy_timeout=3000; PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL; BEGIN IMMEDIATE');
    try{
      const app=db.prepare('PRAGMA application_id').get().application_id;
      const version=db.prepare('PRAGMA user_version').get().user_version;
      const objects=db.prepare("SELECT name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all().map(x=>x.name);
      if(app===0&&version===0&&objects.length===0){
        db.exec(`CREATE TABLE rank_rehearsal_meta(key_check TEXT NOT NULL) STRICT;
          CREATE TABLE rank_rehearsal_results(
            attempt_id TEXT PRIMARY KEY NOT NULL,member_key TEXT NOT NULL,session_key TEXT NOT NULL,
            evidence_digest TEXT UNIQUE NOT NULL,score INTEGER NOT NULL,correct INTEGER NOT NULL CHECK(correct BETWEEN 0 AND 5),
            CHECK(score BETWEEN correct*100 AND correct*115)
          ) STRICT;
          PRAGMA application_id=${APP_ID}; PRAGMA user_version=1;`);
        db.prepare('INSERT INTO rank_rehearsal_meta(key_check) VALUES(?)').run(keyCheck);
      }else if(app!==APP_ID||version!==1||objects.join(',')!=='rank_rehearsal_meta,rank_rehearsal_results'||
        db.prepare('SELECT key_check FROM rank_rehearsal_meta').all().length!==1||
        db.prepare('SELECT key_check FROM rank_rehearsal_meta').get().key_check!==keyCheck){
        throw new Error('Refusing unrelated database or changed private binding key');
      }
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    const select=db.prepare('SELECT * FROM rank_rehearsal_results WHERE attempt_id=?');
    const byEvidence=db.prepare('SELECT attempt_id FROM rank_rehearsal_results WHERE evidence_digest=?');
    const insert=db.prepare('INSERT INTO rank_rehearsal_results(attempt_id,member_key,session_key,evidence_digest,score,correct) VALUES(?,?,?,?,?,?)');
    function admit(context,attemptId){
      if(arguments.length!==2||!validId(attemptId))deny('INVALID_ATTEMPT');
      const p=synchronous(verifyExisting,context);
      if(!validProof(p))deny('AUTH_REQUIRED');
      // Re-fetch qualification after verifying existing member; an old
      // attempt receipt cannot override changed source session/generation.
      const q=synchronous(readQualification,attemptId);
      if(!validQualification(q,p,attemptId))deny('QUALIFICATION_REQUIRED');
      const values=[attemptId,memberKey(p.id),sessionKey(p),q.evidenceDigest,q.score,q.correct];
      db.exec('BEGIN IMMEDIATE');
      try{
        const existing=select.get(attemptId);
        if(existing){
          const actual=[existing.attempt_id,existing.member_key,existing.session_key,existing.evidence_digest,existing.score,existing.correct];
          if(!actual.every((v,i)=>v===values[i]))deny('ATTEMPT_CONFLICT');
        }else{
          if(byEvidence.get(q.evidenceDigest))deny('EVIDENCE_REPLAY');
          insert.run(...values);
        }
        db.exec('COMMIT');
        return Object.freeze({attemptId,score:q.score,classification:MODE,publicRankingUpdated:false});
      }catch(error){db.exec('ROLLBACK');throw error;}
    }
    // Private QA projection only. No public method or HTTP route. Best score
    // per opaque member, shared competition rank for ties, stable order.
    const best=db.prepare(`WITH best AS (SELECT member_key,MAX(score) AS score FROM rank_rehearsal_results GROUP BY member_key),
      ranked AS (SELECT member_key,score,RANK() OVER (ORDER BY score DESC) AS rank FROM best)
      SELECT member_key,score,rank FROM ranked ORDER BY score DESC,member_key ASC LIMIT 10`);
    return Object.freeze({admit,privateTop:()=>Object.freeze(best.all().map(r=>Object.freeze({memberKey:r.member_key,score:r.score,rank:r.rank}))),
      count:()=>db.prepare('SELECT COUNT(*) AS total FROM rank_rehearsal_results').get().total,close:()=>db.close(),publicReleaseEnabled:false});
  }catch(error){db.close();throw error;}
}
