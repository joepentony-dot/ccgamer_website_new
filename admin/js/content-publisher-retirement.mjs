import { sameGameRecord } from './content-publisher-write-guard.mjs?v=20261220-edit-baseline';
// Reviewed retirement planning only. This module has no write, merge or
// network capability; callers must pin every catalogue to the same Git SHA.
export const RETIREMENT_SOURCES=Object.freeze({
  game:'games/games.json',
  'retro-specials':'data/retro-specials.json',
  'retro-events':'data/retro-events.json',
  'amiga-demo-music':'data/amiga-demo-music.json'
});
const SHA=/^[a-f0-9]{40}$/;
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function identity(type,slug) {
  if(!Object.hasOwn(RETIREMENT_SOURCES,type)||!SLUG.test(slug||'')||slug.length>180)throw new Error('Choose a valid content type and exact canonical slug.');
  return (type==='game'?'games':type)+'/'+slug;
}
function strings(value,visit,path='') {
  if(typeof value==='string')visit(value,path);
  else if(value&&typeof value==='object')for(const [key,item] of Object.entries(value)){
    visit(key,path);strings(item,visit,path+'/'+key);
  }
}
export function planContentRetirement({type,slug,head,datasets}) {
  if(!SHA.test(head||''))throw new Error('Retirement requires an immutable Git revision.');
  const route=identity(type,slug);
  for(const name of Object.keys(RETIREMENT_SOURCES))if(!Array.isArray(datasets?.[name]))throw new Error('Missing or invalid authoritative catalogue: '+name);
  const rows=datasets[type],matches=rows.filter(row=>String(row?.slug||'').toLowerCase()===slug);
  if(matches.length!==1||matches[0].slug!==slug||(type!=='game'&&matches[0].type!==type))throw new Error('The selected source is missing, duplicated or ambiguous.');
  const record=matches[0],videoId=type==='game'?record.videoid:record.youtubeId;
  const tokens=[slug,record.id,videoId].filter(value=>typeof value==='string'&&value.length>0);
  const needles=[...new Set([route+'/',route+'.html',...tokens, ...(typeof record.title==='string'&&record.title.length>=4?[record.title]:[])])];
  const dependencies=[];
  for(const [name,list] of Object.entries(datasets))for(const [index,row] of list.entries()){
    if(name===type&&row===record)continue;
    let dependent=false;
    strings(row,value=>{
      // Conservative substring matches may over-report dependencies;
      // never treat uncertain references as permission to delete.
      if(needles.some(token=>value.toLowerCase().includes(token.toLowerCase())))dependent=true;
    });
    if(dependent)dependencies.push({type:name,slug:row?.slug||'(unknown)',row:index+1});
  }
  return {version:1,type,slug,head,sourcePath:RETIREMENT_SOURCES[type],route:'/'+route+'/',
    routeFiles:[route+'/index.html',route+'.html'],record,needles,dependencies,
    // Assets and metadata can be shared between editions or workstreams;
    // no automatic deletion, even if catalogue references are absent.
    preserveArtwork:true,remainingRecords:rows.filter(row=>row!==record)};
}

// After an independently reviewed removal, verify absence rather than
// treating a successful deployment run or generic HTTP 200 as evidence.
export async function verifyRetirementDeployment({type,slug,expectedRecords,origin='https://www.cheekycommodoregamer.co.uk',fetcher=fetch}) {
  const route='/'+identity(type,slug)+'/';
  if(!Array.isArray(expectedRecords)||expectedRecords.some(row=>String(row?.slug||'').toLowerCase()===slug))return false;
  const fresh=async path=>fetcher(origin+path+'?retirement_check='+Date.now(),{cache:'no-store',redirect:'error'});
  try{
    const source=await fresh('/'+RETIREMENT_SOURCES[type]);
    if(!source.ok||source.redirected)return false;
    // Source catalogue parity: absence alone could hide an incorrect deployment.
    const records=await source.json();
    if(!sameGameRecord(records,expectedRecords))return false;
    for(const path of [route,route.slice(0,-1)+'.html']){
      const response=await fresh(path);
      if(response.redirected||![404,410].includes(response.status))return false;
    }
    const index=await fresh('/sitemap.xml');
    if(!index.ok||index.redirected)return false;
    const sitemap=await index.text();
    if(!/<sitemapindex\b/i.test(sitemap))return false;
    const locations=[...sitemap.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map(row=>row[1]);
    if(!locations.length||locations.length>30||new Set(locations).size!==locations.length)return false;
    const paths=locations.map(location=>{
      const url=new URL(location);
      if(url.origin!==origin||url.search||url.hash||!/^\/sitemap(?:-[a-z0-9-]+)?\.xml$/.test(url.pathname))throw new Error('Unverified sitemap');
      return url.pathname;
    });
    if(!paths.includes('/sitemap-games.xml')||!paths.includes('/sitemap-retro-videos.xml'))return false;
    for(const file of paths){
      const response=await fresh(file);if(!response.ok||response.redirected)return false;
      const xml=await response.text();if(!/<urlset\b/i.test(xml))return false;
      if(xml.includes(origin+route)||xml.includes(origin+route.slice(0,-1)+'.html'))return false;
    }
    return true;
  }catch{return false;}
}
