import {readFile} from 'node:fs/promises';
import {auditRights, questionPool} from './catalogue-rights.mjs';
const [scope='website',cataloguePath,asOf=new Date().toISOString()] = process.argv.slice(2);
const catalogue=JSON.parse(await readFile(cataloguePath??new URL('../../games/games.json',import.meta.url),'utf8'));
const ledger=JSON.parse(await readFile(new URL('./rights-ledger.json',import.meta.url),'utf8'));
const audit=auditRights(catalogue,ledger,{scope,asOf});
const pool=questionPool(audit);
console.log(JSON.stringify({scope,asOf,catalogueCount:audit.catalogueCount,
  eligibleGameCount:audit.eligibleGameCount,blockedGrantCount:audit.blocked.length,
  usableQuestionCount:pool.eligibleGames,required:pool.required,ready:pool.ready, readinessKind:'metadata-only', byteVerificationPerformed:false,
  publicReleaseEnabled:false},null,2));
// This is a read-only inventory command. A blocked pool is reported, not activated.
