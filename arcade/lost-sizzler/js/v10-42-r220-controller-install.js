/* R220 actual game bindings. Ordered protected runtime only; never load in
 * isolation or before game-main and the complete R220 input migration. */
(()=>{
  'use strict';
  const runtime=window.CCGDungeonControllerRuntime;
  if(!runtime?.installGameController)throw new Error('R220 controller runtime unavailable');
  let storage;try{storage=window.localStorage}catch(_){}
  const eligible=()=>document.body?.dataset?.runActive==='true'&&Boolean(p1)&&
    (playMode==='solo'||playMode==='split')&&!document.body?.dataset?.specialMode&&!run?.specialMode;
  runtime.installGameController({window,document,input,storage,singlePlayerSettings:true,
    mode:()=>mode,player:slot=>slot===1?p2:p1,direction:slot=>slot===1?d2():d1(),
    runIdentity:()=>run,eligible,split:()=>playMode==='split'&&Boolean(p2),
    setAttackHeldInput:(p,held)=>setAttackHeldInput(p,held),
    queueAttack:(p,dir)=>{
      // Tutorial's authoritative immediate FIRE is a separate existing owner.
      const tutorial=document.body?.dataset?.tutorialActive==='true'||
        (typeof r491CourseOwnsRun==='function'&&r491CourseOwnsRun());
      const fire=window.CCGLostSizzlerV142R58AuthoritativeFireCore;
      if(tutorial&&p===p1&&typeof fire?.attackNow==='function')return fire.attackNow();
      return queueAttack(p,dir);
    },
    actions:{pause:()=>pause(),inventory:()=>toggleInventory(),dash:(p,dir)=>dashPlayer(p,dir),
      potion:p=>usePotion(p),utility:p=>useUtility(p),teleport:p=>useTeleport(p),door:p=>closeNearbyDoor(p),banish:p=>useBanishment(p)}
  });
})();
