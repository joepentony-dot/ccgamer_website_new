// Same test before merge and after publication. Only public site files are
// downloaded. Cartridge and disk bytes stay on the runner, including on live.
import assert from "node:assert/strict";
import fs from "node:fs";
import {KEY_MAP,CHAR_MAP} from "../js/ccg-c64/core/cia.js";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {setTimeout as sleep} from "node:timers/promises";
import {documentHeaders,observeCsp,requireNoCspViolations} from "./desktop-artwork-browser-csp.mjs";


const {chromium}=createRequire(import.meta.url)(process.env.CCG_BROWSER_MODULE||"playwright");
const live=process.argv.includes("--live");
const focused=["uridium","defender","pitfall","q-bert","omega-race","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando","bomb-jack","radar-rat-race"].filter(slug=>process.argv.includes("--"+slug+"-native"));
assert.ok(focused.length<=1,"Choose only one checkout-only native replay");
const focus=focused[0]??null;
assert.ok(!(focus&&live),"Native candidate replay is checkout-only");
const sha=b=>createHash("sha256").update(b).digest("hex");
const read=path=>fs.readFileSync("."+path);
const manifest="/emulator/c64/desktop-cabinets.json";
const allRows=JSON.parse(read(manifest)).entries;
const rows=focus?allRows.filter(row=>row.slug===focus):allRows;
const verifiedSelections=focus?new Map(rows.map(row=>{
  const entry=JSON.parse(read("/emulator/c64/library.json")).entries.find(e=>e.id===row.entryId);
  assert.ok(entry?.approved&&entry.format===row.mediaFormat&&entry.sha256===row.sha256&&entry.bytes===(focus==="uridium"?82144:["arkanoid","commando","bomb-jack"].includes(focus)?90352:["pitfall","omega-race","le-mans","attack-of-the-mutant-camels","radar-rat-race"].includes(focus)?8272:16464));
  return [row.slug,entry];
})):(await import("./desktop-immersive-serving-release.mjs")).verifiedSelections;
assert.equal(rows.length,focus?1:448);
assert.equal(verifiedSelections.size,focus?1:448);
if(focus){
  for(const [name,digest] of Object.entries({
    "kernal-901227-03.bin":"83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721",
    "basic-901226-01.bin":"89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d",
    "chargen-901225-01.bin":"fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420"
  }))assert.equal(sha(read("/emulator/c64/firmware/"+name)),digest,name);
}

