import assert from "node:assert/strict";

// Use the movement owner for every approach tile and a held input for the threshold.
// No teleport, course mutation or completion shortcut.
export async function crossDoor(page,next,index,control="keyboard"){
  await page.waitForFunction(()=>mode==="playing"&&host?.trainingFixture?.complete&&host.r504CourseExit,null,{timeout:20000});
  assert.equal(await page.evaluate(()=>r491Course.index),index-1,"advance requires crossing");
  const dir=await page.evaluate(()=>{
    const out=host.r504CourseExit,blocked=new Set((host.hazardRooms||[]).flatMap(h=>h.cells||[]).map(q=>q.x+","+q.y));
    const key=q=>q.x+","+q.y,start={x:p1.x,y:p1.y},queue=[{...start,route:[]}],seen=new Set([key(start)]);
    let route=null;
    for(let i=0;i<queue.length;i++){
      const q=queue[i];if(q.x===out.door.x&&q.y===out.door.y){route=q.route;break}
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const n={x:q.x+dx,y:q.y+dy};
        if(seen.has(key(n))||blocked.has(key(n))||(n.x===out.x&&n.y===out.y)||!r417PlayerWalkable(world.map,n.x,n.y,host)||host.enemies.some(e=>e.alive&&e.x===n.x&&e.y===n.y))continue;
        seen.add(key(n));queue.push({...n,route:[...q.route,n]});
      }
    }
    if(!route)throw Error("no legal safe path to completed lesson doorway");
    for(const q of route){movePlayer(p1,q.x-p1.x,q.y-p1.y);if(mode!=="playing"||p1.x!==q.x||p1.y!==q.y||host.r504CourseHandoff)throw Error("door approach did not use legal movement")}
    if(p1.x!==out.door.x||p1.y!==out.door.y)throw Error("not at threshold");
    return out.direction;
  });
  const key=dir.x>0?"ArrowRight":dir.x<0?"ArrowLeft":dir.y>0?"ArrowDown":"ArrowUp";

  const arrived=()=>page.waitForFunction(id=>run?.trainingChamber===id,next,{timeout:10000});
  if(control==="touch"){
    const button=page.locator('.v104-touch-btn[data-dir="'+key.slice(5).toLowerCase()+'"]:visible');
    await button.waitFor({state:"visible"});
    const rect=await button.boundingBox();
    const client=await page.context().newCDPSession(page);
    try{
      await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]});
      await arrived();
    }finally{
      await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await client.detach();
    }
  }else if(control==="gamepad"){
    // Simulate a standard pad at the browser boundary. The installed controller
    // host must reserve the slot, observe neutral and deliver the movement.
    await page.evaluate(async()=>{
      const pad={index:0,connected:true,id:"R504 Test Controller",mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};
      Object.defineProperty(navigator,"getGamepads",{configurable:true,value:()=>[pad]});
      for(let i=0;i<6;i++)await new Promise(requestAnimationFrame);
    });
    try{
      await page.evaluate(({x,y})=>{navigator.getGamepads()[0].axes=[x,y,0,0]},dir);
      await arrived();
    }finally{await page.evaluate(()=>{delete navigator.getGamepads})}
  }else{
    assert.equal(control,"keyboard");
    await page.keyboard.down(key);
    try{await arrived()}finally{await page.keyboard.up(key)}
  }
  const expected=next==="equipment-basics"?"questdialogue":"playing";
  await page.waitForFunction(m=>mode===m,expected,{timeout:10000});
  assert.deepEqual(await page.evaluate(()=>[r491Course.index,world.r504CourseArrival?.direction,host.trainingFixture.id,Boolean(host.r504CourseExit)]),[index,dir,next,false],next+" directional handoff");
  console.log("Connected threshold PASS",next,control);
}
