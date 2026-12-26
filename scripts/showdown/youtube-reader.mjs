// Server-side reference adapter. No credentials, real transport or scheduler is wired.
// The caller must supply the existing trusted server transport, authorized manifest and clock.
import {openMatch, settleMatch} from './engine.mjs';
const fail = message => { throw new Error(message); };
const videoId = x => typeof x === 'string' && /^[A-Za-z0-9_-]{11}$/.test(x);
const channelId = x => typeof x === 'string' && /^UC[A-Za-z0-9_-]{22}$/.test(x);
const stamp = x => {
  if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(x)) fail('Invalid API timestamp');
  const n = Date.parse(x);
  if (!Number.isSafeInteger(n) || n < 0 || new Date(n).toISOString() !== x.replace(/(?:\.(\d{1,3}))?Z$/, (_, f) => '.'+(f??'').padEnd(3,'0')+'Z'))
    fail('Invalid API timestamp');
  return n;
};
const ms = x => Number.isSafeInteger(x) && x >= 0;
const match = (state,id) => state.matches.find(m=>m.id===id) || fail('Unknown match');
const sorted = rows => [...rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const equal = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const nonempty = x => typeof x==='string' && x.length>0 && x.length<=512;
const checkVideos = ids => {
  if (!Array.isArray(ids) || ids.length<1 || ids.length>2 || !ids.every(videoId) || new Set(ids).size!==ids.length) fail('Invalid video selection');
};

export function createYouTubeReader({get, clock, ownerChannelId, maxRequests = 40}={}) {
  if (typeof get!=='function' || typeof clock!=='function' || !channelId(ownerChannelId) ||
      !Number.isInteger(maxRequests) || maxRequests<1 || maxRequests>200) fail('Invalid server reader configuration');
  let remaining = maxRequests;
  const now = () => {const n=clock(); if (!ms(n)) fail('Invalid server clock'); return n;};
  // Only two server-approved GET method names. Budget is shared across this reader instance.
  async function read(method,params) {
    if (remaining===0) fail('Read budget exhausted');
    remaining--;
    let response;
    try {response=await get(method,Object.freeze({...params}));} catch {fail('YouTube read failed');}
    if (!response || response.error || !Array.isArray(response.items)) fail('Invalid YouTube response');
    if (response.nextPageToken!==undefined && !nonempty(response.nextPageToken)) fail('Invalid page token');
    return response;
  }
  async function verifyVideos(ids) {
    checkVideos(ids);
    const r=await read('videos.list',{part:'snippet,status',id:ids.join(',')});
    if (r.nextPageToken!==undefined || r.items.length!==ids.length) fail('Incomplete publication response');
    const seen=new Set();
    const rows=r.items.map(v=>{
      if (v?.kind!=='youtube#video' || !ids.includes(v.id) || seen.has(v.id) ||
          v.snippet?.channelId!==ownerChannelId || v.status?.privacyStatus!=='public' ||
          v.status.uploadStatus!=='processed') fail('Video is not verified owned public processed media');
      seen.add(v.id);
      const publishedAt=stamp(v.snippet.publishedAt);
      if (publishedAt>now()) fail('Publication time in future');
      return {id:v.id,publishedAt};
    });
    return sorted(rows);
  }
  // Record opening only after all approved variants are public. Both share one voting window.
  async function prepareOpening(state,id,approved) {
    const m=match(state,id);
    if (!approved || approved.tournamentId!==state.id || approved.matchId!==id || approved.attempt!==m.attempts.length+1)
      fail('Publication manifest mismatch');
    checkVideos(approved.videoIds);
    const rows=await verifyVideos(approved.videoIds);
    const openedAt=Math.max(...rows.map(r=>r.publishedAt));
    return openMatch(state,id,{openedAt,videoIds:approved.videoIds});
  }
  async function scan(attempt) {
    const seen = new Map();
    for (const id of attempt.videoIds) {
      let token; const tokens=new Set();
      do {
        const r=await read('commentThreads.list',{part:'snippet',videoId:id,order:'time',moderationStatus:'published',
          textFormat:'plainText',maxResults:100,...(token?{pageToken:token}:{})});
        for(const thread of r.items){
          const t=thread?.snippet,c=t?.topLevelComment,s=c?.snippet;
          if(thread?.kind!=='youtube#commentThread' || t?.videoId!==id || c?.kind!=='youtube#comment' ||
              !nonempty(c.id) || !s || s.videoId!==id || s.channelId!==ownerChannelId || s.parentId!==undefined ||
              typeof s.textDisplay!=='string') fail('Malformed or mismatched comment resource');
          const publishedAt=stamp(s.publishedAt), updatedAt=stamp(s.updatedAt);
          if(updatedAt<publishedAt) fail('Invalid comment chronology');
          const raw=typeof s.textOriginal==='string'?s.textOriginal:s.textDisplay;
          const text=raw.trim().toUpperCase();
          const row={id:c.id,videoId:id,channelId:channelId(s.authorChannelId?.value)?s.authorChannelId.value:null,
            publishedAt,updatedAt,topLevel:true,text:/^[AB]$/.test(text)?text:null,
            published:s.moderationStatus===undefined||s.moderationStatus==='published'};
          if(seen.has(c.id) && !equal(seen.get(c.id),row)) fail('Comment changed during pagination');
          seen.set(c.id,row);
        }
        token=r.nextPageToken;
        if(token!==undefined && tokens.has(token)) fail('Pagination token repeated');
        if(token!==undefined) tokens.add(token);
      } while(token!==undefined);
    }
    // Compare all eligible comments, not only aggregate counts. No identity or text is returned outside this reader.
    return sorted([...seen.values()].filter(c=>c.published && c.channelId && c.text &&
      c.publishedAt===c.updatedAt && c.publishedAt>=attempt.openedAt && c.publishedAt<attempt.deadline));
  }
  async function prepareSettlement(state,id) {
    const m=match(state,id), a=m.attempts.at(-1);
    if(!a || a.status!=='open' || now()<a.deadline) fail('Settlement not yet eligible');
    const before=await verifyVideos(a.videoIds);
    if(Math.max(...before.map(v=>v.publishedAt))!==a.openedAt) fail('Publication receipt changed');
    const first=await scan(a),second=await scan(a);
    if(!equal(first,second)) fail('Vote snapshot changed; retry under coordinator');
    const after=await verifyVideos(a.videoIds);
    if(!equal(before,after)) fail('Publication changed during scan');
    // This is a prepared transition, NOT an atomic provider snapshot or durable commit.
    // Only aggregate tournament state leaves this method.
    return {next: settleMatch(state,id,{now:now(),comments:second,snapshotComplete:true}),
      expectedAttempt:a.number, expectedDeadline:a.deadline, requestsUsed:maxRequests-remaining};
  }
  return Object.freeze({prepareOpening,prepareSettlement,remainingRequests:()=>remaining});
}
