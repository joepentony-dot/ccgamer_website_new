// Pure, offline tournament rules. No network, scheduling, publishing or account writes.
const HOUR = 3600000;
const fail = message => { throw new Error(message); };
const validId = x => typeof x === 'string' && x.trim() === x && x.length > 0;
const videoId = x => typeof x === 'string' && /^[A-Za-z0-9_-]{11}$/.test(x);
const channelId = x => typeof x === 'string' && /^UC[A-Za-z0-9_-]{22}$/.test(x);
const time = x => Number.isSafeInteger(x) && x >= 0;
const unique = xs => new Set(xs).size === xs.length;

export function genreCandidates(catalogue, genre) {
  if (!Array.isArray(catalogue) || !validId(genre)) fail('Invalid catalogue or genre');
  const rows = catalogue.filter(g => g && Array.isArray(g.genres) && g.genres.includes(genre))
    .map(g => ({ key: validId(g.system) && validId(g.id) ? g.system + ':' + g.id : null,
      title: g.title, slug: g.slug, system: g.system, reviewVideoId: g.videoid, artwork: g.thumbnail }));
  if (rows.some(g => !g.key || !validId(g.title) || !validId(g.slug)) || !unique(rows.map(g => g.key)))
    fail('Ambiguous catalogue identity');
  return rows;
}

export function createTournament({ id, genre, entrants, hours = 48 }) {
  if (!validId(id) || !validId(genre) || !Array.isArray(entrants) ||
      ![16, 32, 64].includes(entrants.length) || entrants.some(x => !validId(x)) ||
      !unique(entrants) || !Number.isSafeInteger(hours) || hours < 1 || hours > 168)
    fail('Invalid tournament configuration');
  const rounds = Math.log2(entrants.length);
  const matches = [];
  for (let r = 1; r <= rounds; r++) {
    for (let i = 0; i < entrants.length / 2 ** r; i++) {
      matches.push({ id: 'R' + r + 'M' + (i + 1), round: r,
        slots: r === 1 ? entrants.slice(i * 2, i * 2 + 2) : [null, null],
        sources: r === 1 ? [] : ['R' + (r-1) + 'M' + (2*i+1), 'R' + (r-1) + 'M' + (2*i+2)],
        attempts: [], result: null });
    }
  }
  matches.push({ id: 'THIRD', round: rounds, slots: [null, null],
    sources: ['R' + (rounds-1) + 'M1', 'R' + (rounds-1) + 'M2'], attempts: [], result: null });
  return { version: 1, id, genre, hours, entrants: [...entrants], rounds, matches };
}

const getMatch = (state, id) => state.matches.find(m => m.id === id) || fail('Unknown match');
const last = m => m.attempts.at(-1);

// trusted publication receipt only; video IDs cannot recur in this tournament.
export function openMatch(state, id, { openedAt, videoIds }) {
  if(state?.voteSource!==undefined)fail('YouTube opening requires YouTube tournament');
  if(!Array.isArray(videoIds)||videoIds.length<1||videoIds.length>2||!videoIds.every(videoId)||!unique(videoIds))fail('Invalid publication receipt');
  return openAttempt(state,id,{openedAt,videoIds});
}

// Alternative source is explicitly fixture-only and locked for the tournament.
// It is NOT activated by the website and must never masquerade as YouTube IDs.
export function openWebsiteFixtureMatch(state,id,{openedAt}){
  if(state?.voteSource!=='website-fixture'||!/^fixture-[a-z0-9-]{1,80}$/.test(state.id)||!state.entrants.every(k=>/^demo:[0-9]+$/.test(k)))fail('Website fixture source only');
  return openAttempt(state,id,{openedAt,videoIds:[]});
}
function openAttempt(state,id,{openedAt,videoIds}){
  const next = structuredClone(state), m = getMatch(next, id);
  if (m.result || m.slots.some(x => !x) || (last(m) && last(m).status !== 'tie')) fail('Match not ready');
  if(!time(openedAt))fail('Invalid opening time');
  if (last(m) && openedAt < last(m).closedAt) fail('Rematch precedes previous settlement');
  // A later round (including the third-place playoff) cannot start before
  // both feeder matches have actually settled. A publication time or a
  // clock rollback must not retroactively admit votes before qualification.
  for (const sourceId of m.sources) {
    const source = getMatch(next, sourceId), settled = last(source);
    if (!source.result || settled?.status !== 'decided' || source.result.attempt !== settled.number ||
        !time(settled.closedAt) || openedAt < settled.closedAt) fail('Opening precedes feeder settlement');
  }
  const used = next.matches.flatMap(x => x.attempts.flatMap(a => a.videoIds));
  if (videoIds.some(x => used.includes(x))) fail('Video already assigned');
  const deadline = openedAt + (m.attempts.length ? 24 : next.hours) * HOUR;
  if (!time(deadline)) fail('Invalid deadline');
  m.attempts.push({ number: m.attempts.length + 1, openedAt, deadline, videoIds: [...videoIds], status: 'open' });
  return next;
}

