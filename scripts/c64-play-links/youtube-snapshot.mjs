// Read-only public metadata receipt for an authorised description-only rollout.
// The existing repository API key is never written to output or error messages.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(process.env.CCG_REPO_ROOT || '.');
const output = process.argv[2];
const key = process.env.YOUTUBE_API_KEY;
if (!output || !key) throw new Error('Snapshot requires an output path and the existing YOUTUBE_API_KEY');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'play-links.json'), 'utf8'));
const ids = manifest.routes.filter(r => r.status === 'play' && r.videoId).map(r => r.videoId);
if (new Set(ids).size !== ids.length || ids.some(id => !/^[A-Za-z0-9_-]{11}$/.test(id))) throw new Error('Ambiguous video identities');
const receipt = {schema: 1, fetchedAt: new Date().toISOString(), source: 'YouTube Data API v3 live response', channelId: 'UCHROCLVcatA449Gg-PoqlKw', requested: ids, videos: [], unavailable: []};
for (let i = 0; i < ids.length; i += 50) {
  const batch = ids.slice(i, i + 50);
  const url = new URL('https://www.googleapis.com/youtube/v3/videos');
  url.searchParams.set('part', 'snippet,status');
  url.searchParams.set('id', batch.join(','));
  url.searchParams.set('key', key);
  let response;
  try { response = await fetch(url, {signal: AbortSignal.timeout(30000)}); }
  catch { throw new Error('YouTube metadata request failed; no metadata writes attempted'); }
  if (!response.ok) throw new Error('YouTube metadata request returned HTTP ' + response.status);
  const payload = await response.json();
  if (!Array.isArray(payload.items)) throw new Error('Invalid metadata response');
  const seen = new Set();
  for (const item of payload.items) {
    if (!batch.includes(item.id) || seen.has(item.id) || item.snippet?.channelId !== receipt.channelId || typeof item.snippet.description !== 'string') throw new Error('Video/channel metadata identity mismatch');
    seen.add(item.id);
    receipt.videos.push(item);
  }
  receipt.unavailable.push(...batch.filter(id => !seen.has(id)));
}
receipt.finishedAt = new Date().toISOString();
fs.writeFileSync(output, JSON.stringify(receipt, null, 2) + '\n', {flag: 'wx'});
console.log(JSON.stringify({requested: ids.length, returned: receipt.videos.length, unavailable: receipt.unavailable.length, metadataWrites: 0}));
