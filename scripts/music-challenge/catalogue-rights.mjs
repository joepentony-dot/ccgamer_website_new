// Offline metadata qualification, not a playback or permission authority.
export const ALLOWED_SCOPES = Object.freeze(['website', 'livestream', 'youtube']);
const slugPattern = /^[a-z0-9][a-z0-9-]*$/;
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/;
const digestPattern = /^[a-f0-9]{64}$/;
const referencePattern = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/;
const platforms = new Set(['C64','AMIGA']);
const keyOf = ({system,id}) => system+':'+id;
const normalized = title => title.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
function reference(value) {
  return typeof value==='string' && referencePattern.test(value) &&
    !value.split('/').some(part=>part==='.'||part==='..'||part==='');
}
function instant(value) {
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value))return NaN;
  const n=Date.parse(value);
  return Number.isFinite(n)&&new Date(n).toISOString()===value?n:NaN;
}
function unique(array) {return new Set(array).size===array.length;}
export function indexCatalogue(records) {
  if(!Array.isArray(records))throw new TypeError('Catalogue must be an array');
  const games=new Map(), slugs=new Set(), titleCounts=new Map();
  for(const record of records) {
    const {system,id,slug,title}=record??{};
    if(!platforms.has(system)||typeof id!=='string'||!idPattern.test(id)||
      typeof slug!=='string'||!slugPattern.test(slug)||typeof title!=='string'||!normalized(title))
      throw new TypeError('Invalid canonical game identity');
    const key=keyOf(record);
    if(games.has(key)||slugs.has(slug))throw new Error('Ambiguous canonical identity: '+key);
    games.set(key,{system,id,slug,title});
    slugs.add(slug);const t=normalized(title);
    titleCounts.set(t,(titleCounts.get(t)||0)+1);
  }
  return Object.freeze([...games.values()].map(game=>Object.freeze({
    ...game,key:keyOf(game),titleLabel:titleCounts.get(normalized(game.title))>1?
      game.title+' ('+game.system+')':game.title,
    gamePath:'/games/'+game.slug+'/'
  })));
}
function validateGrant(grant, gameIndex, at, scope) {
  if(!grant||typeof grant!=='object'||Array.isArray(grant))return 'invalid-grant';
  if(!reference(grant.clipId)||typeof grant.sha256!=='string'||!digestPattern.test(grant.sha256)||
    !Number.isSafeInteger(grant.clipDurationMs)||grant.clipDurationMs<1000||grant.clipDurationMs>15000)
    return 'invalid-clip-identity';
  const game=gameIndex.get(grant.gameKey);
  if(!game||grant.gameSlug!==game.slug)return 'catalogue-identity-mismatch';
  if(grant.status!=='approved')return 'not-approved';
  if(grant.revokedAt!==null)return 'revoked-or-invalid-revocation';
  if(!reference(grant.reviewRef)||!reference(grant.reviewerId))return 'missing-review';
  const starts=instant(grant.validFrom), expires=instant(grant.validUntil), reviewed=instant(grant.reviewedAt);
  if(![starts,expires,reviewed].every(Number.isFinite)||starts>=expires||reviewed>=expires||
    reviewed>at||at<starts||at>=expires)return 'invalid-or-inactive-period';
  // The two distinct rights must both cover the specific requested use.
  for(const kind of ['composition','recording']) {
    const right=grant.rights?.[kind];
    if(!right||right.status!=='verified'||!reference(right.evidenceRef)||!reference(right.holderRef)||
      !Array.isArray(right.scopes)||!unique(right.scopes)||
      !right.scopes.every(s=>ALLOWED_SCOPES.includes(s))||!right.scopes.includes(scope)) return 'missing-'+kind+'-scope';
  }
  return null;
}
export function auditRights(records, ledger, {scope, asOf}={}) {
  if(!ALLOWED_SCOPES.includes(scope))throw new TypeError('Unsupported usage scope');
  const at=instant(asOf);if(!Number.isFinite(at))throw new TypeError('Explicit UTC audit timestamp required');
  if(!ledger||ledger.schemaVersion!==1||!Array.isArray(ledger.grants))throw new TypeError('Invalid review ledger');
  const games=indexCatalogue(records);
  const gameIndex=new Map(games.map(g=>[g.key,g]));
  const grants=ledger.grants;
  const counts=field=>grants.reduce((m,g)=>{const v=g?.[field];m.set(v,(m.get(v)||0)+1);return m;},new Map());
  const clipCounts=counts('clipId'), hashCounts=counts('sha256');
  const eligible=[], blocked=[];
  for(let i=0;i<grants.length;i++) {
    const grant=grants[i];
    let reason=validateGrant(grant,gameIndex,at,scope);
    if(!reason&&(clipCounts.get(grant.clipId)!==1||hashCounts.get(grant.sha256)!==1))reason='ambiguous-clip';
    if(reason){blocked.push(Object.freeze({index:i,reason}));continue;}
    const game=gameIndex.get(grant.gameKey);
    // No guessed audio path or permission evidence leak. The hash is a later
    // byte-verification input, not proof the audio has been inspected.
    eligible.push(Object.freeze({game,clipId:grant.clipId,sha256:grant.sha256,
      clipDurationMs:grant.clipDurationMs,scope,validUntil:grant.validUntil}));
  }
  const eligibleGames=new Set(eligible.map(row=>row.game.key));
  return Object.freeze({scope,asOf,catalogueCount:games.length,eligibleGameCount:eligibleGames.size,
    eligible:Object.freeze(eligible),blocked:Object.freeze(blocked),publicReleaseEnabled:false});
}
export function questionPool(audit,{platform,rounds=5}={}) {
  if(!Number.isSafeInteger(rounds)||rounds<1||rounds>64)throw new RangeError('Invalid round count');
  if(platform!==undefined&&!platforms.has(platform))throw new TypeError('Invalid platform');
  if(audit?.publicReleaseEnabled!==false||!Array.isArray(audit.eligible))throw new TypeError('Expected qualified offline audit');
  const byGame=new Map();
  // Stable deterministic first clip per game; duplicate titles are disambiguated by canonical platform.
  for(const row of [...audit.eligible].sort((a,b)=>a.clipId<b.clipId?-1:a.clipId>b.clipId?1:0)) {
    if(platform!==undefined&&row.game.system!==platform)continue;
    if(!byGame.has(row.game.key))byGame.set(row.game.key,row);
  }
  const candidates=[...byGame.values()], labelCounts=new Map();
  for(const row of candidates){const label=normalized(row.game.titleLabel);labelCounts.set(label,(labelCounts.get(label)||0)+1);}
  const unambiguous=candidates.filter(row=>labelCounts.get(normalized(row.game.titleLabel))===1);
  const required=Math.max(rounds,4);
  return Object.freeze({ready:unambiguous.length>=required,required,eligibleGames:unambiguous.length,
    candidates:Object.freeze(unambiguous),publicReleaseEnabled:false});
}
