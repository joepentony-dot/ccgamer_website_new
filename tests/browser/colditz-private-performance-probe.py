"""Measure browser scheduling and sizing only, not guest frames per second."""
SAMPLE = """async () => {
  const times=[], tasks=[];
  let observer;
  try {
    observer=new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>e.duration)));
    observer.observe({type:'longtask',buffered:false});
  } catch {}
  const start=performance.now();
  await new Promise(resolve=>{
    function tick(t){times.push(t);if(t-start<6000)requestAnimationFrame(tick);else resolve()}
    requestAnimationFrame(tick);
  });
  observer?.disconnect();
  const d=times.slice(1).map((x,i)=>x-times[i]).sort((a,b)=>a-b);
  if (!d.length) throw Error('No browser animation-frame samples');
  const canvas=document.querySelector('.emscripten_border').getBoundingClientRect();
  return {durationMs:Math.round(times.at(-1)-times[0]),rafCallbacks:times.length,
    medianMs:d[Math.floor(d.length/2)],p95Ms:d[Math.floor(d.length*.95)],maxMs:d.at(-1),
    longTasks:tasks.length,longestTaskMs:Math.round(Math.max(0,...tasks)),
    viewport:[innerWidth,innerHeight],scrollWidth:document.documentElement.scrollWidth,
    canvas:[canvas.width,canvas.height]};
}"""


def sample_host_performance(page):
    initial = page.viewport_size
    results = []
    try:
        for viewport in ({"width":1024,"height":768},
                         {"width":390,"height":844},
                         {"width":1024,"height":768}):
            page.set_viewport_size(viewport)
            page.wait_for_timeout(1000)
            results.append(page.evaluate(SAMPLE))
    finally:
        if initial:
            page.set_viewport_size(initial)
    return results
