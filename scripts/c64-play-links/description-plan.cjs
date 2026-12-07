'use strict';
// Pure planning only. Actual authorised writes use the connected channel and
// preserve this exact original description as the optimistic-concurrency gate.
const origin = 'https://www.cheekycommodoregamer.co.uk';
const held = new Set(['master-of-magic', 'wonder-boy']);
// Exact existing description URLs observed in the live 452-video receipt.
// These two old URLs return 404; preserve them, rather than silently editing
// existing links. Only the exact catalogue video identity can insert the new,
// correct direct-play link beneath the retained existing game-info line.
const legacyAnchors = new Map([
  ['insects-in-space', {videoId:'rn_hzXvVYes', url:origin+'/game/insects-in-space'}],
  ['ollie-s-follies', {videoId:'V9JD67SRm8w', url:origin+'/games/ollies-follies/'}],
]);
function plan(route, title, original, knownLongBlock = null) {
  const hold = reason => ({status: 'hold', reason});
  if (held.has(route.slug)) return hold('Unresolved runtime substitution edition');
  if (route.status !== 'play' || !/^[a-z0-9][a-z0-9-]{0,100}$/.test(route.slug) || route.shortUrl !== `${origin}/play/${route.slug}/` || route.fallback !== `/games/${route.slug}/` || !/^[A-Za-z0-9_-]{11}$/.test(route.videoId || '') || !/^\/emulator\/c64\/\?game=[a-z0-9][a-z0-9-]{0,100}&amp;autoplay=1$/.test(route.target)) return hold('Unqualified route');
  if (typeof title !== 'string' || !title || /[\r\n]/.test(title) || typeof original !== 'string') return hold('Invalid source text');
  const canonical = origin + route.fallback;
  const allowed = new Set([canonical, canonical.slice(0, -1)]);
  const legacy = legacyAnchors.get(route.slug);
  if (legacy?.videoId === route.videoId) allowed.add(legacy.url);
  const anchors = (original.match(/https:\/\/www\.cheekycommodoregamer\.co\.uk\/[^\s]+/g) || []).filter(url => allowed.has(url));
  if (anchors.length !== 1) return hold('Missing or repeated canonical game URL');
  const anchor = anchors[0];
  if (original.split(anchor).length !== 2) return hold('Missing or repeated canonical game URL');
  const line = `🕹️ CLICK TO PLAY: ${title}\n${route.shortUrl}`;
  const escaped = anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = original.match(new RegExp(`(^|\\n)([^\\n]*${escaped})($|\\n)`));
  if (!match || !match[2].endsWith(anchor)) return hold('Canonical URL must end its existing line');
  const offset = match.index + match[1].length + match[2].length;
  if (original.slice(offset).startsWith('\n' + line) && original.split(route.shortUrl).length === 2) return {status: 'unchanged', description: original};
  let base = original;
  if (knownLongBlock !== null) {
    const exactBlock = '\n🕹️ Play it here – directly in your browser:\n👉 ' + origin + route.target.replace('&amp;', '&');
    if (knownLongBlock !== exactBlock || !original.slice(offset).startsWith(knownLongBlock) || original.split(knownLongBlock).length !== 2) return hold('Prior long-link block does not match retained backup plan');
    base = original.slice(0, offset) + original.slice(offset + knownLongBlock.length);
  }
  if (/https:\/\/www\.cheekycommodoregamer\.co\.uk\/(?:play\/|emulator\/c64\/\?)/.test(base)) return hold('Existing play link needs reconciliation');
  const description = base.slice(0, offset) + '\n' + line + base.slice(offset);
  if (description.length > 5000 || Buffer.byteLength(description, 'utf8') > 5000) return hold('YouTube description length budget');
  if (description.slice(0, offset) + description.slice(offset + line.length + 1) !== base) throw Error('Non-reversible insertion');
  return {status: 'ready', description};
}
module.exports = {plan};
