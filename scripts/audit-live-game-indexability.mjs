#!/usr/bin/env node
import fs from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require=createRequire(import.meta.url);
const {canonicalHrefs,pageRobotsDirectives,hasMetaRefresh,extractLocs}=require("./audit-sitemap-indexability.js");
export const ORIGIN="https://www.cheekycommodoregamer.co.uk";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function robotsDecision(text,url){
  const groups=[];let group=null,hasRules=false;
  for(const raw of text.split(/\r?\n/)){
    const m=raw.split("#")[0].trim().match(/^([^:]+):\s*(.*)$/);if(!m)continue;
    const key=m[1].trim().toLowerCase(),value=m[2].trim();
    if(key==="user-agent"){if(!group||hasRules){group={agents:[],rules:[]};groups.push(group);hasRules=false;}group.agents.push(value.toLowerCase());}
    else if((key==="allow"||key==="disallow")&&group){hasRules=true;if(value)group.rules.push({allow:key==="allow",value});}
  }
  const explicit=groups.filter(g=>g.agents.includes("googlebot"));
  const chosen=explicit.length?explicit:groups.filter(g=>g.agents.includes("*"));
  const target=new URL(url).pathname+new URL(url).search;let best=null;
  for(const g of chosen)for(const r of g.rules){
    const terminal=r.value.endsWith("$"),s=terminal?r.value.slice(0,-1):r.value;
    const re=new RegExp("^"+s.split("*").map(v=>v.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&")).join(".*")+(terminal?"$":""));
    const size=s.replaceAll("*","").length;
    if(re.test(target)&&(!best||size>best.size||(size===best.size&&r.allow)))best={...r,size};
  }
  return best?.allow??true;
}
export function assess(url,status,headers,html,robots){
  const issues=[],get=k=>headers[k]||"";
  if(status!==200)issues.push("http-"+status);
  if(status>=300&&status<400)issues.push("redirect");
  if(!/^text\/html\b/i.test(get("content-type")))issues.push("non-html");
  const blocked=s=>/(?:^|[,\s:])(?:noindex|none)(?:$|[,\s])/i.test(s);
  if(blocked(get("x-robots-tag")))issues.push("x-robots-noindex");
  if(pageRobotsDirectives(html).some(d=>blocked(d.content)))issues.push("meta-noindex");
  if(hasMetaRefresh(html))issues.push("meta-refresh");
  const canon=canonicalHrefs(html);let canonical=null;
  try{if(canon.length===1&&canon[0])canonical=new URL(canon[0],url).href;}catch{}
  if(canonical!==url)issues.push("canonical-mismatch");
  const headerCanonical=[...get("link").matchAll(/<([^>]+)>\s*;[^,]*\brel\s*=\s*["']?canonical\b/gi)].map(m=>m[1]);
  if(headerCanonical.some(c=>{try{return new URL(c,url).href!==url;}catch{return true;}}))issues.push("header-canonical-mismatch");
  if(!/\bdata-ccg-prefilled=["']true["']/i.test(html)||!/<body\b[^>]*\bclass=["'][^"']*\bccg-single-ready\b/i.test(html))issues.push("missing-static-game-content");
  if(robots===null)issues.push("robots-unverified");else if(!robotsDecision(robots,url))issues.push("robots-disallow");
  return {url,status,issues,canonical,xRobots:get("x-robots-tag"),location:get("location")||null,contentType:get("content-type"),title:html.match(/<title\b[^>]*>([^<]+)<\/title>/i)?.[1]?.trim()||null};
}
export function inventory(games,sitemap,archive){
  const urls=games.map(g=>{if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(g.slug))throw Error("Invalid catalogue slug");return ORIGIN+"/games/"+g.slug+"/";});
  if(new Set(urls).size!==urls.length)throw Error("Duplicate catalogue slug");
  const locs=extractLocs(sitemap),links=new Set([...archive.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)].map(m=>{try{return new URL(m[1],ORIGIN+"/games/").href;}catch{return "";}}));
  const known=new Set(urls),inMap=new Set(locs);
  return {urls,missingSitemap:urls.filter(u=>!inMap.has(u)),extraSitemap:locs.filter(u=>!known.has(u)),duplicateSitemap:locs.length-inMap.size,missingArchive:urls.filter(u=>!links.has(u))};
}
async function get(url){
  if(new URL(url).origin!==ORIGIN)throw Error("Unexpected crawl origin");
  for(let attempt=0;attempt<2;attempt++)try{
    const r=await fetch(url,{redirect:"manual",signal:AbortSignal.timeout(12000),headers:{"User-Agent":"CCG-Owner-Indexability-Audit/1.0","Accept":"text/html,application/xml,text/plain"}});
    if(attempt===0&&[429,502,503,504].includes(r.status)){await r.body?.cancel();await sleep(2000);continue;}
    return {status:r.status,headers:Object.fromEntries(r.headers.entries()),body:await r.text()};
  }catch(e){if(attempt===1)throw e;await sleep(1000);}
}
async function main(){
  const output=process.argv[2];if(!output)throw Error("Output path required");
  const cataloguePath=process.argv[3]||fileURLToPath(new URL("../games/games.json",import.meta.url));
  const games=JSON.parse(fs.readFileSync(cataloguePath,"utf8"));
  const urls=games.map(g=>ORIGIN+"/games/"+g.slug+"/");
  const report={timestamp:new Date().toISOString(),sourceHead:process.env.GITHUB_SHA||null,catalogueBaseline:process.env.CCG_LIVE_AUDIT_BASELINE||null,origin:ORIGIN,method:"Real public GET, no redirect following; not Google index status",inventory:null,rows:[],errors:[]};
  try{
    const robots=await get(ORIGIN+"/robots.txt"),sitemap=await get(ORIGIN+"/sitemap-games.xml"),archive=await get(ORIGIN+"/games/");
    report.controls={robotsStatus:robots.status,sitemapStatus:sitemap.status,archiveStatus:archive.status};
    if(sitemap.status!==200||archive.status!==200)throw Error("Cannot establish live sitemap/archive inventory");
    report.inventory=inventory(games,sitemap.body,archive.body);delete report.inventory.urls;
    let i=0,rateLimited=false;const robotsText=robots.status===200&&/^text\/plain\b/i.test(robots.headers["content-type"]||"")&&/^\s*User-agent\s*:/im.test(robots.body)?robots.body:null;
    async function worker(){while(!rateLimited&&i<urls.length){const url=urls[i++];try{const r=await get(url);report.rows.push(assess(url,r.status,r.headers,r.body,robotsText));if(r.status===429){rateLimited=true;report.errors.push("Rate limit persisted after retry; stopped remaining requests");}}catch(e){report.rows.push({url,status:null,issues:["request-failed"],error:String(e.message||e)});}await sleep(500);}}
    await Promise.all([worker(),worker()]);report.rows.sort((a,b)=>a.url.localeCompare(b.url));
  }catch(e){report.errors.push(String(e.message||e));}
  finally{
    report.summary={expected:urls.length,checked:report.rows.length,issueRows:report.rows.filter(r=>r.issues.length).length,byIssue:{}};
    for(const row of report.rows)for(const issue of row.issues)report.summary.byIssue[issue]=(report.summary.byIssue[issue]||0)+1;
    fs.writeFileSync(output,JSON.stringify(report,null,2)+"\n");
    console.log("LIVE_GAME_INDEXABILITY_SUMMARY "+JSON.stringify({summary:report.summary,inventory:report.inventory,errors:report.errors}));
  }
  if(report.errors.length||report.rows.length!==urls.length||report.summary.issueRows||!report.inventory||report.inventory.missingSitemap.length||report.inventory.extraSitemap.length||report.inventory.duplicateSitemap||report.inventory.missingArchive.length)process.exitCode=1;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main();
