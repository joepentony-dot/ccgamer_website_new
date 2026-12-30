#!/usr/bin/env bash
# Compare the two gamebooks on one disposable checkout of the accepted site.
set -euo pipefail
base="$GITHUB_WORKSPACE/accepted"
candidate="$GITHUB_WORKSPACE/edition"
stage="$(mktemp -d)"
reports="$(mktemp -d)"
server=''
cleanup() {
  if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; fi
  rm -rf -- "$stage" "$reports"
}
trap cleanup EXIT
cd "$base"
# Take the current staging exclusions from the accepted Pages definition as data.
mapfile -t excludes < <(sed -n "/Stage public website only/,/Build and validate canonical game/s/^ *--exclude='\([^']*\)'.*/--exclude=\1/p" .github/workflows/deploy-github-pages-omega-stable.yml)
test "${#excludes[@]}" -ge 20
rsync -a --prune-empty-dirs "${excludes[@]}" ./ "$stage/"
test ! -e "$stage/.git"
rsync -a --delete "$stage/arcade/lost-sizzler/" "$stage/arcade/c64-dungeon-carnage/"
node scripts/normalize-public-header-shell.js --root "$stage"
route=choose-your-own-adventure
test -f "$stage/$route/index.html"
grep -q 'data-ccg-header' "$stage/$route/index.html"
printf 'Baseline staged estimate %s bytes\n' "$(du -sb "$stage"|cut -f1)"
npm install --prefix "$reports" --ignore-scripts --no-audit --no-fund lighthouse@13.5.0
python3 -m http.server 8976 --bind 127.0.0.1 --directory "$stage" >"$reports/server.log" 2>&1 &
server=$!
curl --retry 4 --retry-connrefused -fsS "http://127.0.0.1:8976/$route/" >/dev/null
measure() {
  local variant=$1 mode report
  for mode in mobile desktop; do
    local flags=()
    if [[ "$mode" == desktop ]]; then flags+=(--preset=desktop); fi
    report="$reports/$variant-$mode.json"
    "$reports/node_modules/.bin/lighthouse" "http://127.0.0.1:8976/$route/" \
      --only-categories=performance,seo,accessibility,best-practices --chrome-flags="--headless --disable-gpu" \
      --output=json --output-path="$report" --quiet "${flags[@]}"
    node - "$variant" "$mode" "$report" <<'NODE'
const [variant,mode,path]=process.argv.slice(2);
const {categories:c,audits:a,runtimeError,finalDisplayedUrl}=require(path);
if(runtimeError||!finalDisplayedUrl.endsWith('/choose-your-own-adventure/'))throw Error('invalid route');
const metrics=Object.fromEntries(['largest-contentful-paint','total-blocking-time','cumulative-layout-shift','total-byte-weight']
  .map(key=>[key,a[key].numericValue]));
const images=a['network-requests'].details.items.filter(i=>i.url.includes('/images/adventure/'));
console.log('RESULT',variant,mode,JSON.stringify(Object.fromEntries(Object.entries(c).map(([key,v])=>[key,Math.round(v.score*100)]))),
  JSON.stringify(metrics),images.map(i=>[new URL(i.url).pathname,i.statusCode]));
console.log('LCP element',a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.selector,
  a['lcp-breakdown-insight']?.details?.items?.find(i=>i.type==='node')?.selector);
console.log('Shift sources',JSON.stringify(a['layout-shifts']?.details?.items?.slice(0,3).map(i=>[i.node?.selector,i.score])));
console.log('Heavy assets',JSON.stringify(a['network-requests'].details.items.sort((a,b)=>b.transferSize-a.transferSize).slice(0,6)
  .map(i=>[new URL(i.url).pathname.slice(0,95),i.transferSize])));
console.log('A11Y',Object.keys(a).filter(k=>c.accessibility.auditRefs.some(r=>r.id===k&&r.weight>0)&&a[k].score===0));
if(variant==='edition' && (images.length!==1 || images[0].statusCode!==200 || !images[0].url.includes('/cover')))throw Error('cover loading contract');
NODE
  done
}
measure accepted
cp "$candidate/$route/index.html" "$stage/$route/"
cp "$candidate/js/ccg-choose-your-own-adventure.js" "$stage/js/"
cp "$candidate/resources/css/ccg-choose-your-own-adventure.css" "$stage/resources/css/"
rsync -a "$candidate/resources/images/adventure/" "$stage/resources/images/adventure/"
node scripts/normalize-public-header-shell.js --root "$stage"
grep -q 'data-ccg-header' "$stage/$route/index.html"
bytes="$(du -sb "$stage"|cut -f1)"
printf 'Candidate staged estimate %s bytes, headroom %s bytes before SEO, analytics and final packaging\n' "$bytes" "$((1000000000-bytes))"
measure edition
test "$bytes" -lt 1000000000
