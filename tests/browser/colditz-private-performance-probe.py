"""Private host scheduling and geometry evidence, never guest FPS acceptance.

No screenshots, game state or input are collected. A stalled, backgrounded or
resized sample is explicitly incomplete; lack of Long Tasks API is not zero.
"""

SAMPLE = """() => new Promise(resolve => {
  const targetMs=6000, watchdogMs=8000, maxCallbacks=4096;
  const frameTimes=[];
  let observer, longTaskCount=null, longestTaskMs=null;
  let frameId=null, timeoutId=null, finished=false;
  const start=performance.now();
  let firstCallbackAt=null;
  const geometry=()=>{
    const border=document.querySelector('.emscripten_border');
    const rect=border?.getBoundingClientRect();
    const canvas=border?.querySelector('canvas') ?? document.querySelector('canvas#canvas');
    return {viewport:[innerWidth,innerHeight], scrollSize:[
      document.documentElement.scrollWidth,document.documentElement.scrollHeight],
      pixelRatio:devicePixelRatio,
      canvasRect:rect ? [rect.x,rect.y,rect.width,rect.height] : null,
      backingSize:canvas ? [canvas.width,canvas.height] : null,
      fullscreen:!!document.fullscreenElement,
      visible:document.visibilityState==='visible', focused:document.hasFocus()};
  };
  const before=geometry();
  function collect(entries) {
    for (const e of entries) {
      if (!Number.isFinite(e.duration) || e.duration<0) continue;
      longTaskCount++;
      longestTaskMs=Math.max(longestTaskMs,e.duration);
    }
  }
  function finish(reason) {
    if (finished) return;
    finished=true;
    if(frameId!==null) cancelAnimationFrame(frameId);
    if(timeoutId!==null) clearTimeout(timeoutId);
    document.removeEventListener('visibilitychange',onVisibility);
    document.removeEventListener('fullscreenchange',onFullscreen);
    window.removeEventListener('resize',onResize);
    if(observer) {
      try { collect(observer.takeRecords()); }
      catch { longTaskCount=null; longestTaskMs=null; }
      finally { observer.disconnect(); }
    }
    const after=geometry();
    const elapsed=performance.now()-start;
    const intervals=frameTimes.slice(1).map((x,i)=>x-frameTimes[i]).sort((a,b)=>a-b);
    const span=frameTimes.length>1 ? frameTimes.at(-1)-frameTimes[0] : 0;
    if (reason==='complete' &&
        (!after.visible || !after.canvasRect || after.canvasRect[2]<=0 || after.canvasRect[3]<=0 ||
         before.viewport.some((n,i)=>n!==after.viewport[i]) ||
         before.fullscreen!==after.fullscreen)) reason='geometry-or-visibility-changed';
    if(reason==='complete' && (intervals.length<1 || span<targetMs || elapsed>watchdogMs))
      reason='insufficient-frame-coverage';
    const percentile=p=>intervals.length ? intervals[Math.ceil(intervals.length*p)-1] : null;
    resolve({complete:reason==='complete', reason, durationMs:elapsed,
      observedSpanMs:span, rafCallbacks:frameTimes.length,
      rafRateHz:span>0 ? intervals.length*1000/span : null,
      firstCallbackDelayMs:firstCallbackAt===null ? null : firstCallbackAt-start,
      medianMs:percentile(.5),p95Ms:percentile(.95),
      maxMs:intervals.length ? intervals.at(-1) : null,
      gapsOver50Ms:intervals.filter(n=>n>50).length,
      longTaskSupported:longTaskCount!==null,longTasks:longTaskCount,longestTaskMs,
      before,after});
  }
  function onVisibility(){finish('visibility-changed')}
  function onFullscreen(){finish('fullscreen-changed')}
  function onResize(){finish('viewport-resized')}
  function tick(t){
    frameId=null;
    if(finished)return;
    if(!Number.isFinite(t) || (frameTimes.length && t<=frameTimes.at(-1)))
      return finish('invalid-frame-clock');
    // A rAF timestamp may precede its registration in the current frame.
    // Use frame-to-frame span, not registration-to-last, for the rate.
    if(firstCallbackAt===null) firstCallbackAt=performance.now();
    frameTimes.push(t);
    if(t-frameTimes[0]>=targetMs) return finish('complete');
    if(frameTimes.length>=maxCallbacks) return finish('sample-limit');
    frameId=requestAnimationFrame(tick);
  }
  // Fullscreen may have started during the viewport settling wait,
  // before this sampler could subscribe to fullscreenchange.
  if(before.fullscreen) return finish('fullscreen-active');
  if(!before.visible) return finish('not-visible');
  if(!before.canvasRect || before.canvasRect[2]<=0 || before.canvasRect[3]<=0)
    return finish('canvas-unavailable');
  try {
    if(PerformanceObserver.supportedEntryTypes.includes('longtask')) {
      observer=new PerformanceObserver(list=>collect(list.getEntries()));
      observer.observe({type:'longtask',buffered:false});
      longTaskCount=0;
      longestTaskMs=0;
    }
  } catch {
    observer?.disconnect();
    observer=null;
    longTaskCount=null;
    longestTaskMs=null;
  }
  document.addEventListener('visibilitychange',onVisibility);
  document.addEventListener('fullscreenchange',onFullscreen);
  window.addEventListener('resize',onResize);
  timeoutId=setTimeout(()=>finish('frame-watchdog'),watchdogMs);
  frameId=requestAnimationFrame(tick);
})"""


def sample_host_performance(page):
    """Restore the original viewport even on failure; never resize fullscreen."""
    initial = page.viewport_size
    if initial is None:
        raise ValueError("A controlled browser viewport is required for sizing measurements")
    if page.evaluate("() => !!document.fullscreenElement"):
        raise ValueError("Exit fullscreen before desktop/mobile sizing measurements")
    results = []
    try:
        for viewport in ({"width":1024,"height":768},
                         {"width":390,"height":844},
                         {"width":1024,"height":768}):
            # A new fullscreen session can begin after the preceding sample
            # finishes. Recheck immediately before every controlled resize.
            if page.evaluate("() => !!document.fullscreenElement"):
                raise ValueError("Fullscreen entered before the next sizing measurement")
            page.set_viewport_size(viewport)
            page.wait_for_timeout(1000)
            sample = page.evaluate(SAMPLE)
            sample["requestedViewport"] = viewport
            if (sample["complete"] and
                    sample["before"]["viewport"] != [viewport["width"], viewport["height"]]):
                sample["complete"] = False
                sample["reason"] = "unexpected-viewport"
            results.append(sample)
            # Do not resize a suddenly fullscreen or hidden game.
            if not sample["complete"]:
                break
    finally:
        # The browser may have entered fullscreen during a sample. Avoid
        # resizing even to the original size until the operator has exited.
        if not page.is_closed() and not page.evaluate("() => !!document.fullscreenElement"):
            page.set_viewport_size(initial)
    return results
