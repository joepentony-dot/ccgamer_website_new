// Private-only experiment. Derive the exact embedded AudioWorklet program from
// the already verified official build #164; do not relax the host CSP, accept
// arbitrary blob scripts, fetch upstream code, or change the game executable.
import { createHash } from 'node:crypto';

export const workletName = 'ccg-verified-audio-worklet.js';
// Only the exact official engine and this private, locally compiled
// legacy candidates can provide one of the exact paired processors.
export const workletSHA = '90702d5654dbd4cd06097b282002e5cc5cbe07815c3bb3baf96a33a603a53ee6';
export const primedWorkletSHA = '1953d4b6197dcaf863e693fd303aac7dc58f9d747fea87ae236f52d3b6bb2ebc';
const ENGINES = new Map([
  ['5eafdc03f9514cc25163631747d96403b2a893285c200234dbf9508b865a9f63', {size:305828, worklet:workletSHA}],
  ['666b1df8a41b1ddae0472c58ef675e887a1e7fb0b50ffe183942e577c103d2bb', {size:411415, worklet:workletSHA}],
  ['dd8962f7473df9626de0e8afa0e3e9fee4943aeed9f750b3c80d5d5fb907e93c', {size:411415, worklet:workletSHA}],
  ['33cfaf075588893ba27c99c3544991c03a28a2e6bb844394a96a739159b402a7', {size:411415, worklet:primedWorkletSHA}],
]);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export function derivePinnedWorklet(engine) {
  const approved = Buffer.isBuffer(engine) && ENGINES.get(sha(engine));
  if (!approved || approved.size !== engine.length) {
    throw Error('Audio experiment requires exact official or pinned private #164 engine');
  }
  const source = engine.toString('utf8');
  const marker = 'processorSource:function(){';
  const start = source.indexOf(marker);
  if (start < 0 || source.indexOf(marker, start + marker.length) !== -1) {
    throw Error('Embedded audio processor source missing or ambiguous');
  }
  const body = start + 'processorSource:'.length;
  const end = source.indexOf(',available:function(){', body);
  if (end < 0) throw Error('Embedded audio processor boundary missing');
  const module = Buffer.from('(' + source.slice(body, end) + ')();');
  if (module.length !== 3288 || sha(module) !== approved.worklet) {
    throw Error('Derived AudioWorklet bytes differ from pinned processor');
  }
  return module;
}