// Strict A/B, top-level, unedited comments from the confirmed match videos.
// Earliest valid comment wins across all variants; tie in timestamp sorted by ID.
export function tally(attempt, comments) {
  if (!Array.isArray(comments)) fail('Invalid vote snapshot');
  const ids = new Map(), accepted = [];
  for (const c of comments) {
    if (!c || !validId(c.id) || !channelId(c.channelId) || !attempt.videoIds.includes(c.videoId) ||
        c.topLevel !== true || !time(c.publishedAt) || c.updatedAt !== c.publishedAt ||
        c.publishedAt < attempt.openedAt || c.publishedAt >= attempt.deadline ||
        typeof c.text !== 'string' || !/^[AB]$/i.test(c.text.trim())) continue;
    const v = { id: c.id, channelId: c.channelId, videoId: c.videoId, at: c.publishedAt, choice: c.text.trim().toUpperCase() };
    if (ids.has(v.id)) {
      if (JSON.stringify(ids.get(v.id)) !== JSON.stringify(v)) fail('Conflicting comment identity');
      continue;
    }
    ids.set(v.id, v); accepted.push(v);
  }
  accepted.sort((a,b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const seen = new Set(), counts = { A: 0, B: 0 };
  for (const v of accepted) if (!seen.has(v.channelId)) { seen.add(v.channelId); counts[v.choice]++; }
  return counts;
}

export function settleMatch(state, id, { now, comments, snapshotComplete }) {
  if(state?.voteSource!==undefined)fail('YouTube settlement requires YouTube tournament');
  const m=getMatch(state,id),a=last(m);
  if (!a || a.status !== 'open' || m.result) fail('No open attempt');
  if (!time(now) || now < a.deadline || snapshotComplete !== true) fail('Settlement not qualified');
  return expectedPreparedSettlement(state,id,{now,counts:tally(a,comments)});
}

// Structural validation helper only. Counts do not prove votes or authority;
// only a trusted provider snapshot + server coordinator may settle a real match.
export function expectedPreparedSettlement(state,id,{now,counts}){
  const next=structuredClone(state),m=getMatch(next,id),a=last(m);
  if(!a||a.status!=='open'||m.result||!time(now)||now<a.deadline||
    !counts||Object.keys(counts).length!==2||!time(counts.A)||!time(counts.B)||
    !Number.isSafeInteger(counts.A+counts.B))fail('Invalid prepared settlement');
  counts={A:counts.A,B:counts.B};
  Object.assign(a, { counts, closedAt: now, status: counts.A === counts.B ? 'tie' : 'decided' });
  if (a.status === 'tie') return next;
  const i = counts.A > counts.B ? 0 : 1;
  m.result = { winner: m.slots[i], loser: m.slots[1-i], attempt: a.number };
  for (const target of next.matches) {
    const slot = target.sources.indexOf(m.id);
    if (slot !== -1) target.slots[slot] = target.id === 'THIRD' ? m.result.loser : m.result.winner;
  }
  return next;
}

export function podium(state) {
  const final = getMatch(state, 'R' + state.rounds + 'M1').result;
  const third = getMatch(state, 'THIRD').result;
  return final && third ? { champion: final.winner, runnerUp: final.loser, third: third.winner, fourth: third.loser } : null;
}
