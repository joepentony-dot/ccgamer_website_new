import test from "node:test";
import assert from "node:assert/strict";
import {ORIGIN,assess,inventory,robotsDecision} from "../scripts/audit-live-game-indexability.mjs";
const url=ORIGIN+"/games/test/";
const good='<html><head><title>Test</title><link href="'+url+'" rel="canonical"><meta content="index,follow" name="robots"></head><body class="ccg-single-ready"><div data-ccg-prefilled="true"></div></body></html>';
const headers={"content-type":"text/html; charset=utf-8"},robots="User-agent: *\nAllow: /\nDisallow: /admin/";
test("effective GET checks HTTP, headers and HTML crawler controls",()=>{
  assert.deepEqual(assess(url,200,headers,good,robots).issues,[]);
  for(const [status,h,html,r,issue] of [
    [302,{...headers,location:"/games/game.html"},good,robots,"redirect"],
    [200,{...headers,"x-robots-tag":"noindex, follow"},good,robots,"x-robots-noindex"],
    [200,headers,good.replace("index,follow","none"),robots,"meta-noindex"],
    [200,headers,good.replace(url,ORIGIN+"/games/game.html"),robots,"canonical-mismatch"],
    [200,{...headers,link:"<"+ORIGIN+"/games/game.html>; rel=canonical"},good,robots,"header-canonical-mismatch"],
    [200,headers,good.replace("ccg-single-ready","loader"),robots,"missing-static-game-content"],
    [200,headers,good,null,"robots-unverified"],
    [200,headers,good,"User-agent: *\nDisallow: /games/","robots-disallow"]
  ])assert.ok(assess(url,status,h,html,r).issues.includes(issue),issue);
});
test("robots group, wildcard and specificity",()=>{
  assert.equal(robotsDecision(robots,url),true);
  assert.equal(robotsDecision(robots,ORIGIN+"/admin/"),false);
  assert.equal(robotsDecision("User-agent: *\nDisallow: /\nUser-agent: Googlebot\nAllow: /games/",url),true);
  assert.equal(robotsDecision("User-agent: *\nDisallow: /games/*\nAllow: /games/test/$",url),true);
});
test("live inventory detects omissions, unexpected and duplicate entries",()=>{
  const s="<urlset><url><loc>"+url+"</loc></url><url><loc>"+url+"</loc></url><url><loc>"+ORIGIN+"/games/unknown/</loc></url></urlset>";
  const result=inventory([{slug:"test"},{slug:"another"}],s,'<a href="/games/test/">test</a>');
  assert.equal(result.missingSitemap.length,1);assert.equal(result.extraSitemap.length,1);
  assert.equal(result.duplicateSitemap,1);assert.equal(result.missingArchive.length,1);
});
