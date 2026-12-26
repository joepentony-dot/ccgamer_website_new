// Validate actual cold Lighthouse network evidence, not only mocked fetches.
// Search interactions and recovery fallbacks are separately tested in the
// shared-catalogue suite; these reports represent untouched canonical pages.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function verifyCatalogueNetwork(report, {slug, device}) {
  const label = slug + '/' + device;
  const fail = message => { throw new Error(label + ': ' + message); };
  if (!report || report.runtimeError || report.configSettings?.formFactor !== device) {
    fail('missing or invalid Lighthouse device/runtime evidence');
  }
  const requested = new URL(report.requestedUrl);
  const final = new URL(report.finalDisplayedUrl || report.finalUrl);
  if (requested.origin !== final.origin || requested.pathname !== '/games/' + slug + '/' ||
      final.pathname !== requested.pathname) {
    fail('wrong canonical route');
  }
  const requests = report.audits?.['network-requests']?.details?.items;
  if (!Array.isArray(requests) || !requests.length) fail('missing network requests');
  const records = requests.map(request => ({request, url:new URL(request.url)}));
  const search = records.filter(({url}) => url.pathname === '/games/games-search.json');
  if (search.length) fail('redundant games-search.json transfer (' + search.length + ')');
  const catalogue = records.filter(({url}) => url.pathname === '/games/games.json');
  if (catalogue.length !== 1) fail('expected exactly one canonical catalogue request, saw ' + catalogue.length);
  const {request,url} = catalogue[0];
  if (url.origin !== final.origin || request.statusCode !== 200 ||
      !Number.isFinite(request.transferSize) || request.transferSize <= 0) {
    fail('canonical catalogue request was not a successful cold transfer');
  }
  return {slug,device,catalogueRequests:catalogue.length,searchRequests:search.length,catalogueBytes:request.transferSize};
}

export function verifyCatalogueReports(directory) {
  const results = [];
  for (const slug of ['wasteland','20-tons']) {
    for (const device of ['mobile','desktop']) {
      const filename = path.join(directory, slug + '-' + device + '.json');
      results.push(verifyCatalogueNetwork(JSON.parse(fs.readFileSync(filename,'utf8')), {slug,device}));
    }
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const directory = process.argv[2];
  if (!directory) throw new Error('Supply the Lighthouse reports directory');
  console.log(JSON.stringify(verifyCatalogueReports(directory), null, 2));
}
