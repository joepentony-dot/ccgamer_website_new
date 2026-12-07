'use strict';
// Read-only production receipt. No browser execution or gameplay claim.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {html, validatePrior} = require('./build-play-links.cjs');
const {evaluateHtml, ensureMetricsRuntime} = require('../ensure-goatcounter-coverage.js');
const ORIGIN = 'https://www.cheekycommodoregamer.co.uk';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function exactPublicBytes(url, expected, mime, fetcher = fetch) {
  const u = new URL(url);
  if (u.origin !== ORIGIN || u.username || u.password || u.search || u.hash ||
      !(u.pathname === '/play-links.json' || /^\/play\/[a-z0-9][a-z0-9-]{0,100}\/$/.test(u.pathname))) {
    throw Error('Unexpected public verification URL');
  }
  const response = await fetcher(url, {
    redirect:'error', cache:'no-store', signal:AbortSignal.timeout(15000),
    headers:{'Cache-Control':'no-cache','Accept':mime}
  });
  if (response.status !== 200 || response.url !== url || response.redirected ||
      !response.headers.get('content-type')?.toLowerCase().startsWith(mime) || !response.body) {
    throw Error('Unexpected public status, URL or content type: ' + response.status);
  }
  // Bound streaming memory by the exact expected size, not remote headers.
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > expected.length) throw Error('Public response exceeds expected staged size: received at least '+size+', expected '+expected.length);
      chunks.push(Buffer.from(value));
    }
  } finally {
    try { await reader.cancel(); } catch {}
    reader.releaseLock();
  }
  const actual = Buffer.concat(chunks);
  if (!actual.equals(expected)) throw Error('Public bytes differ from expected staged release: received '+actual.length+' bytes SHA256 '+hash(actual)+'; expected '+expected.length+' bytes SHA256 '+hash(expected));
  return {url, status:200, bytes:size, sha256:hash(actual)};
}

// Pages adds the existing site-wide analytics to every complete HTML
// document. Apply the same deterministic deployment functions, never strip
// unknown markup from public responses or weaken exact-byte verification.
function expectedStagedRoute(route) {
  const source = html(route.target,route.fallback);
  const publicPath = '/play/'+route.slug+'/';
  const tracked = evaluateHtml(source,publicPath);
  if (tracked.status !== 'added') throw Error('Unexpected generated analytics state: '+route.slug);
  return Buffer.from(ensureMetricsRuntime(tracked.html,publicPath));
}
function readPinnedRoutes(root) {
  const manifest = fs.readFileSync(path.join(root,'play-links.json'));
  const {routes} = validatePrior(JSON.parse(manifest.toString('utf8')));
  if (!routes.length) throw Error('No routes to qualify');
  const entries = routes.map(route => {
    const raw = Buffer.from(html(route.target,route.fallback));
    const local = fs.readFileSync(path.join(root,'play',route.slug,'index.html'));
    if (!local.equals(raw)) throw Error('Local generated route differs: ' + route.slug);
    return {route,expected:expectedStagedRoute(route)};
  });
  return {manifest,entries};
}

function verifyStagedRoutes(root, staged) {
  const {manifest,entries} = readPinnedRoutes(root);
  if (!fs.readFileSync(path.join(staged,'play-links.json')).equals(manifest)) throw Error('Staged manifest differs');
  for(const {route,expected} of entries) {
    const actual = fs.readFileSync(path.join(staged,'play',route.slug,'index.html'));
    if (!actual.equals(expected)) throw Error('Staged route differs from exact analytics-aware expectation: '+route.slug);
  }
  return entries.length;
}

async function verifyRelease(root, commit, fetcher = fetch) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Missing exact release commit');
  const {manifest,entries} = readPinnedRoutes(root);
  const receipt = {schema:2,expectedHtml:'generated-route-plus-deployment-analytics',commit,startedAt:new Date().toISOString(),
    origin:ORIGIN,manifestSha256:hash(manifest),manifest:null,routes:[],status:'incomplete'};
  try {
    receipt.manifest = await exactPublicBytes(ORIGIN+'/play-links.json',manifest,'application/json',fetcher);
  } catch (error) {
    receipt.manifest = {error:String(error.message || error)};
    receipt.finishedAt = new Date().toISOString();
    return receipt;
  }
  let next = 0;
  const rows = new Array(entries.length);
  async function worker() {
    while (next < entries.length) {
      const index = next++;
      const {route,expected} = entries[index];
      const row = {slug:route.slug,videoId:route.videoId,routeStatus:route.status,
        target:route.target,fallback:route.fallback,checkedAt:new Date().toISOString()};
      try {
        row.http = await exactPublicBytes(route.shortUrl,expected,'text/html',fetcher);
        row.status = 'pass';
      } catch (error) {
        row.status = 'fail';
        row.error = String(error.message || error);
      }
      rows[index] = row;
    }
  }
  await Promise.all([worker(),worker()]);
  receipt.routes = rows;
  receipt.status = rows.length === entries.length && rows.every(row => row.status === 'pass') ? 'pass' : 'fail';
  receipt.finishedAt = new Date().toISOString();
  return receipt;
}

module.exports = {exactPublicBytes,expectedStagedRoute,readPinnedRoutes,verifyStagedRoutes,verifyRelease};
if (require.main === module) {
  const output = process.argv[2];
  const root = path.resolve(__dirname,'../..');
  if (output === '--check-staged') {
    if (!process.argv[3]) throw Error('Missing staged directory');
    console.log('Exact staged short-link parity: '+verifyStagedRoutes(root,path.resolve(process.argv[3]))+' routes');
  } else {
  if (!output) throw Error('Usage: node verify-live-routes.cjs RECEIPT.json | --check-staged SITE_DIRECTORY');
  const commit = execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  verifyRelease(root,commit).then(receipt => {
    fs.writeFileSync(output,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
    console.log('Live short-link receipt: '+receipt.status+'; '+receipt.routes.filter(r=>r.status==='pass').length+'/'+receipt.routes.length+' routes; '+commit);
    if (receipt.status !== 'pass') process.exitCode = 1;
  }).catch(error => {console.error(error); process.exitCode = 1;});
  }
}
