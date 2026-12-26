"""Private host scheduling and geometry evidence, never guest FPS acceptance.

No screenshots, game state or input are collected. A stalled, backgrounded or
resized sample is explicitly incomplete; lack of Long Tasks API is not zero.
"""

SAMPLE = """(mode) => new Promise(resolve => {
  // Python Playwright supplies null for an omitted evaluation argument.
  const expectedFullscreen=mode===true;
  const targetMs=6000, watchdogMs=8000, maxCallbacks=4096;
  const frameTimes=[];
  let observer, resizeObserver, backingObserver, surfaceObserver, longTaskCount=null, longestTaskMs=null;
  let frameId=null, timeoutId=null, finished=false;
  const start=performance.now();
  let firstCallbackAt=null;
  const findCanvas=()=> {
    const border=document.querySelector('.emscripten_border');
    return {border,canvas:border?.querySelector('canvas') ?? document.querySelector('canvas#canvas')};
  };
  const initial=findCanvas();
  // Track the initial surface's actual ancestral path, not every mutation
  // in the document. A removal/reparenting may be reversed within one task
  // without changing either endpoint rectangle or delivering a resize event.
  const surfaceNodes=new Set(), surfaceParents=new Set();
  for(const element of [initial.canvas, initial.border]) {
    for(let node=element;node?.parentNode;node=node.parentNode) {
      surfaceNodes.add(node);
      surfaceParents.add(node.parentNode);
    }
  }
  const surfaceDetached=records=>records.some(record=>
    record.type==='childList' && Array.from(record.removedNodes).some(node=>surfaceNodes.has(node)));
  const initialFullscreen=document.fullscreenElement;
  const rectFor=element=>{
    const rect=element?.getBoundingClientRect();
    return rect ? [rect.x,rect.y,rect.width,rect.height] : null;
  };
  const geometry=()=>{
    const {border,canvas}=findCanvas();
    return {viewport:[innerWidth,innerHeight], scrollSize:[
      document.documentElement.scrollWidth,document.documentElement.scrollHeight],
      pixelRatio:devicePixelRatio,
      borderRect:rectFor(border), canvasRect:rectFor(canvas),
      backingSize:canvas ? [canvas.width,canvas.height] : null,
      fullscreen:!!document.fullscreenElement,
      visible:document.visibilityState==='visible', focused:document.hasFocus()};
  };
  const before=geometry();
  let geometryObserversSupported=false;
  const validDimensions=(size,offset=0)=>Array.isArray(size) &&
    size.length===offset+2 && size.every(Number.isFinite) &&
    size[offset]>0 && size[offset+1]>0;
  const sameArray=(a,b)=>a===b || (Array.isArray(a) && Array.isArray(b) &&
    a.length===b.length && a.every((value,i)=>value===b[i]));
  function changedGeometry(after) {
    const current=findCanvas();
    return current.canvas!==initial.canvas || current.border!==initial.border ||
      document.fullscreenElement!==initialFullscreen ||
      before.pixelRatio!==after.pixelRatio ||
      ['viewport','scrollSize','canvasRect','borderRect','backingSize'].some(k=>!sameArray(before[k],after[k]));
  }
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
    window.removeEventListener('blur',onFocus);
    window.removeEventListener('focus',onFocus);
    // An undelivered mutation record at the last rAF still invalidates
    // a nominally complete sample.
    if(reason==='complete' && backingObserver?.takeRecords().length)
      reason='canvas-backing-changed';
    if(reason==='complete' && surfaceObserver && surfaceDetached(surfaceObserver.takeRecords()))
      reason='canvas-surface-detached';
    resizeObserver?.disconnect();
    backingObserver?.disconnect();
    surfaceObserver?.disconnect();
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
        (!after.visible || before.fullscreen!==after.fullscreen ||
         before.focused!==after.focused || changedGeometry(after))) reason='geometry-or-visibility-changed';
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
      geometryObserversSupported,before,after});
  }
  function onVisibility(){finish('visibility-changed')}
  function onFullscreen(){finish('fullscreen-changed')}
  function onResize(){finish('viewport-resized')}
  function onFocus(){finish('focus-changed')}
  // Observe asynchronously, not by forcing layout in every rAF callback.
  // ResizeObserver's initial notification is normal, not an interruption.
  function onGeometry(){if(changedGeometry(geometry()))finish('canvas-geometry-changed')}
  // A canvas backing-store resize clears its drawing surface; even a
  // same-value assignment may reset it. Treat any width/height write as an
  // interruption, including transient changes between the endpoint reads.
  function onBacking(){finish('canvas-backing-changed')}
  function onSurface(records){if(surfaceDetached(records))finish('canvas-surface-detached')}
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
  // The ordinary controlled-size path still refuses fullscreen. A separate
  // manual diagnostic explicitly expects it and never changes viewport size.
  if(before.fullscreen!==expectedFullscreen)
    return finish(expectedFullscreen?'fullscreen-inactive':'fullscreen-active');
  if(!before.visible) return finish('not-visible');
  if(!initial.canvas || !initial.border || !validDimensions(before.canvasRect,2) ||
     !validDimensions(before.backingSize) || !validDimensions(before.borderRect,2) ||
     !Number.isFinite(before.pixelRatio) || before.pixelRatio<=0)
    return finish('canvas-unavailable');
  if(expectedFullscreen &&
      !(initialFullscreen===initial.canvas || initialFullscreen?.contains(initial.canvas)))
    return finish('fullscreen-canvas-outside');
  if(expectedFullscreen && !before.focused) return finish('fullscreen-not-focused');
  try {
    if(typeof ResizeObserver==='function' && typeof MutationObserver==='function') {
      resizeObserver=new ResizeObserver(onGeometry);
      resizeObserver.observe(initial.border);
      resizeObserver.observe(initial.canvas);
      backingObserver=new MutationObserver(onBacking);
      backingObserver.observe(initial.canvas,{attributes:true,attributeFilter:['width','height']});
      surfaceObserver=new MutationObserver(onSurface);
      for(const parent of surfaceParents) surfaceObserver.observe(parent,{childList:true});
      geometryObserversSupported=true;
    }
  } catch {
    resizeObserver?.disconnect(); backingObserver?.disconnect(); surfaceObserver?.disconnect();
    resizeObserver=backingObserver=surfaceObserver=null;
  }
  if(!geometryObserversSupported) return finish('geometry-observers-unavailable');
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
  window.addEventListener('blur',onFocus);
  window.addEventListener('focus',onFocus);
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


def sample_manual_fullscreen(page, operator, verify_boundary):
    """Observe operator-driven DOM fullscreen and return to windowed mode.

    No programmatic fullscreen, resize or guest control. A real browser remains
    on the observed surface; the measurements are host scheduling only.
    """
    from playwright.sync_api import TimeoutError as BrowserTimeout

    verify_boundary()
    if page.evaluate("() => !!document.fullscreenElement"):
        # Do not close a genuine running session for a diagnostic precondition.
        # The operator can still save and play normally.
        return {"fullscreen": {"complete": False, "reason": "already-fullscreen-at-start"},
                "windowed": {"complete": False, "reason": "transition-not-observed"}}

    def observe(expected, predicate):
        try:
            page.wait_for_function(predicate, timeout=30000, polling=100)
        except BrowserTimeout:
            verify_boundary()
            return {"complete": False, "reason": "fullscreen-entry-timeout" if expected
                    else "fullscreen-exit-timeout"}
        # Allow the ordinary browser fullscreen transition to settle, then
        # recheck state in the sample itself. Do not force focus or geometry.
        page.wait_for_timeout(1000)
        verify_boundary()
        result = page.evaluate(SAMPLE, expected)
        verify_boundary()
        return result

    operator("Press Enter here, then focus the browser and use its game Fullscreen control within 30 seconds: ")
    fullscreen = observe(True, "() => !!document.fullscreenElement")
    print("Fullscreen host observation:", fullscreen, flush=True)
    operator("Press Enter here, then focus the browser and exit fullscreen normally within 30 seconds: ")
    windowed = observe(False, "() => !document.fullscreenElement")
    return {"fullscreen": fullscreen, "windowed": windowed}
