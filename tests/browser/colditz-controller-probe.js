// Private rehearsal only: translate an explicitly selected standard-mapped
// Gamepad snapshot into distinct movement and inventory keyboard controls.
// Never loaded on CCG production. No game data or network access.
(() => {
  const keys = Object.freeze({
    Numpad8: ['8',104,3], Numpad2: ['2',98,3],
    Numpad4: ['4',100,3], Numpad6: ['6',102,3], Numpad5: ['5',101,3],
    ArrowUp: ['ArrowUp',38,0], ArrowDown: ['ArrowDown',40,0],
    ArrowLeft: ['ArrowLeft',37,0], ArrowRight: ['ArrowRight',39,0],
    Space: [' ',32,0], F9: ['F9',120,0], F10: ['F10',121,0],
    F1: ['F1',112,0], F2: ['F2',113,0], F3: ['F3',114,0], F4: ['F4',115,0], F5: ['F5',116,0],
    Escape: ['Escape',27,0]
  });
  const active = new Set();
  let prisoner = null, index = null, timer = null, lastLeft = false, lastRight = false, shoulderKey = null, status = null;
  let waitingNeutral = false;
  function activeStatus() {
    return prisoner === null ? 'Controller active; select current prisoner' : 'Controller active';
  }
  function setPrisoner(value) {
    prisoner = Number.isInteger(value) && value >= 0 && value <= 3 ? value : null;
    if (prisoner === null) shoulderKey = null;
    const sync = document.querySelector('select[aria-label="Current prisoner (for shoulder cycling)"]');
    if (sync) sync.value = prisoner === null ? "" : String(prisoner);
    if (status && timer !== null && !waitingNeutral) status.textContent = activeStatus();
  }
  function emit(code, down) {
    const [key,keyCode,location] = keys[code];
    // SDL/Emscripten consumes DOM keyCode and location, not key text alone.
    const evt = new KeyboardEvent(down ? 'keydown' : 'keyup',
      {key, code, keyCode, which:keyCode, location, bubbles:true, cancelable:true, repeat:false});
    const canvas = document.querySelector('.emscripten_border canvas:not([style*="display: none"])');
    (canvas || document).dispatchEvent(evt);
  }
  function release() {
    for (const code of active) emit(code, false);
    active.clear();
    lastLeft = lastRight = false;
    shoulderKey = null;
  }
  function step(pad) {
    if (!pad || pad.mapping !== 'standard' || pad.connected === false || document.hidden || !document.hasFocus()) {
      release(); return [];
    }
    const button = n => Boolean(pad.buttons?.[n]?.pressed);
    const axis = n => Number.isFinite(pad.axes?.[n]) ? pad.axes[n] : 0;
    const desired = new Set();
    // Left stick is movement; D-pad is inventory/actions; never conflate them.
    if (axis(0) < -0.55) desired.add('Numpad4');
    if (axis(0) > 0.55) desired.add('Numpad6');
    if (axis(1) < -0.55) desired.add('Numpad8');
    if (axis(1) > 0.55) desired.add('Numpad2');
    for (const [b, code] of [[0,'Numpad5'],[1,'Space'],[2,'F10'],[3,'F9'],[8,'F5'],[9,'Escape']]) {
      if (button(b)) desired.add(code);
    }
    // Opposite D-pad buttons must never emit contradictory inventory actions.
    if (button(12) !== button(13)) desired.add(button(12) ? 'ArrowUp' : 'ArrowDown');
    if (button(14) !== button(15)) desired.add(button(14) ? 'ArrowLeft' : 'ArrowRight');
    // The original menu may load a save with a different current nation.
    // No private guest-memory inspection or guessed initial prisoner.
    if (button(9) && !active.has('Escape')) setPrisoner(null);
    const left = button(4), right = button(5);
    if (prisoner !== null && !button(9) && left !== right && !lastLeft && !lastRight) {
      setPrisoner((prisoner + (right && !lastRight ? 1 : 3)) % 4);
      shoulderKey = 'F' + (prisoner + 1);
    }
    // A conflicting chord releases any prior selection; require both buttons
    // to return to neutral before another prisoner switch can begin.
    if (left === right || button(9)) shoulderKey = null;
    if (shoulderKey) desired.add(shoulderKey);
    lastLeft = left; lastRight = right;
    for (const code of active) if (!desired.has(code)) emit(code,false);
    for (const code of desired) if (!active.has(code)) emit(code,true);
    active.clear(); for (const code of desired) active.add(code);
    return [...active];
  }
  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null; index = null; waitingNeutral = false; release();
    if (status) status.textContent = 'Controller off';
  }
  function start(selectedIndex) {
    if (!navigator.userActivation?.isActive || !Number.isInteger(selectedIndex) || selectedIndex < 0) {
      throw Error('Controller requires explicit user activation and selected index');
    }
    stop(); index = selectedIndex; waitingNeutral = true;
    if (status) status.textContent = 'Release controller buttons to start';
    timer = setInterval(() => {
      try {
        const pad = navigator.getGamepads()[index];
        if (!pad || pad.connected === false || pad.mapping !== 'standard' || document.hidden || !document.hasFocus()) { stop(); return; }
        if (waitingNeutral) {
          if (pad.buttons.some(b => b.pressed) || pad.axes.some((a,i) => i < 2 && Math.abs(a) > 0.35)) return;
          waitingNeutral = false;
          if (status) status.textContent = activeStatus();
        }
        step(pad);
      } catch { stop(); }
    }, 25);
  }
  // Stop polling on focus loss; require an explicit new activation rather than
  // reviving a previously held button when focus returns.
  addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  addEventListener('keydown', e => {
    if (e.code === 'Escape') setPrisoner(null);
    else if (/^F[1-4]$/.test(e.code)) {
      setPrisoner(Number(e.code[1]) - 1);
    }
  }, true);
  addEventListener('gamepaddisconnected', e => { if (e.gamepad.index === index) stop(); });
  function mount() {
    if (status) return;
    const container = document.getElementById('controls');
    if (!container) throw Error('Missing private runtime controls');
    const sync = document.createElement('select');
    sync.setAttribute('aria-label', 'Current prisoner (for shoulder cycling)');
    const placeholder = document.createElement('option');
    placeholder.value = ''; placeholder.textContent = 'Select current prisoner'; sync.append(placeholder);
    for (const [i,name] of ['British','French','American','Polish'].entries()) {
      const option = document.createElement('option'); option.value = String(i); option.textContent = name; sync.append(option);
    }
    sync.value = prisoner === null ? '' : String(prisoner);
    sync.addEventListener('change', () => setPrisoner(sync.value === '' ? null : Number(sync.value)));
    const enable = document.createElement('button');
    const disable = document.createElement('button');
    status = document.createElement('span');
    enable.textContent = 'Enable controller';
    disable.textContent = 'Disable controller';
    status.textContent = 'Controller off';
    status.setAttribute('role','status');
    enable.addEventListener('click', () => {
      const pads = Array.from(navigator.getGamepads?.() || []).filter(p => p?.connected && p.mapping === 'standard');
      if (pads.length !== 1) {
        stop();
        status.textContent = pads.length ? 'Connect only one standard controller' : 'No standard controller detected';
        return;
      }
      setPrisoner(sync.value === '' ? null : Number(sync.value));
      start(pads[0].index);
      enable.blur();
    });
    disable.addEventListener('click', stop);
    container.append(sync,enable,disable,status);
  }
  // Exposed only by explicit Playwright init script, never by production host.
  window.ccgPrivateController = Object.freeze({start, stop, release, step, mount});
})();
