/* Detached acceptance candidate: R216 exact e7a92f4; NOT yet browser-qualified.
 * Place in arcade/lost-sizzler/tests/browser/ or set CCG_REPO_ROOT to an exact
 * checkout and run with that checkout's installed Playwright. No production
 * network, save data or source writes. The generated puzzle is never replaced.
 * The fixture places the player near a real pad and isolates unrelated combat;
 * the step itself must come from actual browser input, not a direct trigger.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const repo=path.resolve(process.env.CCG_REPO_ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../..'));
assert.ok(fs.existsSync(path.join(repo,'arcade/lost-sizzler/js/game-play.js')),'Use an exact repository checkout');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
    const filename=path.resolve(repo,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
    if(!filename.startsWith(repo+path.sep)){res.writeHead(403).end();return;}
    fs.readFile(filename,(err,data)=>{res.writeHead(err?404:200,{'content-type':mime[path.extname(filename)]||'application/octet-stream','cache-control':'no-store',connection:'close'});res.end(err?'not found':data);});
  }catch(error){res.writeHead(500).end(String(error));}
});
server.on('connection',sock=>{sockets.add(sock);sock.on('close',()=>sockets.delete(sock));});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`;
let browser;
try{
  browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--disable-background-networking','--autoplay-policy=no-user-gesture-required']});
  for(const mobile of [false,true]){
    const label=mobile?'mobile':'desktop';
    const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
    await context.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===origin||url.protocol==='data:'||url.protocol==='blob:'?route.continue():route.abort();});
    await context.addInitScript(()=>{
      localStorage.setItem('ccg-lost-sizzler-tutorial-seen-v1','true');
      localStorage.setItem('ccg-lost-sizzler-tutorial-complete-v1','true');
      // Standard Gamepad API snapshot injection; not a physical pad test.
      const pad={index:0,id:'CCG R216 acceptance virtual pad',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};
      window.__r216Pad=pad;
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    });
    const page=await context.newPage();
    const errors=[];page.on('pageerror',error=>errors.push(String(error?.stack||error)));
    page.setDefaultTimeout(45000);
    let touch;
    try{
      await page.goto(origin+(mobile?'/arcade/c64-dungeon-carnage/':'/arcade/lost-sizzler/'),{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.CCGLostSizzlerV142Bootstrap?.ready===true,null,{timeout:90000});
      await page.click('#solo-btn');
      await page.waitForFunction(()=>mode==='playing'&&Boolean(p1)&&Boolean(host)&&Boolean(world));
      const init=await page.evaluate(label=>{
        // Observe, never suppress, legitimate first-contact dossier openings.
        window.__r216DossierHistory=[];
        const originalShowNamedDossier=showNamedDossier;
        showNamedDossier=function(...args){
          const event={name:String(args[0]||''),source:String(new Error('dossier caller').stack||'').split('\n').slice(1,9).join(' | ')};
          window.__r216DossierHistory.push(event);
          return originalShowNamedDossier.apply(this,args);
        };
        beginRun({seed:'R216-TORCH-INPUT-'+label});
        run.floor=4;run.deepest=4;run.modifier=null;
        startWorld(PGR.floorSeed(run),false,true,false);
        const z=host.sequenceTorchPuzzle;
        if(!z||!Array.isArray(z.sequence)||z.sequence.length!==4)throw Error('Actual generated Floor 4 puzzle missing');
        const chest=host.chests.find(c=>c.id===z.chestId);
        if(!chest)throw Error('Generated reward chest missing');
        // Test-only protection from unrelated combat; no puzzle alteration.
        p1.health=p1.maxHealth=9999;p1.invuln=999999;p1.mana=Math.max(20,p1.mana);
        for(const e of host.enemies){e.stunMs=999999;e.hitStunMs=999999;e.moveCooldown=999999;}
        if(host.stalker){host.stalker.stunMs=999999;host.stalker.moveCooldown=999999;}
        const awards=[];window.__r216TorchAwards=awards;
        // Canonical awardXP synchronously invokes sync/updateQuests, so the
        // direct 650 must be measured before delegating to that function.
        const ledger=window.__r216RewardLedger={puzzle:[],challenge:[]};
        const originalSolve=solveSequenceTorch,originalAward=awardXP,originalQuests=updateQuests;
        let solveStart=null;
        solveSequenceTorch=function(...args){
          const prior=solveStart;solveStart=score;
          try{return originalSolve.apply(this,args)}finally{solveStart=prior}
        };
        awardXP=function(...args){
          if(args[2]==='Torch vault opened'){
            awards.push({id:args[0]?.id,amount:args[1]});
            ledger.puzzle.push({delta:solveStart===null?null:score-solveStart});
          }
          return originalAward.apply(this,args);
        };
        updateQuests=function(...args){
          const key='floor-challenge-4',had=questDone.has(key),before=score;
          const result=originalQuests.apply(this,args);
          if(!had&&questDone.has(key))ledger.challenge.push({id:key,delta:score-before});
          return result
        };
        return {floor:run.floor,seed:PGR.floorSeed(run),sequence:[...z.sequence],progress:z.progress||0,solved:!!z.solved,chest:!!chest.active,torches:z.torches.map(t=>({dir:t.dir,x:t.x,y:t.y}))};
      },label);
      assert.equal(init.floor,4);assert.equal(init.progress,0);assert.equal(init.solved,false);assert.equal(init.chest,false);
      assert.equal(new Set(init.torches.map(t=>`${t.x},${t.y}`)).size,4);
      console.log(label+' generated floor',JSON.stringify(init));
      const snapshot=()=>page.evaluate(()=>{const z=host.sequenceTorchPuzzle;return {mode:String(mode),x:p1.x,y:p1.y,progress:z.progress||0,failures:z.failures||0,solved:!!z.solved,entry:z.entryByPlayer?.[p1.id]||'',score,mana:p1.mana,chest:!!host.chests.find(c=>c.id===z.chestId)?.active,lit:z.torches.filter(t=>t.lit).map(t=>t.dir),awards:[...window.__r216TorchAwards],puzzleRewards:window.__r216RewardLedger.puzzle.map(x=>({...x})),challengeRewards:window.__r216RewardLedger.challenge.map(x=>({...x})),challengeDone:questDone.has('floor-challenge-4'),challengeCaches:host.chests.filter(c=>c.id==='r114-floor-challenge-cache-f4').map(c=>({id:c.id,active:!!c.active}))};});
      const gameplayState=({mode:ignored,...rest})=>rest;
      // Match the existing R175 first-contact acceptance contract: dismiss
      // only a real observed discovery, through the actual visible control.
      let lastDismissed=-1;
      const settleDossiers=async(stage)=>{
        await page.waitForTimeout(220);
        for(let i=0;i<8;i++){
          const discovery=await page.evaluate(()=>{
            const history=window.__r216DossierHistory||[];
            return {mode:String(mode),hidden:document.getElementById('named-dossier-panel')?.classList.contains('hidden'),index:history.length-1,source:history.at(-1)||null};
          });
          if(discovery.mode==='playing'&&discovery.hidden===true)return;
          assert.equal(discovery.mode,'dossier',stage+' unexpected blocking mode');
          assert.equal(discovery.hidden,false,stage+' dossier must really be visible');
          assert.ok(discovery.index>lastDismissed,stage+' must observe a fresh discovery');
          assert.match(discovery.source?.source||'',/openNextDiscovery/,stage+' must be a genuine first-contact discovery');
          const before=await snapshot();
          const close=page.locator('#named-dossier-close-top');
          await close.waitFor({state:'visible',timeout:5000});
          if(mobile)await close.tap();else await close.click();
          lastDismissed=discovery.index;
          await page.waitForFunction(()=>mode==='playing'&&document.getElementById('named-dossier-panel')?.classList.contains('hidden'),null,{timeout:5000});
          const after=await snapshot();
          assert.deepEqual(gameplayState(after),gameplayState(before),stage+' closing a dossier must not change the puzzle/player/reward state');
          console.log(label+' dismissed real discovery during '+stage,JSON.stringify(discovery.source));
          await page.waitForTimeout(75);
        }
        const final=await snapshot();
        assert.equal(final.mode,'playing',stage+' discovery queue did not settle');
        assert.equal(await page.evaluate(()=>document.getElementById('named-dossier-panel')?.classList.contains('hidden')),true,stage+' dossier must be closed');
      };
      await settleDossiers('generated floor');
      if(mobile){
        await page.waitForFunction(()=>window.CCGLostSizzlerV142R95MobileControls?.touchCapable?.()===true&&document.querySelector('#v104-touch-controls.active'));
        touch=await context.newCDPSession(page);
      }
      // Only fixture positioning uses direct coordinate assignment. Keep the
      // generated map, blocking decor, puzzle order, chest and enemies intact.
      // Exclude other torches, loot and active obstacles along the approach.
      const position=async(dir,distance=1)=>page.evaluate(({dir,distance})=>{
        const z=host.sequenceTorchPuzzle,t=z.torches.find(t=>t.dir===dir);
        if(!t)throw Error('Missing torch '+dir);
        const points=[[1,0],[-1,0],[0,1],[0,-1]];
        const occupied=(x,y)=>[...(host.items||[]).filter(i=>i.active),...(host.enemies||[]).filter(e=>e.alive),...(host.chests||[]).filter(c=>c.active),...(host.doors||[]),...(host.traps||[]),...(host.switches||[]),...(host.shrines||[])].some(i=>i.x===x&&i.y===y)||Boolean(host.stalker?.awake&&host.stalker.x===x&&host.stalker.y===y)||Boolean(world.exit?.x===x&&world.exit?.y===y);
        const safe=(x,y)=>W.roomAt(world,x,y)===z.roomId&&W.playerWalkable(world.map,x,y,host)&&!occupied(x,y);
        const candidate=points.find(([dx,dy])=>safe(t.x,t.y)&&Array.from({length:distance},(_,i)=>({x:t.x-dx*(i+1),y:t.y-dy*(i+1)})).every(c=>safe(c.x,c.y)&&!z.torches.some(q=>q.x===c.x&&q.y===c.y)));
        if(!candidate)throw Error('Fixture has no clear '+distance+'-tile approach to '+dir+'; inspect generated seed, do not bypass collision');
        const [dx,dy]=candidate;
        input.clear();p1.x=t.x-dx*distance;p1.y=t.y-dy*distance;p1.rx=p1.x;p1.ry=p1.y;p1.dir={x:dx,y:dy};p1.hitStunMs=0;
        reconcileSequenceTorchOccupants();
        return {dx,dy,from:[p1.x,p1.y],target:[t.x,t.y],dir,progress:z.progress||0,failures:z.failures||0};
      },{dir,distance});
      const neutral=()=>page.evaluate(()=>{const pad=window.__r216Pad;pad.axes=[0,0,0,0];for(const b of pad.buttons){b.pressed=false;b.touched=false;b.value=0;}});
      const inputStepOnce=async(approach,method,predicate)=>{
        const {dx,dy}=approach,key=dx===1?'KeyD':dx===-1?'KeyA':dy===1?'KeyS':'KeyW';
        const wait=()=>page.waitForFunction(predicate,null,{timeout:5000});
        if(method==='keyboard'){
          await page.keyboard.down(key);try{await wait();}finally{await page.keyboard.up(key);}
        }else if(method==='dash'){
          await page.keyboard.press('ShiftLeft');await wait();
        }else if(method==='dpad'||method==='analogue'){
          await page.evaluate(({dx,dy,method})=>{const pad=window.__r216Pad;if(method==='analogue')pad.axes=[dx*.9,dy*.9,0,0];else{const i=dx===1?15:dx===-1?14:dy===1?13:12;pad.buttons[i]={pressed:true,touched:true,value:1};}},{dx,dy,method});
          try{await wait();}finally{await neutral();}
        }else if(method==='touch'){
          assert.ok(touch,'Touch emulation must be active');
          const rect=await page.locator('#v104-touch-controls .v104-touch-pad').boundingBox();assert.ok(rect&&rect.width>0&&rect.height>0);
          const point={id:1,x:Math.round(rect.x+rect.width*(.5+dx*.4)),y:Math.round(rect.y+rect.height*(.5+dy*.4))};
          await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
          try{await wait();}finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
        }else throw Error('Unknown method '+method);
        await page.waitForFunction(()=>!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k=>input.has(k)),null,{timeout:3000});
      };
      const inputStep=async(approach,method,predicate)=>{
        await settleDossiers(method+' approach');
        const before=await snapshot();
        assert.deepEqual([before.x,before.y],approach.from,method+' input must begin at the chosen approach');
        try{
          await inputStepOnce(approach,method,predicate);
        }catch(error){
          // A real first-contact dossier can interrupt an input between
          // preflight and its first movement frame. Retry only an untouched
          // approach, once, after normal dismissal; never retry failed entry.
          if(error?.name!=='TimeoutError')throw error;
          const blocked=await snapshot();
          if(blocked.mode!=='dossier')throw error;
          assert.deepEqual(gameplayState(blocked),gameplayState(before),method+' interruption changed state; do not retry');
          await settleDossiers(method+' observed interruption');
          assert.deepEqual(gameplayState(await snapshot()),gameplayState(before),method+' dismissal changed state; do not retry');
          await inputStepOnce(approach,method,predicate);
        }
      };
      // Passive placement onto the first pad is not an activation. Move away
      // and use the actual device path to re-enter it below.
      await page.evaluate(dir=>{const z=host.sequenceTorchPuzzle,t=z.torches.find(t=>t.dir===dir);p1.x=t.x;p1.y=t.y;p1.rx=t.x;p1.ry=t.y;reconcileSequenceTorchOccupants();},init.sequence[0]);
      assert.equal((await snapshot()).progress,0,label+' forced occupancy must not light a torch');
      const methods=mobile?['touch','touch','touch','touch']:['keyboard','dpad','analogue','dash'];
      for(let i=0;i<4;i++){
        const method=methods[i];
        await settleDossiers(method+' before positioning');
        const before=await position(init.sequence[i],method==='dash'?2:1);
        assert.equal(before.progress,i,label+' fixture positioning cannot advance sequence');
        // Capture the expected numeric progress through a page argument rather
        // than embedding a value in evaluated source.
        const previous=await snapshot();
        await page.evaluate(n=>{window.__r216ExpectedProgress=n;},i+1);
        // V10.25 intentionally uses cooldown rather than firearm ammunition.
        // Probe the real cooldown owner with a recent timestamp, then restore
        // the fixture's timestamp before the genuine Shift input below.
        if(method==='dash'){
          const blocked=await page.evaluate(({dx,dy})=>{
            const p=p1,had=Object.prototype.hasOwnProperty.call(p,'_v125LastDashAt'),prior=p._v125LastDashAt;
            const now=performance.now(),before={x:p.x,y:p.y,mana:p.mana,progress:host.sequenceTorchPuzzle.progress,score};
            p._v125LastDashAt=now;
            try{
              const result=dashPlayer(p,{x:dx,y:dy});
              return {result,before,after:{x:p.x,y:p.y,mana:p.mana,progress:host.sequenceTorchPuzzle.progress,score},stampUnchanged:p._v125LastDashAt===now};
            }finally{if(had)p._v125LastDashAt=prior;else delete p._v125LastDashAt}
          },before);
          assert.equal(blocked.result,false,'A dash inside its cooldown must be rejected');
          assert.deepEqual(blocked.after,blocked.before,'Cooldown rejection cannot move or spend ammo or advance puzzle');
          assert.equal(blocked.stampUnchanged,true,'Rejected dash cannot reset cooldown');
          console.log('R216 cooldown rejection',JSON.stringify(blocked));
        }
        if(method==='dash')await page.evaluate(()=>{
          const p=p1,descriptor=Object.getOwnPropertyDescriptor(p,'mana');
          if(!descriptor||!('value' in descriptor)||!descriptor.writable||!descriptor.configurable)throw Error('Cannot transparently observe mana data property');
          let value=descriptor.value;
          const events=[];
          const owners=fn=>{
            const rows=[],seen=new Set();
            for(let i=0;typeof fn==='function'&&!seen.has(fn)&&i<12;i++){
              seen.add(fn);
              rows.push({name:fn.name,source:Function.prototype.toString.call(fn).slice(0,6000)});
              fn=fn.__ccgOriginal||fn.__ccgV141TutorialOriginal;
            }
            return rows;
          };
          const diagnostic={start:value,maxMana:p.maxMana,firearmUnlocked:p.firearmUnlocked,stampBefore:Number(p._v125LastDashAt||0),dash:owners(dashPlayer),move:owners(movePlayer),solve:owners(solveSequenceTorch),events};
          Object.defineProperty(p,'mana',{configurable:true,enumerable:descriptor.enumerable,get(){return value},set(next){
            if(next!==value)events.push({from:value,to:next,x:p.x,y:p.y,mode:String(mode),stack:String(new Error('mana write').stack||'')});
            value=next;
          }});
          window.__r216FinishManaTrace=()=>{
            Object.defineProperty(p,'mana',{...descriptor,value});
            return {...diagnostic,end:value,stampAfter:Number(p._v125LastDashAt||0),samePlayer:p===p1};
          };
        });
        let after,dashTrace;
        try{
          await inputStep(before,method,()=>host.sequenceTorchPuzzle.progress===window.__r216ExpectedProgress);
          after=await snapshot();
        }finally{
          if(method==='dash'){
            dashTrace=await page.evaluate(()=>window.__r216FinishManaTrace());
            console.log('R216 actual dash mana trace',JSON.stringify(dashTrace));
          }
        }
        assert.equal(after.progress,i+1,`${label} ${method} must advance exactly one step`);
        assert.equal(after.failures,previous.failures,`${label} ${method} must not trigger wrong order`);
        assert.equal(after.lit.length,i+1);
        if(i<3){assert.equal(after.solved,false);assert.equal(after.chest,false);assert.equal(after.challengeDone,false);assert.deepEqual(after.puzzleRewards,[]);assert.deepEqual(after.challengeRewards,[]);assert.deepEqual(after.challengeCaches,[]);}
        else{
          assert.equal(after.solved,true);assert.equal(after.chest,true);
          assert.deepEqual(after.puzzleRewards,[{delta:650}],'Final torch must award the canonical score once');
          assert.deepEqual(after.challengeRewards,[{id:'floor-challenge-4',delta:350}],'Blood & Flame must award its separate challenge score once');
          assert.equal(after.score-previous.score,1000,'Combined puzzle and floor challenge score must be exactly 1000');
          assert.equal(after.challengeDone,true);
          assert.deepEqual(after.challengeCaches,[{id:'r114-floor-challenge-cache-f4',active:true}],'Exactly one separate challenge reward cache must activate');
          assert.deepEqual(after.awards,[{id:'P1',amount:10}],'Canonical torch reward XP must execute exactly once');
          if(method==='dash'){
            assert.equal(previous.mana,after.mana,'V10.25 dash consumes no firearm ammunition');
            assert.equal(dashTrace.samePlayer,true);
            assert.equal(dashTrace.start,dashTrace.end,'Dash must preserve ammo throughout input');
            assert.deepEqual(dashTrace.events,[],'No hidden ammo deduction or refill');
            assert.ok(dashTrace.stampAfter>dashTrace.stampBefore,'Actual Shift dash must start its cooldown');
          }
        }
        console.log(`${label} ${method} ${i+1}/4`,JSON.stringify({before,after}));
      }
      const completed=await snapshot();
      await settleDossiers('repeat before positioning');
      const repeatApproach=await position(init.sequence[0]);
      await page.evaluate(target=>{window.__r216RepeatTarget=target;},repeatApproach.target);
      await inputStep(repeatApproach,mobile?'touch':'keyboard',()=>p1.x===window.__r216RepeatTarget[0]&&p1.y===window.__r216RepeatTarget[1]);
      const repeated=await snapshot();
      assert.equal(repeated.score,completed.score);assert.deepEqual(repeated.awards,completed.awards);
      assert.deepEqual(repeated.puzzleRewards,completed.puzzleRewards);assert.deepEqual(repeated.challengeRewards,completed.challengeRewards);assert.deepEqual(repeated.challengeCaches,completed.challengeCaches);
      assert.deepEqual(errors,[],label+' unexpected browser errors');
      console.log('PASS R216 actual generated Floor 4 '+label+' device-input sequence');
    }catch(error){
      console.error(label+' R216 failure evidence',await page.evaluate(()=>({mode:typeof mode==='undefined'?null:mode,seed:typeof run==='undefined'?null:run?.seed,player:typeof p1==='undefined'?null:{x:p1?.x,y:p1?.y},puzzle:typeof host==='undefined'?null:host?.sequenceTorchPuzzle,build:window.CCGLostSizzlerV142Bootstrap?.build,awards:window.__r216TorchAwards,rewardLedger:window.__r216RewardLedger,dossierHistory:window.__r216DossierHistory})).catch(()=>null));
      console.error('Browser errors',errors);throw error;
    }finally{
      if(touch)await touch.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]}).catch(()=>{});
      await context.close();
    }
  }
}finally{
  if(browser)await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(resolve));
}
