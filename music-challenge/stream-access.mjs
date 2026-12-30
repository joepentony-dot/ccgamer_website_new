// No browser setting, URL parameter or catalogue entry can approve a track.
// R2 playback is a website-only use, distinct from downloads and broadcasts.
export function approved(track, grants, at=Date.now()){
  const matches=grants.filter(g=>g.gameKey===track.id || g.gameSlug===track.slug);
  if(matches.length!==1)return false;
  const g=matches[0];
  return g.gameKey===track.id && g.gameSlug===track.slug && g.status==='approved' &&
    g.scope==='website' && g.source==='ccg-r2' && g.revokedAt===null &&
    g.composition===true && g.recording===true && g.clipMs===8000 &&
    typeof g.reviewRef==='string' && /^[a-zA-Z0-9_-]{1,96}$/.test(g.reviewRef) &&
    Date.parse(g.validFrom)<=at && at+15000<Date.parse(g.validUntil);
}
