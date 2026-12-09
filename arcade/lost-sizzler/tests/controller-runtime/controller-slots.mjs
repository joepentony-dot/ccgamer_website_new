// Detached DC-PAD slot-routing prototype. No DOM, polling or gameplay ownership.
// The caller must release source-specific held inputs on identity/context change,
// and apply the neutral-rearm gate before dispatching any mapped action.
export function padIdentity(pad) {
  if (!pad || pad.connected === false || !Number.isSafeInteger(pad.index) || pad.index < 0) return null;
  return JSON.stringify([pad.index, String(pad.id ?? ''), String(pad.mapping ?? ''), pad.axes?.length ?? 0, pad.buttons?.length ?? 0]);
}
export function createControllerSlots() {
  const slots = [null, null];
  const previous = [null, null];
  function snapshot(pads) {
    const candidates = new Map();
    const duplicates = new Set();
    for (const pad of Array.from(pads ?? [])) {
      const key = padIdentity(pad);
      if (key === null) continue;
      // Ambiguous browser snapshot: do not deliver input from that index.
      if (candidates.has(pad.index)) duplicates.add(pad.index);
      else candidates.set(pad.index, { key, pad });
    }
    for (const index of duplicates) candidates.delete(index);
    return [...candidates.values()].sort((a, b) => a.pad.index - b.pad.index);
  }
  function sample(pads, { split = false, active = true } = {}) {
    const connected = snapshot(pads);
    // Reserve identities before assigning unused slots. A disconnected slot is
    // still reserved; a different controller cannot silently inherit its player.
    for (let slot = 0; slot < slots.length; slot++) {
      if (slots[slot] !== null) continue;
      const candidate = connected.find(entry => !slots.includes(entry.key));
      if (candidate) slots[slot] = candidate.key;
    }
    const result = slots.map((key, slot) => {
      const pad = active && (slot === 0 || split) ? connected.find(entry => entry.key === key)?.pad ?? null : null;
      const current = padIdentity(pad);
      const changed = previous[slot] !== current;
      const release = previous[slot] !== null && changed;
      previous[slot] = current;
      return { slot, key, pad, changed, release };
    });
    return result;
  }
  function assign(slot, pad, { allow = false } = {}) {
    if (!allow || !Number.isInteger(slot) || slot < 0 || slot > 1) return false;
    const key = padIdentity(pad);
    if (key === null || slots[1 - slot] === key) return false;
    slots[slot] = key;
    // Keep previous identity until sample() emits the required release.
    return true;
  }
  function swap({ allow = false } = {}) {
    if (!allow) return false;
    [slots[0], slots[1]] = [slots[1], slots[0]];
    return true;
  }
  function clear({ allow = false } = {}) {
    if (!allow) return false;
    slots.fill(null);
    return true;
  }
  return { sample, assign, swap, clear, reserved: () => [...slots] };
}
