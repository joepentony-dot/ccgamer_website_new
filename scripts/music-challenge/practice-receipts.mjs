// Local fixture receipt storage only. No account identifiers, public scores,
// audio, leaderboard or service credentials. Node 24+ built-in SQLite.
import {DatabaseSync} from 'node:sqlite';
import {isAbsolute} from 'node:path';
const APP_ID=0x4343474d; // CCGM
const SCHEMA=1;
const columns=['sessionId','score','rounds','correct','maxScore','classification','eligibleForSubmission'];
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function valid(receipt){
  return Boolean(receipt&&typeof receipt==='object'&&!Array.isArray(receipt)&&
    Object.keys(receipt).length===columns.length&&columns.every(k=>Object.hasOwn(receipt,k))&&
    typeof receipt.sessionId==='string'&&uuid.test(receipt.sessionId)&&
    receipt.classification==='fixture-practice'&&receipt.eligibleForSubmission===false&&
    receipt.rounds===5&&receipt.maxScore===575&&Number.isSafeInteger(receipt.correct)&&
    receipt.correct>=0&&receipt.correct<=5&&Number.isSafeInteger(receipt.score)&&
    receipt.score>=100*receipt.correct&&receipt.score<=115*receipt.correct);
}
function project(row){
  if(row&&row.eligible!==0)throw new Error('Stored practice receipt is not rank-disabled');
  return row?Object.freeze({sessionId:row.session_id,score:row.score,rounds:row.rounds,
    correct:row.correct,maxScore:row.max_score,classification:row.classification,
    eligibleForSubmission:false}):null;
}
export function openPracticeReceiptStore(filename){
  if(typeof filename!=='string'||(filename!==':memory:'&&!isAbsolute(filename)))
    throw new TypeError('An explicit absolute local database path is required');
  const db=new DatabaseSync(filename);
  try{
    db.exec('PRAGMA busy_timeout=3000; PRAGMA trusted_schema=OFF;');
    db.exec('BEGIN IMMEDIATE');
    try{
      const app=db.prepare('PRAGMA application_id').get().application_id;
      const version=db.prepare('PRAGMA user_version').get().user_version;
      const objects=db.prepare("SELECT name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%'").all();
      if(app===0&&version===0&&objects.length===0){
        db.exec(`CREATE TABLE practice_receipts(
          session_id TEXT PRIMARY KEY NOT NULL,
          score INTEGER NOT NULL,
          rounds INTEGER NOT NULL CHECK(rounds=5),
          correct INTEGER NOT NULL CHECK(correct BETWEEN 0 AND 5),
          max_score INTEGER NOT NULL CHECK(max_score=575),
          classification TEXT NOT NULL CHECK(classification='fixture-practice'),
          eligible INTEGER NOT NULL CHECK(eligible=0),
          CHECK(score BETWEEN correct*100 AND correct*115)
        ) STRICT;
        PRAGMA application_id=${APP_ID}; PRAGMA user_version=${SCHEMA};`);
      }else if(app!==APP_ID||version!==SCHEMA||objects.length!==1||objects[0].name!=='practice_receipts'){
        throw new Error('Refusing an unrelated or unsupported database');
      }
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    db.exec('PRAGMA synchronous=FULL;');
    const select=db.prepare('SELECT * FROM practice_receipts WHERE session_id=?');
    const insert=db.prepare(`INSERT INTO practice_receipts(session_id,score,rounds,correct,max_score,classification,eligible)
      VALUES(?,?,?,?,?,?,0) ON CONFLICT(session_id) DO NOTHING`);
    function record(receipt){
      if(!valid(receipt))throw new TypeError('Invalid fixture practice receipt');
      db.exec('BEGIN IMMEDIATE');
      try{
        insert.run(receipt.sessionId,receipt.score,receipt.rounds,receipt.correct,receipt.maxScore,receipt.classification);
        const stored=project(select.get(receipt.sessionId));
        if(!stored||!valid(stored)||!columns.every(k=>stored[k]===receipt[k]))throw new Error('Conflicting receipt');
        db.exec('COMMIT');
        return stored;
      }catch(error){db.exec('ROLLBACK');throw error;}
    }
    return Object.freeze({record,get:sessionId=>{
      if(typeof sessionId!=='string'||!uuid.test(sessionId))throw new TypeError('Invalid session ID');
      const stored=project(select.get(sessionId));
      if(stored&&!valid(stored))throw new Error('Invalid stored receipt');
      return stored;
    },count:()=>db.prepare('SELECT COUNT(*) AS total FROM practice_receipts').get().total,
    close:()=>db.close()});
  }catch(error){db.close();throw error;}
}
