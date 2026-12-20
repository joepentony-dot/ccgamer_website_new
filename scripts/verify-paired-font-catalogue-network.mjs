// Additional evidence for font-pilot comparisons made AFTER the shared-catalogue
// release. Reuse the authoritative cold catalogue contract; do not replace the
// original font, LCP or CLS qualification.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {verifyCatalogueNetwork} from './verify-single-game-catalogue-network.mjs';

export function verifyPairedFontCatalogueReports(directory, slugs) {
  if (!Array.isArray(slugs) || slugs.length < 1 || slugs.length > 4 ||
      new Set(slugs).size !== slugs.length ||
      slugs.some(slug => typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug))) {
    throw new Error('Expected one to four distinct, canonical font-pilot slugs');
  }
  const results = [];
  const failures = [];
  for (const slug of slugs) for (const device of ['mobile','desktop'])
    for (const version of ['baseline','candidate']) for (let repetition=1; repetition<=4; repetition++) {
      const filename = slug + '-' + device + '-' + version + '-' + repetition + '.json';
      try {
        const report = JSON.parse(fs.readFileSync(path.join(directory, filename), 'utf8'));
        const result = verifyCatalogueNetwork(report, {slug,device});
        results.push({...result, version, repetition, filename});
      } catch (error) {
        failures.push({filename, message:error.message});
      }
    }
  return {expected:slugs.length*16, results, failures};
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const directory=process.argv[2];
  if (!directory) throw new Error('Supply the paired font report directory and selected slugs');
  const result=verifyPairedFontCatalogueReports(directory, process.argv.slice(3));
  console.log(JSON.stringify(result,null,2));
  if (result.failures.length || result.results.length !== result.expected) process.exitCode=1;
}
