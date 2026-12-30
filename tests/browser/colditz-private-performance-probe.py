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
  // in the document. A removal/reparenting or presentation change may be
  // reversed within one task without changing endpoint geometry.
  const surfaceNodes=new Set(), surfaceParents=new Set();
  for(const element of [initial.canvas, initial.border]) {
    for(let node=element;node?.parentNode;node=node.parentNode) {
      surfaceNodes.add(node);
      surfaceParents.add(node.parentNode);
    }
  }
  const surfaceDetached=records=>records.some(record=>
    record.type==='childList' && Array.from(record.removedNodes).some(node=>surfaceNodes.has(node)));
  const presentationAttributes=['class','style','hidden','id'];
  const surfacePresentationChanged=records=>records.some(record=>
    record.type==='attributes' && surfaceNodes.has(record.target) &&
    presentationAttributes.includes(record.attributeName));
  const initialFullscreen=document.fullscreenElement;
  const initialVisualViewport=window.visualViewport;
  let visualListenersAttached=false;
  // Mobile pinch zoom / browser viewport panning need not change innerWidth,
  // DPR, the canvas CSS rectangle, or its backing size. Include the actual
  // observed visual viewport, not just the layout viewport. The values are
  // width, height, offsetLeft, offsetTop, pageLeft, pageTop, scale.
  const visualViewportGeometry=viewport=>{
    if(!viewport)return null;
    const values=[viewport.width,viewport.height,viewport.offsetLeft,
      viewport.offsetTop,viewport.pageLeft,viewport.pageTop,viewport.scale];
    return values.every(Number.isFinite) && values[0]>0 && values[1]>0 &&
      values[6]>0 ? values : null;
  };
  const rectFor=element=>{
    const rect=element?.getBoundingClientRect();
    return rect ? [rect.x,rect.y,rect.width,rect.height] : null;
  };
  // A positive rectangle is not proof of a visible drawing surface: opacity,
  // visibility and content-visibility can hide it without a resize. Use
  // the same native capability required by the private controller bridge.
  // Null means the observation is unavailable, not that the canvas is visible.
  const canvasVisibility=canvas=>{
    if(!canvas?.isConnected || typeof canvas.checkVisibility!=='function')return null;
    try {
      const visible=canvas.checkVisibility({checkOpacity:true,opacityProperty:true,
        checkVisibilityCSS:true,visibilityProperty:true,contentVisibilityAuto:true});
      return typeof visible==='boolean' ? visible : null;
    } catch {return null;}
  };
  // checkVisibility only covers CSS/render-box visibility. A positioned,
  // scrolled or pinch-panned canvas can have a positive rectangle and pass
  // that check while lying wholly outside the actual visual viewport.
  // Intersect the two rectangles in layout-viewport CSS coordinates.
  // Report geometric overlap only: it is not a pixel, clipping-ancestor,
  // occlusion or guest-rendering measurement.
  const viewportOverlap=(rect,viewport)=>{
    if (!rect || !viewport || !rect.every(Number.isFinite) ||
        rect[2]<=0 || rect[3]<=0) return null;
    const [x,y,w,h]=rect;
    const [vw,vh,vx,vy]=viewport;
    const width=Math.min(x+w,vx+vw)-Math.max(x,vx);
    const height=Math.min(y+h,vy+vh)-Math.max(y,vy);
    return width>0 && height>0 ? [width,height] : [0,0];
  };
  const visibilityReason=visible=>visible===false?'canvas-not-visible':'canvas-visibility-unavailable';
  const geometry=()=>{
    // A failing browser geometry read is not a stable sample. In particular,
    // an exception in an asynchronous ResizeObserver/rAF/watchdog callback
    // would otherwise escape the Promise executor and leave the manual
    // session waiting indefinitely, even after finish cancelled its watchdog.
    try {
      const {border,canvas}=findCanvas();
      const visualViewport=visualViewportGeometry(window.visualViewport);
      const canvasRect=rectFor(canvas);
      return {viewport:[innerWidth,innerHeight], scrollSize:[
        document.documentElement.scrollWidth,document.documentElement.scrollHeight],
        pixelRatio:devicePixelRatio, visualViewport,
        borderRect:rectFor(border), canvasRect,
        canvasViewportOverlap:viewportOverlap(canvasRect,visualViewport),
        backingSize:canvas ? [canvas.width,canvas.height] : null,
        canvasVisible:canvasVisibility(canvas),
        fullscreen:!!document.fullscreenElement,
        visible:document.visibilityState==='visible', focused:document.hasFocus()};
    } catch { return null; }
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
      document.fullscreenElement!==initialFullscreen || window.visualViewport!==initialVisualViewport ||
      before.pixelRatio!==after.pixelRatio ||
      ['viewport','visualViewport','scrollSize','canvasRect','borderRect','backingSize'].some(k=>!sameArray(before[k],after[k]));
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
    window.removeEventListener('scroll',onDocumentScroll);
    if(visualListenersAttached) {
      initialVisualViewport.removeEventListener('resize',onVisualResize);
      initialVisualViewport.removeEventListener('scroll',onVisualScroll);
      visualListenersAttached=false;
    }
    window.removeEventListener('blur',onFocus);
    window.removeEventListener('focus',onFocus);
    window.removeEventListener('pagehide',onPageHide);
    document.removeEventListener('freeze',onFreeze);
    // An undelivered mutation record at the last rAF still invalidates
    // a nominally complete sample.
    if(reason==='complete' && backingObserver?.takeRecords().length)
      reason='canvas-backing-changed';
    if(reason==='complete' && surfaceObserver) {
      const records=surfaceObserver.takeRecords();
      if(surfaceDetached(records))reason='canvas-surface-detached';
      else if(surfacePresentationChanged(records))reason='canvas-presentation-changed';
    }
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
    if (reason==='complete' && (!before || !after)) reason='geometry-observation-unavailable';
    if (reason==='complete' &&
        (!after.visible || before.fullscreen!==after.fullscreen ||
         before.focused!==after.focused || changedGeometry(after))) reason='geometry-or-visibility-changed';
    if(reason==='complete' && after.canvasVisible!==true)reason=visibilityReason(after.canvasVisible);
    if(reason==='complete' && !validDimensions(after.canvasViewportOverlap))
      reason='canvas-outside-visual-viewport';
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
  function onDocumentScroll(){finish('document-scrolled')}
  // Do not join the two sides of an observed viewport change even if it
  // has already returned to its initial geometry by the time of delivery.
  function onVisualResize(){finish('visual-viewport-resized')}
  function onVisualScroll(){finish('visual-viewport-scrolled')}
  function onFocus(){finish('focus-changed')}
  // A page may enter the back/forward cache or be frozen without a
  // resize/blur or visible endpoint change. Do not join samples across it.
  function onPageHide(){finish('page-hidden-by-lifecycle')}
  function onFreeze(){finish('page-frozen')}
  // Observe asynchronously, not by forcing layout in every rAF callback.
  // ResizeObserver's initial notification is normal, not an interruption.
  function onGeometry(){
    const current=geometry();
    if(!current)finish('geometry-observation-unavailable');
    else if(changedGeometry(current))finish('canvas-geometry-changed');
    else if(current.canvasVisible!==true)finish(visibilityReason(current.canvasVisible));
  }
  // A canvas backing-store resize clears its drawing surface; even a
  // same-value assignment may reset it. Treat any width/height write as an
  // interruption, including transient changes between the endpoint reads.
  function onBacking(){finish('canvas-backing-changed')}
  function onSurface(records){
    if(surfaceDetached(records))finish('canvas-surface-detached');
    else if(surfacePresentationChanged(records))finish('canvas-presentation-changed');
  }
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
  if(!before) return finish('geometry-observation-unavailable');
  if(before.fullscreen!==expectedFullscreen)
    return finish(expectedFullscreen?'fullscreen-inactive':'fullscreen-active');
  if(!before.visible) return finish('not-visible');
  if(!initial.canvas || !initial.border || !validDimensions(before.canvasRect,2) ||
     !validDimensions(before.backingSize) || !validDimensions(before.borderRect,2) ||
     !Number.isFinite(before.pixelRatio) || before.pixelRatio<=0)
    return finish('canvas-unavailable');
  if(before.canvasVisible!==true)return finish(visibilityReason(before.canvasVisible));
  if(expectedFullscreen &&
      !(initialFullscreen===initial.canvas || initialFullscreen?.contains(initial.canvas)))
    return finish('fullscreen-canvas-outside');
  if(!before.focused)
    return finish(expectedFullscreen?'fullscreen-not-focused':'windowed-not-focused');
  if(!before.visualViewport || typeof initialVisualViewport?.addEventListener!=='function' ||
      typeof initialVisualViewport?.removeEventListener!=='function')
    return finish('visual-viewport-unavailable');
  if(!validDimensions(before.canvasViewportOverlap))
    return finish('canvas-outside-visual-viewport');
  try {
    if(typeof ResizeObserver==='function' && typeof MutationObserver==='function') {
      resizeObserver=new ResizeObserver(onGeometry);
      resizeObserver.observe(initial.border);
      resizeObserver.observe(initial.canvas);
      backingObserver=new MutationObserver(onBacking);
      backingObserver.observe(initial.canvas,{attributes:true,attributeFilter:['width','height']});
      surfaceObserver=new MutationObserver(onSurface);
      // A presentation attribute write on the watched ancestry invalidates
      // this *stable* sample conservatively, even if it was harmless or
      // restored before delivery. Unrelated DOM changes are not observed.
      // No subtree scan or per-rAF forced style/layout. External stylesheet
      // changes with no observed geometry/visibility difference are outside
      // this diagnostic; this is not continuous visual/pixel evidence.
      for(const node of new Set([...surfaceParents,...surfaceNodes])) {
        const options={};
        if(surfaceParents.has(node))options.childList=true;
        if(surfaceNodes.has(node) && node.nodeType===1) {
          options.attributes=true;
          options.attributeFilter=presentationAttributes;
        }
        if(options.attributes || options.childList)surfaceObserver.observe(node,options);
      }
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
  window.addEventListener('scroll',onDocumentScroll);
  initialVisualViewport.addEventListener('resize',onVisualResize);
  initialVisualViewport.addEventListener('scroll',onVisualScroll);
  visualListenersAttached=true;
  window.addEventListener('blur',onFocus);
  window.addEventListener('focus',onFocus);
  window.addEventListener('pagehide',onPageHide);
  document.addEventListener('freeze',onFreeze);
  timeoutId=setTimeout(()=>finish('frame-watchdog'),watchdogMs);
  frameId=requestAnimationFrame(tick);
})"""


# The operator has just used the terminal, so the game may still be
# backgrounded. Observe actual browser focus before any optional resize.
WINDOWED_FOREGROUND_JS = """() => ({
  visible: document.visibilityState === 'visible',
  focused: document.hasFocus(),
  fullscreen: !!document.fullscreenElement
})"""


def windowed_foreground_reason(page):
    state = page.evaluate(WINDOWED_FOREGROUND_JS)
    if (not isinstance(state, dict) or set(state) != {"visible", "focused", "fullscreen"} or
            any(type(value) is not bool for value in state.values())):
        return "windowed-focus-observation-unavailable"
    if state["fullscreen"]:
        return "fullscreen-active"
    if not state["visible"] or not state["focused"]:
        return "windowed-focus-lost"
    return None


def sample_host_performance(page, *, require_foreground=False):
    """Restore the original viewport even on failure; never resize fullscreen."""
    initial = page.viewport_size
    if initial is None:
        raise ValueError("A controlled browser viewport is required for sizing measurements")
    if page.evaluate("() => !!document.fullscreenElement"):
        raise ValueError("Exit fullscreen before desktop/mobile sizing measurements")
    results = []
    resized = False
    try:
        for viewport in ({"width":1024,"height":768},
                         {"width":390,"height":844},
                         {"width":1024,"height":768}):
            # A new fullscreen session can begin after the preceding sample
            # finishes. Recheck immediately before every controlled resize.
            if require_foreground:
                reason = windowed_foreground_reason(page)
                if reason:
                    results.append({"complete": False, "reason": reason,
                                    "requestedViewport": viewport})
                    break
            elif page.evaluate("() => !!document.fullscreenElement"):
                raise ValueError("Fullscreen entered before the next sizing measurement")
            # A browser-side error can occur after applying the resize.
            # Mark the attempted change so restoration remains mandatory.
            resized = True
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
        if resized and not page.is_closed() and page.evaluate("() => !!document.fullscreenElement") is False:
            page.set_viewport_size(initial)
    return results


def restore_interrupted_windowed_viewport(page, initial, operator, verify_boundary):
    """Offer explicit recovery of a test resize deferred by fullscreen.

    Do not silently resize an active fullscreen surface, request fullscreen
    exit, or force focus. A receipt describes only the controlled viewport,
    not guest rendering. All browser calls remain on the owning thread.
    """
    if operator is None:
        return "operator-required"
    choice = operator("The sizing test could not restore the original windowed viewport. "
                      "Exit fullscreen normally, then press Enter here to restore it, "
                      "or type 'skip' to keep playing without restoration: ").strip()
    verify_boundary()
    if choice != "":
        return "declined"
    try:
        fullscreen = page.evaluate("() => !!document.fullscreenElement")
        if type(fullscreen) is not bool:
            return "fullscreen-observation-unavailable"
        if fullscreen:
            return "fullscreen-active"
        if page.viewport_size != initial:
            page.set_viewport_size(initial)
        # A readback of the configured size and windowed state is needed.
        # A successful resize call alone is not a restoration receipt.
        if page.evaluate("() => !!document.fullscreenElement") is not False:
            return "windowed-restoration-unconfirmed"
        return "restored" if page.viewport_size == initial else "windowed-restoration-unconfirmed"
    except Exception:
        return "windowed-restoration-unavailable"


def sample_manual_host_performance(page, verify_boundary, *, operator=None):
    """Wait for normal operator focus, then measure windowed host geometry.

    No forced focus, activation, fullscreen, guest input or visibility change.
    An optional diagnostic failure may preserve manual play, but never mask
    a separate document/transport/storage isolation failure.
    """
    import time

    def unavailable(reason):
        return {"available": False, "reason": reason, "samples": []}

    verify_boundary()
    deadline = time.monotonic() + 30
    result = None
    try:
        while True:
            reason = windowed_foreground_reason(page)
            remaining_ms = (deadline - time.monotonic()) * 1000
            if remaining_ms < 0 or (reason == "windowed-focus-lost" and remaining_ms <= 0):
                result = unavailable("windowed-focus-timeout")
                break
            if reason is None:
                break
            if reason != "windowed-focus-lost":
                result = unavailable(reason)
                break
            page.wait_for_timeout(min(100, remaining_ms))
    except Exception:
        result = unavailable("windowed-focus-observation-unavailable")
    if result is None:
        # Do not wrap this independent boundary check in the diagnostic
        # exception handler. A late failure must stop the private session.
        verify_boundary()
        initial = page.viewport_size
        # Preserve our own copy of the configured viewport before sampling.
        if initial is not None:
            initial = dict(initial)
        try:
            result = {"available": True,
                      "samples": sample_host_performance(page, require_foreground=True)}
        except Exception:
            result = unavailable("host-sample-unavailable")
        # Fullscreen can interrupt the mobile sample, leaving a narrow
        # configured viewport after normal fullscreen exit. The sampler
        # correctly refuses an immediate restoration while fullscreen;
        # offer a separate operator-approved, windowed-only restoration.
        verify_boundary()
        if initial is not None and page.viewport_size != initial:
            result["viewportRestoration"] = restore_interrupted_windowed_viewport(
                page, initial, operator, verify_boundary)
    verify_boundary()
    return result


def sample_manual_fullscreen(page, operator, verify_boundary):
    """Observe operator-driven DOM fullscreen and return to windowed mode.

    No programmatic fullscreen, resize or guest control. A real browser remains
    on the observed surface; the measurements are host scheduling only.
    """
    import time
    from playwright.sync_api import Error as BrowserError

    state_predicate = "() => !!document.fullscreenElement"
    def incomplete(reason):
        return {"complete": False, "reason": reason}

    verify_boundary()
    try:
        initial = page.evaluate(state_predicate)
    except BrowserError:
        initial = None
    if type(initial) is not bool:
        verify_boundary()
        return {"fullscreen": incomplete("fullscreen-observation-unavailable"),
                "windowed": incomplete("transition-not-observed")}
    if initial:
        # Do not close a genuine running session for a diagnostic precondition.
        # The operator can still save and play normally.
        return {"fullscreen": incomplete("already-fullscreen-at-start"),
                "windowed": incomplete("transition-not-observed")}

    def observe(expected):
        # wait_for_function uses scheduled string evaluation in the pinned
        # Playwright browser. The private runtime permits WASM, not arbitrary
        # JavaScript eval. Direct owner-thread observations work without
        # weakening CSP and keep the browser dispatcher pumping.
        deadline = time.monotonic() + 30
        observed = False
        try:
            while True:
                state = page.evaluate(state_predicate)
                remaining_ms = (deadline - time.monotonic()) * 1000
                if type(state) is not bool:
                    break
                if remaining_ms < 0:
                    break
                if state is expected:
                    observed = True
                    break
                if remaining_ms == 0:
                    break
                page.wait_for_timeout(min(100, remaining_ms))
        except BrowserError:
            state = None
        if not observed:
            verify_boundary()
            reason = ("fullscreen-observation-unavailable" if type(state) is not bool
                      else "fullscreen-entry-timeout" if expected else "fullscreen-exit-timeout")
            return incomplete(reason), False
        # Allow the ordinary browser fullscreen transition to settle, then
        # recheck state in the sample itself. Do not force focus or geometry.
        # A diagnostic browser error may be recoverable; the independent
        # boundary check must still succeed before manual play/save continues.
        try:
            page.wait_for_timeout(1000)
        except BrowserError:
            verify_boundary()
            return incomplete("fullscreen-sample-unavailable"), True
        verify_boundary()
        try:
            result = page.evaluate(SAMPLE, expected)
        except BrowserError:
            result = incomplete("fullscreen-sample-unavailable")
        verify_boundary()
        return result, True

    operator("Press Enter here, then focus the browser and use its game Fullscreen control within 30 seconds: ")
    fullscreen, entered = observe(True)
    print("Fullscreen host observation:", fullscreen, flush=True)
    if not entered:
        # A windowed endpoint without an observed fullscreen entry is not a
        # return transition. Do not run or label a second measurement as one.
        return {"fullscreen": fullscreen, "windowed": incomplete("transition-not-observed")}
    operator("Press Enter here, then focus the browser and exit fullscreen normally within 30 seconds: ")
    windowed, _ = observe(False)
    return {"fullscreen": fullscreen, "windowed": windowed}