async function publicFile(path,expected,attempts=3,delay=3000){
  if(!live)return read(path.endsWith("/")?path+"index.html":path);
  for(let i=1;;i++){
    try{
      const response=await fetch("https://www.cheekycommodoregamer.co.uk"+path,{
        credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
      assert.equal(response.status,200,path);
      const body=Buffer.from(await response.arrayBuffer());
      if(expected)assert.equal(sha(body),expected,path);
      return body;
    }catch(error){
      if(i>=attempts)throw error;
      console.log("Waiting for publication",path,i);
      await sleep(delay);
    }
  }
}
// Wait for Pages without triggering a deployment or making repeated catalogue sweeps.
const files=new Map();
const paths=["/js/ccg-c64/artwork/mobile-cabinet.mjs","/js/ccg-c64/app.js",
  "/js/ccg-c64/coi-bootstrap.js","/js/ccg-c64/game-catalog.js",manifest,
  "/js/ccg-c64/game-actions.js",
  "/js/ccg-c64/arena/view/arena-board.mjs","/js/ccg-c64/arena/arena-board-capacity.mjs",
  "/js/ccg-c64/arena/arena-community-name.mjs",
  "/resources/css/ccg-c64-desktop-cabinets.css","/resources/css/ccg-c64-emulator.css",
  ...["desktop-cabinet","mobile-bezel-artwork","mobile-bezel-geometry","mobile-bezel-observer",
     "cabinet-scores","mobile-bezel-score-view","mobile-bezel-scores","turrican-selection"].map(n=>"/js/ccg-c64/artwork/"+n+".mjs")];
for(const path of paths)files.set(path,await publicFile(path,sha(read(path)),path===paths[0]?56:6,15000));
const pageSource=(await publicFile("/emulator/c64/")).toString();
for(const link of ['href="/resources/css/ccg-c64-emulator.css','src="/js/ccg-c64/coi-bootstrap.js']){
  const tag=read("/emulator/c64/index.html").toString().split(link)[1].split('"')[0];
  assert.ok(pageSource.includes(link+tag+'"'),"Stale cabinet entry point "+link);
}
const html=pageSource.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"");
const fit=files.get("/js/ccg-c64/app.js").toString().match(/function fitScreenToStage\(\) \{[\s\S]*?\n\}(?=\s*function applyScreenSize)/)[0];
const pending=rows.slice();
async function collect(){
  while(pending.length){
    const row=pending.shift();
    const path="/resources/images/emulator-cabinets/"+row.slug+"/overlay.webp";
    const image=await publicFile(path,row.artworkSHA256);
    assert.equal(image.byteLength,row.artworkBytes,row.slug);
    assert.equal(sha(image),row.artworkSHA256,row.slug);
    files.set(path,image);
  }
}
await Promise.all([collect(),collect(),collect()]);
console.log(live?"Published":"Checkout",rows.length,"verified WebPs and cabinet modules");

function media(entry){
  if(!entry.packed)return read(entry.url);
  const bytes=Buffer.alloc(entry.byteLength);
  const fd=fs.openSync("."+entry.packRoot+entry.packFile,"r");
  try{assert.equal(fs.readSync(fd,bytes,0,bytes.length,entry.byteOffset),bytes.length);}
  finally{fs.closeSync(fd);}
  return bytes;
}
for(const {mobile,width,height,scale,zoom} of [
  {mobile:false,width:1440,height:900,scale:1,zoom:false},
  {mobile:true,width:390,height:844,scale:1,zoom:false},
  {mobile:true,width:360,height:703,scale:2.625,zoom:true}
]){
 // Device emulation alone doesn't reproduce fractional border snapping.
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
   args:["--no-sandbox","--disable-dev-shm-usage",...(zoom?["--force-device-scale-factor="+scale]:[])]});
 try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,isMobile:mobile,hasTouch:mobile});
  const errors=[],requests=[];
  page.on("pageerror",e=>errors.push(e.message));
  await observeCsp(page);
  let gameBytes;
  await page.route("**/*",route=>{
    const url=new URL(route.request().url()),p=url.pathname;
    if(url.origin!=="http://localhost")return route.abort();
    if(p==="/")return route.fulfill({headers:documentHeaders,contentType:"text/html",body:html});
    if(p==="/selection")return route.fulfill({body:gameBytes});
    if(p.endsWith("/overlay.webp"))requests.push(p);
    if(files.has(p))return route.fulfill({body:files.get(p),contentType:p.endsWith(".css")?"text/css":
      p.endsWith(".webp")?"image/webp":p.endsWith(".json")?"application/json":"text/javascript"});
    if(/^\/(js\/ccg-c64\/core|emulator\/c64\/firmware|resources\/css)\/[a-zA-Z0-9_/-]+\.(js|bin|css)$/.test(p)&&fs.existsSync("."+p))
      return route.fulfill({path:"."+p});
    return route.abort();
  });
  await page.goto("http://localhost/");
  // The public shell is added at publication. Model its header on checkout
  // only, keeping the actual served markup untouched for live qualification.
  if(mobile&&!live)await page.evaluate(()=>{
    if(!document.querySelector("body > header[data-ccg-header]")){
      const header=document.createElement("header");
      header.className="ccg-header";
      header.setAttribute("data-ccg-header","");
      document.body.prepend(header);
    }
  });
  const header=page.locator("body > header.ccg-header[data-ccg-header]");
  const headerDisplay=()=>header.evaluate(el=>getComputedStyle(el).display);
  const initialDisplay=mobile?await headerDisplay():null;
  const navigationDisplay=()=>page.locator("body > .ccg-c64-topbar, body > .ccg-c64-site-nav")
    .evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).display));
  const initialNavigation=mobile?await navigationDisplay():null;
  if(mobile)assert.equal(initialNavigation.length,2,"expected emulator toolbar and navigation");
  await page.addScriptTag({content:'const screenStage=document.querySelector(".ccg-c64-screen-stage"),screenBezel=document.querySelector(".ccg-c64-screen-bezel"),mobilePlayActive='+mobile+';'+fit});
  await page.evaluate(async ({mobile,zoom,focus})=>{
    const stage=screenStage,cabinet=stage.closest(".ccg-c64-console");
    const controls=[...cabinet.querySelectorAll("[data-mobile-playbar],[data-mobile-game-actions],.ccg-c64-touch-controls,.ccg-c64-touch-options,.ccg-c64-mobile-keyboard,.ccg-c64-mobile-vault")];
    const boxes=()=>[screenBezel,...controls].map(el=>el.getBoundingClientRect().toJSON());
    const mod=await import("/js/ccg-c64/artwork/desktop-cabinet.mjs");
    let game,handle,before;
    if(mobile){
      document.body.classList.add("is-mobile-playing");
      cabinet.classList.add("is-mobile-playing");
      if(zoom)cabinet.classList.add("is-mobile-zoomed");
      controls[0].hidden=controls[1].hidden=false;
      fitScreenToStage();
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      await Promise.all(screenBezel.getAnimations().map(a=>a.finished));
      before=JSON.stringify(boxes());
      const {mountMobileCabinet}=await import("/js/ccg-c64/artwork/mobile-cabinet.mjs");
      handle=mountMobileCabinet({stage,screen:screenBezel,controls,current:s=>s===game});
    }
    const bytes=async url=>new Uint8Array(await (await fetch(url)).arrayBuffer());
    window.checkCabinet=async({entry,slug,slot})=>{
      const data=await bytes("/selection");
      let machine={};
      const frames=n=>{for(let i=0;i<n;i++)if(!machine.runFrame())throw Error("CPU stopped");};
      if(slot||focus){
        const {C64Machine}=await import("/js/ccg-c64/core/machine.js");
        machine=new C64Machine();
        const rom=file=>bytes("/emulator/c64/firmware/"+file+".bin");
        machine.loadROMs({kernal:await rom("kernal-901227-03"),basic:await rom("basic-901226-01"),charRom:await rom("chargen-901225-01")});
        machine.loadCartridge(data);
        if(slot)frames(240);
      }
      const defenderFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          machine.cia1.setKey(...KEY_MAP.F1,i>=350&&i<360);
          machine.cia1.setKey(...KEY_MAP.Space,i>=500&&i<510);
          let p=0xff;
          if(i>=650&&i<680)p=0xef;
          if(i>=800)p=(i%40<20?0xef:0xff)&(i%400<250?0xf7:0xfb);
          machine.joyPort1=p;machine.joyPort2=0xff;
          frames(1);
        }
      };
      const pitfallFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          machine.cia1.setKey(...KEY_MAP.F1,i>=350&&i<360);
          machine.cia1.setKey(...KEY_MAP.Space,i>=500&&i<510);
          let p=0xff;
          if(i>=650&&i<680||i>=780&&i<810)p=0xef;
          if(i>=900)p=(i%22<11?0xef:0xff)&0xf7;
          machine.joyPort1=p;machine.joyPort2=0xff;frames(1);
        }
      };
      const qbertFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          machine.cia1.setKey(...KEY_MAP.Digit1,i>=400&&i<420);
          machine.joyPort1=i>=1000&&i%35<8?(i%420<140?0xf7:i%420<280?0xfd:0xfb):0xff;
          machine.joyPort2=0xff;frames(1);
        }
      };
      const omegaFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
            machine.cia1.setKey(...KEY_MAP[key],i>=from&&i<to);
          machine.joyPort1=i>=750&&i<790||i>=920&&i<960?0xef:i>=1000?
            (i%16<8?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
          machine.joyPort2=0xff;frames(1);
        }
      };
      const uridiumFrames=async(first,last)=>{
        for(let i=first;i<=last;i++){
          machine.joyPort2=i>=700&&i<706?0xef:i<1000?0xff:(i%8<4?0xef:0xff)&(i<1320?0xf7:0xff);
          frames(1);
        }
      };
      const tapperFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
            machine.cia1.setKey(...KEY_MAP[key],i>=from&&i<to);
          machine.joyPort2=i>=750&&i<790||i>=920&&i<960?0xef:i>=1000?
            (i%24<12?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
          machine.joyPort1=0xff;frames(1);
        }
      };
      const lazarianFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
            machine.cia1.setKey(...KEY_MAP[key],i>=from&&i<to);
          machine.joyPort1=i>=750&&i<790||i>=920&&i<960?0xef:i>=1000?
            (i%24<12?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
          machine.joyPort2=0xff;frames(1);
        }
      };
      const leMansFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        machine.potConnected=true;machine.paddleX=machine.paddleY=128;
        for(let i=first;i<=last;i++){
          machine.cia1.setKey(...KEY_MAP.F1,i>=350&&i<365);
          machine.joyPort1=i>=900?0xfb:0xff;machine.joyPort2=0xff;frames(1);
        }
      };
      const congoFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          for(const [key,from,to] of [["Digit1",850,880],["KeyJ",1300,1330]])
            machine.cia1.setKey(...KEY_MAP[key],i>=from&&i<to);
          const fire=i>=1750&&i<1790||i>=1900&&i<1940;
          const direction=i%800<300?0xfe:i%800<500?0xf7:i%800<650?0xfb:0xfd;
          machine.joyPort1=0xff;
          machine.joyPort2=i>=1700?((fire||i%24<12)?0xef:0xff)&direction:0xff;
          frames(1);
        }
      };
      const bcFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
            machine.cia1.setKey(...KEY_MAP[key],i>=from&&i<to);
          machine.joyPort1=0xff;
          machine.joyPort2=i>=1000?(i%100<50?0xfe:0xff)&(i%50<25?0xef:0xff):
            i>=750&&i<790||i>=920&&i<960?0xef:0xff;
          frames(1);
        }
      };
      const arkanoidFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
            machine.cia1.setKey(...KEY_MAP[key],i>=from&&i<to);
          machine.joyPort1=i>=750&&i<790||i>=920&&i<960?0xef:i>=1000?
            (i%24<18?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
          machine.joyPort2=0xff;frames(1);
        }
      };
      const batch2=focus==="bomb-jack"||focus==="radar-rat-race";
      const commandoFrames=async(first,last)=>{
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        for(let i=first;i<=last;i++){
          for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
            machine.cia1.setKey(...KEY_MAP[key],i>=from&&i<to);
          const stick=i>=750&&i<790||i>=920&&i<960?0xef:i>=1000?
            (i%24<(batch2?12:18)?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
          machine.joyPort1=focus==="radar-rat-race"?stick:0xff;
          machine.joyPort2=focus==="radar-rat-race"?0xff:stick;
          frames(1);
        }
      };
      const nativeFrames=batch2||focus==="commando"?commandoFrames:focus==="arkanoid"?arkanoidFrames:focus==="bcs-quest-for-tires"?bcFrames:focus==="congo-bongo"?congoFrames:focus==="le-mans"?leMansFrames:["lazarian","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position"].includes(focus)?lazarianFrames:focus==="uridium"?uridiumFrames:focus==="pitfall"?pitfallFrames:focus==="q-bert"?qbertFrames:focus==="tapper"?tapperFrames:["omega-race","wizard-of-wor","gorf"].includes(focus)?omegaFrames:defenderFrames;
      const menuFrame=focus==="uridium"?560:focus==="q-bert"?399:["omega-race","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando","bomb-jack","radar-rat-race"].includes(focus)?250:400;
      if(focus)await nativeFrames(1,menuFrame);
      game={entry,bytes:data,machine,stage,isCurrent:()=>true};
      if(mobile)handle.select(game);
      else handle=await (slot?mod.mountTurricanCabinet:mod.mountDesktopCabinet)(game);
      if(!handle)throw Error("No cabinet "+slug);
      const status=()=>[...stage.querySelectorAll(".ccg-library-score,.ccg-c64-mobile-bezel-scores")];
      const panels=()=>[...stage.querySelectorAll('.ccg-c64-mobile-bezel-panel[data-cabinet="library"]')];
      if(slot){
        const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
        await new Promise(r=>setTimeout(r,750));
        if(status().length||panels().length||stage.dataset.ccgDesktopCabinet)throw Error("Premature cabinet");
        const key=KEY_MAP["Digit"+slot];
        machine.cia1.setKey(...key,true);frames(5);machine.cia1.setKey(...key,false);
        frames(slot===1?1495:595);
      }
      const limit=performance.now()+12000;
      while(mobile?panels().length!==2:stage.dataset.ccgDesktopCabinet!==slug){
        if(performance.now()>limit)throw Error("Missing "+slug);
        await new Promise(r=>requestAnimationFrame(r));
      }
      await new Promise(r=>requestAnimationFrame(r));
      while(!status().length){
        if(performance.now()>limit)throw Error("Missing verified cabinet status "+slug);
        await new Promise(r=>requestAnimationFrame(r));
      }
      const bounds=stage.getBoundingClientRect(),screen=screenBezel.getBoundingClientRect();
      const uridium=slug==="uridium",omega=slug==="omega-race",localScore=["defender","pitfall","gorf","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","pole-position","congo-bongo","commando","bomb-jack","radar-rat-race"].includes(slug);
      if(status().length!==(uridium||omega?2:1)||!status().at(-1).textContent.includes(uridium||omega?"GAME HIGH":localScore?"GAME SCORE":["q-bert","tapper","donkey-kong","bcs-quest-for-tires","arkanoid"].includes(slug)?"PLAYER 1":slug==="wizard-of-wor"?"YELLOW SCORE":"NOT TRACKED"))throw Error("Wrong score source "+slug);
      if(omega&&!status()[0].textContent.includes("GAME SCORE"))throw Error("Wrong Omega Race score source");
      const toggle=stage.querySelector(".ccg-uridium-toggle"),board=stage.querySelector(".ccg-uridium-board");
      if(uridium&&!mobile){
        if(!toggle||!board||!board.hidden||board.childElementCount||
          toggle.getAttribute("aria-expanded")!=="false"||toggle.getAttribute("aria-controls")!==board.id)
          throw Error("Uridium Top 10 must start closed");
        toggle.click();
        const deadline=performance.now()+5000;
        while(!board.querySelector(".ccg-arena-compact-status")){
          if(performance.now()>deadline)throw Error("Missing Uridium community renderer");
          await new Promise(r=>setTimeout(r,20));
        }
        if(board.hidden||toggle.getAttribute("aria-expanded")!=="true"||
          document.activeElement!==stage.querySelector("canvas")||
          board.querySelector(".ccg-arena-compact-title").textContent!=="COMMUNITY TOP 10"||
          board.querySelector(".ccg-arena-compact-status").textContent!=="SCORING CLOSED"||
          board.querySelectorAll("li").length!==10||board.ccgPublicBoard!==null||
          [...board.querySelectorAll("li")].some((li,i)=>li.textContent!=="#"+(i+1)+" ——"))
          throw Error("Uridium must show only a closed community board and return focus");
        if([board,toggle,...board.querySelectorAll("*")].some(n=>
          n.scrollWidth>n.clientWidth+1||n.scrollHeight>n.clientHeight+1))
          throw Error("Uridium Top 10 content clipped");
        const side=[...status(),board,toggle].map(node=>node.getBoundingClientRect());
        if(side.some((r,i)=>!r.height||r.left<screen.right||r.right>bounds.right+1||
          r.bottom>bounds.bottom||r.top<(i?side[i-1].bottom:bounds.top))||
          JSON.stringify(screen)!==JSON.stringify(screenBezel.getBoundingClientRect()))
          throw Error("Uridium side panel overlaps or moves game");
      }else if(toggle||board)throw Error("Unexpected Uridium board on "+slug);
      const checkBatchPoints=async(start,steps)=>{
        for(const [end,expected] of steps){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(status()[0]?.querySelector("strong")?.textContent!==expected){
            if(performance.now()>limit)throw Error(focus+" expected "+expected+" at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      };
      if(batch2){
        if(status()[0]?.querySelector("strong")?.textContent!=="—")throw Error(focus+" leaked title points");
        await checkBatchPoints(menuFrame+1,focus==="bomb-jack"?
          [[900,"0"],[950,"10"],[1500,"150"],[2250,"590"]]:[[750,"0"],[2250,"0"],[2400,"100"]]);
      }else if(focus==="uridium"){
        // The real native score owner must not confirm twice from a held PAL frame.
        const scores=()=>status().map(node=>node.querySelector("strong")?.textContent);
        if(JSON.stringify(scores())!==JSON.stringify(["—","—"]))throw Error("Uridium menu score leaked");
        let first=menuFrame+1;
        for(const [target,old,next] of [[999,["—","—"],["0","12,000"]],
          [1084,["0","12,000"],["10","12,000"]],[1164,["10","12,000"],["110","12,000"]]]){
          await uridiumFrames(first,target);
          // Wait beyond two existing 125ms sampler ticks with the native machine paused.
          await new Promise(r=>setTimeout(r,350));
          if(JSON.stringify(scores())!==JSON.stringify(old))throw Error("Uridium repeated same-frame sample confirmed at "+target);
          await uridiumFrames(target+1,target+1);
          const limit=performance.now()+3000;
          while(JSON.stringify(scores())!==JSON.stringify(next)){
            if(performance.now()>limit)throw Error("Uridium native display did not confirm after a new PAL frame "+target);
            await new Promise(r=>setTimeout(r,30));
          }
          first=target+2;
        }
      }else if(focus==="le-mans"){
        const points=()=>status()[0]?.querySelector("strong")?.textContent;
        if(points()!=="—")throw Error("Le Mans title score leaked");
        let start=menuFrame+1;
        // A distinct native score must appear on the next sample even when
        // successive race frames have different scores.
        for(const [end,expected] of [[950,"130"],[1000,"340"]]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(points()!==expected){
            if(performance.now()>limit)throw Error("Le Mans native score did not render: "+expected);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      }else if(focus==="commando"){
        const points=()=>status()[0]?.querySelector("strong")?.textContent;
        if(points()!=="—")throw Error("Commando title score leaked");
        let start=menuFrame+1;
        for(const [end,expected] of [[500,"—"],[800,"0"],[1800,"300"],[2600,"600"],[4000,"1,200"]]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(points()!==expected){
            if(performance.now()>limit)throw Error("Commando native display did not render "+expected+" at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      }else if(focus==="arkanoid"){
        const points=()=>status()[0]?.querySelector("strong")?.textContent;
        if(points()!=="—")throw Error("Arkanoid title score leaked");
        let start=menuFrame+1;
        for(const [end,expected] of [[1000,"—"],[1400,"0"],[1600,"110"],[2000,"310"],[2400,"580"],[2800,"780"],[3200,"1,000"]]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(points()!==expected){
            if(performance.now()>limit)throw Error("Arkanoid native display did not render "+expected+" at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      }else if(focus==="bcs-quest-for-tires"){
        const points=()=>status()[0]?.querySelector("strong")?.textContent;
        if(points()!=="—")throw Error("BC title score leaked");
        let start=menuFrame+1;
        for(const [end,expected] of [[700,"—"],[1000,"0"],[2600,"10"],[2700,"20"],[3200,"30"]]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(points()!==expected){
            if(performance.now()>limit)throw Error("BC native display did not render "+expected+" at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      }else if(focus==="congo-bongo"){
        const points=()=>status()[0]?.querySelector("strong")?.textContent;
        if(points()!=="—")throw Error("Congo Bongo title score leaked");
        let start=menuFrame+1;
        for(const [end,expected] of [[1250,"—"],[1500,"0"],[1750,"10"],[1850,"—"],[1900,"10"],
          [2350,"—"],[2500,"10"],[2750,"30"],[2850,"50"],[2950,"60"]]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(points()!==expected){
            if(performance.now()>limit)throw Error("Congo Bongo native display did not render "+expected+" at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      }else if(focus==="pole-position"){
        const points=()=>status()[0]?.querySelector("strong")?.textContent;
        if(points()!=="—")throw Error("Pole Position title score leaked");
        let start=menuFrame+1;
        // Preparation displays a native zero before the car has started.
        for(const [end,expected] of [[1250,"—"],[1500,"0"],[1750,"100"],[3000,"350"],[4250,"590"],[6500,"1,000"]]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(points()!==expected){
            if(performance.now()>limit)throw Error("Pole Position native display did not render "+expected+" at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      }else if(focus==="donkey-kong"){
        const points=()=>status()[0]?.querySelector("strong")?.textContent;
        if(points()!=="—")throw Error("Donkey Kong title score leaked");
        let start=menuFrame+1;
        for(const [end,expected] of [[1300,"0"],[2100,"—"],[2500,"0"],[2900,"—"],[3300,"0"],[3600,"100"]]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(points()!==expected){
            if(performance.now()>limit)throw Error("Donkey Kong native display did not render "+expected+" at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      }else if(focus==="attack-of-the-mutant-camels"){
        const points=()=>status()[0]?.querySelector("strong")?.textContent;
        if(points()!=="—")throw Error("Mutant Camels title score leaked");
        let start=menuFrame+1;
        for(const [end,expected] of [[1250,"0"],[1500,"210"],[1750,"—"],[2000,"—"],[2500,"820"],[7000,"6,800"]]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(points()!==expected){
            if(performance.now()>limit)throw Error("Mutant Camels native display did not render "+expected+" at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      }else if(focus){
        if(!status()[0].textContent.includes("—"))throw Error(focus+" menu score leaked");
        await nativeFrames(menuFrame+1,focus==="pitfall"?1200:omega?1400:focus==="wizard-of-wor"?1100:["lazarian","miner-2049er"].includes(focus)?1250:["gorf","tapper"].includes(focus)?1000:1500);
        const deadline=performance.now()+3000;
        while(status()[0]?.querySelector("strong")?.textContent!==(focus==="pitfall"?"1,900":omega?"350":focus==="tapper"?"50":focus==="miner-2049er"?"15":focus==="lazarian"?"40":["wizard-of-wor","gorf"].includes(focus)?"100":"175")){
          if(performance.now()>deadline)throw Error(focus+" actual score not rendered");
          await new Promise(r=>setTimeout(r,30));
        }
        if(omega&&status()[1]?.querySelector("strong")?.textContent!=="0")throw Error("Omega Race native high not rendered");
      }
      const verifyBatchTerminal=async()=>{
        if(focus==="bomb-jack")await checkBatchPoints(2251,[[2350,"—"],[2600,"—"]]);
        if(focus==="radar-rat-race")await checkBatchPoints(2401,[[2600,"—"],[2750,"—"],[3150,"0"]]);
      };
      const verifyArkanoidTerminal=async()=>{
        if(focus!=="arkanoid")return;
        let start=3201;
        for(const end of [3400,3600]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(status()[0]?.querySelector("strong")?.textContent!=="—"){
            if(performance.now()>limit)throw Error("Arkanoid retained score or menu leaked at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      };
      const verifyBCTerminal=async()=>{
        if(focus!=="bcs-quest-for-tires")return;
        let start=3201;
        for(const [end,expected] of [[3500,"—"],[3600,"0"],[3900,"20"]]){
          await nativeFrames(start,end);
          const limit=performance.now()+3000;
          while(status()[0]?.querySelector("strong")?.textContent!==expected){
            if(performance.now()>limit)throw Error("BC terminal/restart score mismatch at "+end);
            await new Promise(r=>setTimeout(r,30));
          }
          start=end+1;
        }
      };
      const verifyCongoTerminal=async()=>{
        if(focus!=="congo-bongo")return;
        await nativeFrames(2951,3200);
        const limit=performance.now()+3000;
        while(status()[0]?.querySelector("strong")?.textContent!=="—"){
          if(performance.now()>limit)throw Error("Congo Bongo retained terminal score leaked");
          await new Promise(r=>setTimeout(r,30));
        }
      };
      const verifyPoleTerminal=async()=>{
        if(focus!=="pole-position")return;
        await nativeFrames(6501,7250);
        const limit=performance.now()+3000;
        while(status()[0]?.querySelector("strong")?.textContent!=="—"){
          if(performance.now()>limit)throw Error("Pole Position expired timer leaked retained score");
          await new Promise(r=>setTimeout(r,30));
        }
      };
      const verifyDonkeyTerminal=async()=>{
        if(focus!=="donkey-kong")return;
        await nativeFrames(3601,4000);
        const limit=performance.now()+3000;
        while(status()[0]?.querySelector("strong")?.textContent!=="—"){
          if(performance.now()>limit)throw Error("Donkey Kong retained GAME OVER score leaked");
          await new Promise(r=>setTimeout(r,30));
        }
      };
      for(const node of status()){
        const r=node.getBoundingClientRect();
        if(!r.height||!r.width||r.left<bounds.left-1||r.right>bounds.right+1||
           r.top<bounds.top-1||r.bottom>bounds.bottom+1||
           !(r.left>=screen.right-1||r.right<=screen.left+1||r.top>=screen.bottom-1||r.bottom<=screen.top+1))
          throw Error("Score panel obscures gameplay "+slug);
      }
      if(mobile){
        if(before!==JSON.stringify(boxes()))throw Error("Moved screen or controls "+slug);
        for(const panel of panels()){
          const b=panel.getBoundingClientRect();
          if(!(b.height>0&&b.width>0&&b.top>=bounds.top&&b.bottom<=bounds.bottom&&
              (panel.dataset.mobileBezelPosition==="upper"?b.bottom<=screen.top:b.top>=screen.bottom)&&
              boxes().every(r=>!r.width||!r.height||r.bottom<=b.top||r.top>=b.bottom)&&
              getComputedStyle(panel).pointerEvents==="none"&&
              ["::before","::after"].every(side=>getComputedStyle(panel,side).backgroundImage.includes("blob:"))&&
              (panel.dataset.mobileBezelPosition!=="upper"||
                getComputedStyle(panel.querySelector(".ccg-bezel-centre")).backgroundImage.includes("blob:"))))throw Error("Portrait layout "+slug);
        }
        if(uridium||focus){
          const nodes=status(),rotationLimit=performance.now()+12000;
          cabinet.classList.remove("is-mobile-playing");
          window.dispatchEvent(new Event("resize"));
          if(!panels().every(p=>p.hidden))throw Error("Expected hidden native score panels");
          // Hold the same selection past two score ticks, then restore portrait.
          await new Promise(r=>setTimeout(r,325));
          cabinet.classList.add("is-mobile-playing");
          fitScreenToStage();
          window.dispatchEvent(new Event("resize"));
          while(panels().some(p=>p.hidden)){
            if(performance.now()>rotationLimit)throw Error("Missing restored native score slots");
            await new Promise(r=>requestAnimationFrame(r));
          }
          if(panels().length!==2||status().length!==nodes.length||nodes.some(n=>!n.isConnected))
            throw Error("Native cabinet lost verified scores while temporarily hidden");
          if(focus){
            const expected=focus==="bomb-jack"?"590":focus==="radar-rat-race"?"100":focus==="uridium"?"110":focus==="pitfall"?"1,900":omega?"350":focus==="tapper"?"50":focus==="miner-2049er"?"15":focus==="lazarian"?"40":focus==="le-mans"?"340":focus==="attack-of-the-mutant-camels"?"6,800":focus==="donkey-kong"?"100":focus==="pole-position"?"1,000":focus==="congo-bongo"?"60":focus==="bcs-quest-for-tires"?"30":focus==="arkanoid"?"1,000":focus==="commando"?"1,200":["wizard-of-wor","gorf"].includes(focus)?"100":"175";
            if(status()[0]?.querySelector("strong")?.textContent!==expected)throw Error("Native score changed on portrait restore");
            if(focus==="uridium"&&status()[1]?.querySelector("strong")?.textContent!=="12,000")throw Error("Uridium high changed on portrait restore");
          }
        }
        await verifyDonkeyTerminal();
        await verifyPoleTerminal();
        await verifyCongoTerminal();
        await verifyBCTerminal();
        await verifyBatchTerminal();
        await verifyArkanoidTerminal();
        handle.select(null);
      }else{
        if(!getComputedStyle(stage).backgroundImage.includes("blob:")||!bounds.width||
           Math.abs(screen.width-bounds.width*.52)>1||Math.abs(screen.left-bounds.left-bounds.width*.24)>1||
           Math.abs(screen.height-screen.width*272/384)>1)throw Error("Desktop layout "+slug);
        await verifyDonkeyTerminal();
        await verifyPoleTerminal();
        await verifyCongoTerminal();
        await verifyBCTerminal();
        await verifyBatchTerminal();
        await verifyArkanoidTerminal();
        if(uridium){
          const local=status().map(n=>n.textContent);
          toggle.click();
          if(!board.hidden||toggle.getAttribute("aria-expanded")!=="false"||
            status().some((n,i)=>n.textContent!==local[i]))throw Error("Closing Top 10 affected local scores");
          toggle.click();
          if(board.hidden||board.querySelectorAll("li").length!==10)throw Error("Uridium reopen failed");
        }
        handle.dispose();
      }
      if(board?.isConnected||toggle?.isConnected)throw Error("Uridium board survived disposal");
      if(status().length||panels().length||stage.dataset.ccgDesktopCabinet)throw Error("Leaked cabinet "+slug);
    };
  },{mobile,zoom,focus});
  for(const row of rows){
    const entry=verifiedSelections.get(row.slug);
    gameBytes=media(entry);
    assert.equal(sha(gameBytes),row.sha256,row.slug);
    await page.evaluate(arg=>window.checkCabinet(arg),{entry,slug:row.slug,slot:row.compilationSlot});
    assert.deepEqual(requests.splice(0),["/resources/images/emulator-cabinets/"+row.slug+"/overlay.webp"]);
    assert.deepEqual(errors,[]);
  }
  console.log(zoom?"360x703 touch portrait 2.625x zoom on":mobile?"390x844 touch portrait":"1440x900 desktop",rows.length,"verified selections, artwork and geometry");
  if(mobile){
    await page.evaluate(maps=>{window.phoneKeyMaps=maps},{KEY_MAP,CHAR_MAP});
    assert.deepEqual(await navigationDisplay(),["none","none"],"gameplay must be clear of page navigation");
    await checkKeyboardReading(page,zoom);
    await page.evaluate(()=>{
      document.body.classList.remove("is-mobile-playing");
      screenStage.closest(".ccg-c64-console").classList.remove("is-mobile-playing");
    });
    assert.equal(await headerDisplay(),initialDisplay,"restore site header on exit");
    assert.deepEqual(await navigationDisplay(),initialNavigation,"restore emulator navigation on exit");
    assert.deepEqual(errors,[]);
  }
  await requireNoCspViolations(page);
  await page.close();
 }finally{await browser.close();}
}

// Run against the same page, real keyboard builder and FIT routine as the
// cabinet checks. Record matrix transitions without booting or writing a game.
async function checkKeyboardReading(page,zoom){
  const app=files.get("/js/ccg-c64/app.js").toString();
  function part(from,to){
    const a=app.indexOf(from),b=app.indexOf(to,a);
    assert.ok(a>=0&&b>a,from);
    return app.slice(a,b);
  }
  await page.addScriptTag({content:`{
    const {KEY_MAP,CHAR_MAP}=window.phoneKeyMaps, running=true,paused=false,setup=null;
    const heldMatrixKeys=new Map(),touchFunctionKeyHolds=new Map(),pollGamepad=()=>{};
    const shiftLeftPhysical=false,shiftRightPhysical=false;
    window.phoneKeyEvents=[];
    const machine={cia1:{setKey:(c,r,down)=>window.phoneKeyEvents.push([c,r,down])}};
    ${part('const mobileKeyboardToggle =','const mobilePlayMedia =')}
    ${part('const mobileVirtualHeld =','function syncMobileZoom()')}
    ${part('mobileKeyboardToggle?.addEventListener','mobilePlayMedia?.addEventListener')}
    ${part('if (mobileKeyboardKeys) {','// The same searchable game library')}
    new ResizeObserver(fitScreenToStage).observe(screenStage);
  }`});
  // Mount the actual optional editor with an isolated storage fixture. Its
  // visibility is controlled by the running game identity, not the keyboard.
  await page.evaluate(async()=>{
    const {gameActions,mountActionEditor}=await import("/js/ccg-c64/game-actions.js");
    window.phoneActionEditor=mountActionEditor(document.querySelector(".ccg-c64-console"),
      gameActions(()=>{throw Error("isolated cabinet fixture");}),()=>{},()=>{});
    window.phoneActionEditor(null);
  });
  const editor=page.locator("[data-edit-buttons]");
  // Verify real taps and unsaved edits across rotations, including zoom.
  async function checkEditor(change){
    await editor.tap();
    const dialog=page.locator("[data-button-editor]");
    assert.equal(await dialog.evaluate(e=>e.open),true);
    assert.equal(await dialog.locator("[data-button-fields] select").count(),5);
    assert.equal(await dialog.locator("[data-button-fields] select").nth(0).inputValue(),"Space");
    assert.equal(await dialog.locator("[data-button-fields] select").nth(1).inputValue(),"KeyC");
    assert.deepEqual(await dialog.locator("[data-button-fields] input").evaluateAll(inputs=>
      inputs.map(e=>e.value)),["BOMB","CLOAK","","",""],"cancelled captions must not persist");
    if(change){
      await dialog.locator("[data-button-fields] select").nth(0).selectOption("F1");
      await dialog.locator("[data-button-fields] input").nth(0).fill("TEST");
    }
    await dialog.locator("[data-cancel]").tap();
    assert.equal(await dialog.evaluate(e=>e.open),false);
  }
  const open=page.locator("[data-mobile-keyboard-toggle]");
  const close=page.locator("[data-mobile-keyboard-close]");
  const key=page.locator('[data-c64-vkey="Enter"]');
  const measure=()=>page.evaluate(async()=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    await Promise.all(screenBezel.getAnimations().map(a=>a.finished));
    const rect=e=>e.getBoundingClientRect().toJSON();
    const kb=document.querySelector(".ccg-c64-mobile-keyboard");
    return {stage:rect(screenStage),screen:rect(screenBezel),keys:rect(kb),
      help:rect(document.querySelector('[data-play-help]')),
      pad:rect(document.querySelector(".ccg-c64-touch-controls")),
      scroll:screenStage.scrollTop,range:screenStage.scrollHeight-screenStage.clientHeight,
      clipped:[...kb.querySelectorAll("button")]
        .filter(e=>!(e.matches("[data-edit-buttons]")&&e.hidden)).filter(e=>{
        const b=rect(e),k=rect(kb);
        return b.width<1||b.height<23||b.bottom>k.bottom+1||b.left<k.left-1||b.right>k.right+1;
      }).map(e=>e.textContent)};
  });
  const before=await measure();
  await open.tap();
  assert.equal(await editor.evaluate(e=>{
    const b=e.getBoundingClientRect();
    return e.hidden&&getComputedStyle(e).display==="none"&&b.width===0&&b.height===0;
  }),true,"editor must be absent for a session without a verified library identity");
  assert.deepEqual((await measure()).clipped,[],"ordinary keyboard remains usable without editor");
  // Leave the deck without extra actions, as for JUMP-only layouts. The
  // editor must still receive taps even when .has-game-actions is absent.
  await page.evaluate(()=>window.phoneActionEditor("library:owner-crt-more-dropzone"));
  const session=await page.context().newCDPSession(page);
  for(const [w,h] of (zoom?[[360,703],[703,360]]:[[390,844],[320,568],[568,320],[844,390]])){
    await page.setViewportSize({width:w,height:h});
    const a=await measure(),s=a.stage,k=a.keys;
    assert.equal(await page.locator("body > header.ccg-header[data-ccg-header]").evaluate(el=>getComputedStyle(el).display),"none","site header above play area");
    assert.equal(await page.locator("body > .ccg-c64-topbar:visible, body > .ccg-c64-site-nav:visible").count(),
      0,"local navigation must not intercept game or keyboard taps");
    assert.ok(a.screen.width>0&&s.height>70&&k.height>100&&k.bottom<=h+1&&
      (h>w?s.bottom<=k.top+1:s.right<=k.left+1),JSON.stringify(a));
    assert.equal(a.help.height,0,'desktop hint reserved space while typing');
    if(w>h&&h<=375){
      const actions=await page.locator("[data-mobile-game-actions] button").evaluateAll(buttons=>
        buttons.map(b=>b.getBoundingClientRect().toJSON()));
      assert.equal(actions.length,4);
      assert.ok(actions.every(b=>b.height>=31&&b.width>0&&b.right<=k.left+1&&b.bottom<=s.top+1),JSON.stringify(actions));
    }
    assert.deepEqual(a.clipped,[],JSON.stringify({w,h,keys:k,clipped:a.clipped}));
    assert.equal(await editor.evaluate(e=>{
      const b=e.getBoundingClientRect();
      return !e.hidden&&b.width>=44&&b.height>=23&&e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    }),true,"visible game button editor must fit and be tappable at "+w+"×"+h);
    await checkEditor(true);
    assert.ok(await key.isVisible(),"keyboard should remain available after cancel");
    assert.ok(Math.abs(a.screen.width*272/384-a.screen.height)<2);
    assert.ok(a.screen.bottom<=s.bottom+2||a.scroll<0,"prompt within reach on open");
    if(a.range>24){
      await page.evaluate(()=>{screenStage.scrollTop=0});
      // Synchronise with the resized and reset stage before real CDP input.
      // Neither this check nor the timeout sets a negative scroll position.
      const settled=await measure();
      assert.equal(settled.scroll,0);
      assert.deepEqual(settled.stage,s);
      assert.deepEqual(settled.keys,k);
      const x=s.x+s.width/2,y=s.y+s.height*.25;
      const hit=await page.evaluate(({x,y})=>{
        const el=document.elementFromPoint(x,y);
        return {tag:el?.tagName,onStage:screenStage.contains(el),
          stageOverflow:getComputedStyle(screenStage).overflowY,
          bezelOverflow:getComputedStyle(screenBezel).overflowY,
          action:el&&getComputedStyle(el).touchAction};
      },{x,y});
      assert.ok(hit.onStage&&hit.stageOverflow==="auto"&&hit.bezelOverflow==="clip",
        JSON.stringify({w,h,hit}));
      const send=(type,dy)=>session.send("Input.dispatchTouchEvent",{type,
        touchPoints:type==="touchEnd"?[]:[{x,y:y+dy,id:1}]});
      await send("touchStart",0);
      for(let n=1;n<=8;n++){await send("touchMove",n*s.height*.055);await sleep(20)}
      await send("touchEnd",0);
      try{
        await page.waitForFunction(()=>screenStage.scrollTop < -1,null,{timeout:2500});
      }catch(error){
        console.error("Keyboard pan failed",JSON.stringify({w,h,hit,settled,after:await measure()}));
        throw error;
      }
      const b=await measure();
      assert.deepEqual(b.keys,k,"typing panel moved");
      assert.ok(b.screen.top<=s.bottom&&b.screen.bottom>=s.top);
      await page.evaluate(()=>{screenStage.scrollTop=0});
    }
    await page.evaluate(()=>{window.phoneKeyEvents=[]});
    await key.tap();
    await page.waitForFunction(()=>window.phoneKeyEvents.some(e=>!e[2]));
    assert.deepEqual(await page.evaluate(()=>window.phoneKeyEvents),[[...KEY_MAP.Enter,true],[...KEY_MAP.Enter,false]]);
    console.log("Keyboard reading, matrix RETURN and screen travel",w,h,a.range);
  }
  await page.setViewportSize({width:zoom?360:390,height:zoom?703:844});
  // Reopen once more to check that the last landscape edit was discarded.
  await checkEditor(false);
  await page.evaluate(()=>window.phoneActionEditor(null));
  await close.tap();
  const after=await measure();
  assert.deepEqual(after.screen,before.screen);
  assert.deepEqual(after.pad,before.pad);
  assert.deepEqual(after.help,before.help);
  assert.equal(after.scroll,0);
  await session.detach();
}
