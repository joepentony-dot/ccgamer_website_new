// Exact library identities only. JUMP uses the existing joystick UP button.
// The other choices are individual, unshifted C64 matrix keys.
export const actionKeys = new Map([
  ["Jump", "Jump (up)"], ["Space", "Space"], ["Enter", "Return"],
  ...["F1", "F3", "F5", "F7"].map(code => [code, code]),
  ["ShiftLeft", "L Shift"], ["ShiftRight", "R Shift"], ["ControlLeft", "Ctrl"], ["F10", "C="],
  ["F9", "Stop"], ["F11", "Home"], ["Backspace", "Del"],
  ["ArrowDown", "Down"], ["ArrowRight", "Right"],
  ...Array.from("0123456789", digit => ["Digit" + digit, digit]),
  ...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", letter => ["Key" + letter, letter]),
]);
export const slotCount = 5;
const action = (code, label, description, warning = false) => ({ code, label, description, warning });
const jump = action("Jump", "JUMP", "Jump");
const grenade = action("Space", "GRENADE", "Throw grenade", true);
const weapon = action("Space", "WEAPON", "Change weapon");
// The same publisher used different keys, ports and even start menus across
// cartridges. Match the exact library entry, never a title or a sequel.
const start = action("F1", "START", "Open options or start play");
const players = action("F3", "PLAYERS", "Choose one or two players");
const level = action("F5", "LEVEL", "Select difficulty");
const stop = action("F9", "PAUSE", "Pause with RUN/STOP");
const arcade = [
  ["defender", [action("Space", "BOMB", "Detonate smart bomb", true), start,
    action("F3", "LEVEL", "Select difficulty"), action("F5", "PLAYERS", "Choose player count")]],
  ["donkey-kong", [start, players, level]],
  ["dig-dug", [start, players, level, action("Space", "PAUSE", "Pause or resume")]],
  ["pac-man", [start, players, level]],
  ["centipede", [start, players]],
  ["galaxian", [start, players, level, action("Space", "PAUSE", "Pause or resume")]],
  ["pole-position", [start, action("F3", "LAPS", "Set lap count"), action("F5", "TRACK", "Choose track")]],
  ["moon-patrol", [jump, start, players, action("Space", "PAUSE", "Pause and use fire to resume")]],
  ["gyruss", [start, action("F5", "PLAYERS", "Choose player count")]],
  ["pitfall", [start]],
  ["h-e-r-o", [start, action("F3", "LEVEL", "Choose starting level")]],
  ["river-raid", [action("F1", "OPTIONS", "Open options"), action("F3", "SELECT", "Select option")]],
  ["international-soccer", [action("F5", "CPU", "Select computer opponent and strength"),
    action("F1", "LEFT", "Change left kit colour"), action("F3", "RIGHT", "Change right kit colour")]],
  ["gorf", []],
  ["frogger", []],
  ["wizard-of-wor", [stop]],
  ["choplifter", [stop]],
];

const thrust = "library:owner-crt-more-thrust";
const spy = "library:owner-crt-spy-hunter";
const pinball = "library:owner-crt-more-davids-midnight-magic";
const drivingKeys = Object.freeze([
  [1, "KeyI"], [2, "KeyK"], [4, "KeyJ"], [8, "KeyL"], [16, "KeyA"],
]);
const pinballKeys = Object.freeze([
  [1, "F5"], [2, "F7"], [4, "F10"], [8, "ShiftRight"], [16, "ShiftRight"],
]);
const flightKeys = Object.freeze([
  [1, "ShiftLeft"], [2, "Space"], [4, "KeyA"], [8, "KeyS"], [16, "Enter"],
]);

// Only translate the on-screen pad. A diagonal holds two independent keys.
export function padKeys(gameKey) {
  if (gameKey === spy) return drivingKeys;
  if (gameKey === pinball) return pinballKeys;
  return gameKey === thrust ? flightKeys : null;
}

export function padLabel(gameKey) {
  if (gameKey === spy) return "Choose KEY, then steer left or right, up to accelerate, down to slow down";
  if (gameKey === pinball) return "Left and right flippers, up or down to change launch power";
  if (gameKey === thrust) return "Rotate left or right, up to thrust, down for Space to start or shield";
  return "Eight-way touch joystick; slide to change direction";
}

const choosePlayers = [action("Digit1", "1P", "Start one player"), action("Digit2", "2P", "Start two players")];
const presets = new Map([
  [spy, [action("KeyZ", "REAR", "Fire rear weapon in keyboard mode"),
    action("KeyK", "KEY", "Select keyboard controls, then brake"),
    action("KeyN", "NOVICE", "Select novice"), action("KeyE", "EXPERT", "Select expert"),
    action("Space", "SPACE", "Skip the opening animation")]],
  [pinball, [
    action("F10", "LEFT", "Left flipper"), action("Space", "NUDGE", "Nudge table", true),
    action("KeyZ", "MAG L", "Left magnet"), action("KeyM", "MAG R", "Right magnet"),
    action("F1", "PLAYERS", "Change player count"),
  ]],
  ["library:owner-crt-ms-pac-man", [start, players, level]],
  ["library:owner-crt-jungle-hunt", [start, players, level]],
  ["library:owner-crt-battlezone", [start]],
  ["library:owner-crt-popeye", choosePlayers],
  ["library:owner-crt-q-bert", choosePlayers],
  ["library:owner-crt-radar-rat-race", [start, action("KeyS", "SCREEN", "Release star screen")]],
  ["library:owner-crt-jupiter-lander", []],
  ["library:owner-crt-gateway-to-apshai", [
    action("F3", "ITEM", "Cycle inventory"), action("F5", "ACTION", "Cycle actions"),
    action("F7", "FIGHT", "Return to combat mode"),
  ]],
  ["library:owner-crt-beamrider", [action("F1", "REPLAY", "Play again after game ends"), stop]],
  ["library:owner-crt-star-trek", [start, action("F7", "PAUSE", "Pause or resume")]],
  ["library:owner-crt-star-wars", [action("Space", "START", "Start or fire"), stop]],
  ["library:owner-crt-tapper", [
    action("KeyJ", "STICK", "Choose joystick"), action("Digit1", "1P", "Select one player"),
    action("Digit2", "2P", "Select two players"), action("KeyA", "ARCADE", "Select arcade difficulty"),
    action("KeyE", "EXPERT", "Select expert difficulty"),
  ]],
  ["library:owner-crt-more-uridium-14770873b1ee", [
    action("F1", "SOLO", "Select one player"), action("F3", "2P", "Two players with two joysticks"),
    action("F7", "COLOUR", "Change colour mode"),
  ]],
  ["library:owner-crt-more-head-over-heels", [
    action("F10", "SELECT", "Choose joystick or play, then jump and carry together"),
    action("ArrowDown", "NEXT", "Move menu cursor"),
    action("F5", "SWAP", "Switch Head and Heels"), action("F3", "CARRY", "Pick up or drop"),
    action("ShiftLeft", "SHOOT", "Fire doughnut"),
  ]],
  ["library:owner-crt-more-arkanoid", [
    action("KeyJ", "STICK", "Choose joystick"), action("Digit1", "1P", "One player"),
    action("Digit2", "2P", "Two players"),
  ]],
  ["library:owner-crt-more-jumpman-junior", [
    ...[1, 2, 3, 4, 5].map(n => action("Digit" + n, String(n), n < 5 ? "Players or speed " + n : "Speed 5")),
  ]],
  ["library:owner-crt-more-xevious", [start, players, level]],
  ["library:owner-crt-more-cauldron", []],
  [thrust, [
    action("Space", "SHIELD", "Start, shield, refuel or tow"),
    action("ShiftLeft", "THRUST", "Fire thruster"),
    action("F5", "PAUSE", "Pause game"), action("F7", "RESUME", "Resume game"),
  ]],
  ["library:owner-crt-robotron-2084", [
    start, players, level, action("F7", "STICKS", "Set joystick count"),
  ]],
  ["library:owner-crt-more-bruce-lee", [
    jump, action("F7", "START", "Start game"), players,
    action("F5", "FOE", "Choose computer or human opponent"), action("Space", "PAUSE", "Pause play"),
  ]],
  ["library:owner-crt-more-fort-apocalypse", [
    action("F3", "SELECT", "Select option"), action("F5", "CHANGE", "Change option"),
    action("F7", "START", "Start or restart", true),
  ]],
  ["library:owner-crt-more-archon", [
    action("F7", "START", "Start when ready"), action("F3", "CPU", "Choose computer side"),
    action("F5", "FIRST", "Choose starting side"), stop,
  ]],
  ["library:owner-crt-more-spindizzy", [
    action("Space", "GRIP", "Increase grip"),
    ...["F1", "F3", "F5", "F7"].map((code, i) => action(code, "VIEW " + (i + 1), "Camera view " + (i + 1))),
  ]],
  ["library:owner-crt-more-exolon", [
    action("Digit1", "START", "Start game"), action("Digit4", "PORT 1", "Select joystick one in game"),
    action("Digit5", "PORT 2", "Select joystick two in game"),
  ]],
  ["library:owner-crt-more-sanxion", [
    action("F1", "PLAYERS", "Select players"), action("F3", "INPUT", "Switch keyboard and joystick"),
    action("F5", "SOUND", "Toggle sound"), stop,
  ]],
  ["library:owner-crt-more-raid-on-bungeling-bay", [stop]],
  ["library:owner-crt-more-airwolf", [
    action("Space", "MUSIC", "Toggle music"), action("F10", "PAUSE", "Pause or resume with the Commodore key"),
  ]],
  ["library:owner-crt-more-starquake", [action("F3", "PAUSE", "Pause until movement resumes")]],
  ["library:owner-crt-more-spy-vs-spy", [stop]],
  ...arcade.map(([id, actions]) => ["library:owner-crt-" + id, actions]),
  ["library:owner-crt-more-forbidden-forest", [
    action("F1", "EASY", "Innocent"), action("F3", "MED", "Trooper"),
    action("F5", "HARD", "Daredevil"), action("F7", "CRAZY", "Crazy"),
  ]],
  ["library:owner-crt-more-commando", [grenade]],
  ["library:owner-crt-more-dropzone", [
    action("Space", "BOMB", "Release a strata bomb", true),
    action("KeyC", "CLOAK", "Toggle cloak"),
  ]],
  ["library:owner-crt-more-green-beret", [jump, action("Space", "SHOOT", "Use special weapon", true)]],
  ["library:owner-crt-more-operation-wolf", [action("F3", "STICK", "Select joystick in port 2"), grenade]],
  ["library:owner-crt-more-rambo-first-blood-part-ii", [weapon]],
  ["library:owner-crt-more-last-ninja-the", [
    weapon, action("F3", "F3 ITEM", "Cycle held items with F3"), action("F5", "F5 ITEM", "Cycle held items with F5"),
  ]],
  ["library:owner-crt-more-armalyte", [
    action("Space", "POD", "Attach or detach satellite in solo play"),
    action("F1", "PLAYERS", "Switch between one and two players"),
  ]],
  ["library:owner-crt-more-project-firestart", [
    action("KeyI", "ITEMS", "Show inventory"), action("KeyC", "WEAPON", "Change weapon"),
    action("KeyP", "PAUSE", "Pause or resume"),
  ]],
  ["library:owner-crt-more-bionic-commando", [action("F10", "PAUSE", "Pause or resume with the Commodore key")]],
  ["library:owner-crt-more-paradroid", [action("F9", "PAUSE", "Pause with RUN/STOP outside transfers")]],
  ["library:owner-crt-more-greatgianasistersthe-77353deddc75", [
    jump, action("Digit2", "MARIA", "Choose Maria at restart"),
  ]],
  ["library:owner-crt-ghostbusters", [
    action("F1", "INTRO", "Show introduction"), action("F3", "CAR", "Go to vehicle selection"),
    action("Enter", "RETURN", "Confirm entry"),
  ]],
  ["library:owner-crt-more-skool-daze", [
    action("KeyN", "NO", "Keep the original names"), action("KeyW", "WRITE", "Write on the board"),
    action("KeyS", "SIT", "Sit down or stand up"), action("KeyH", "HIT", "Hit"),
    action("KeyJ", "JUMP", "Jump with the J key"),
  ]],
  ["library:owner-crt-more-hawkeye", [
    jump, action("F1", "PISTOL", "Select pistol"), action("F3", "MG", "Select machine gun"),
    action("F5", "LASER", "Select laser"), action("F7", "ROCKET", "Select rocket launcher"),
  ]],
  ["library:owner-crt-more-nemesis", [
    action("ShiftRight", "POWER", "Activate selected power-up"),
    action("Space", "PLAYERS", "Select player count"),
  ]],
  ["library:owner-crt-more-raid-over-moscow", [
    action("Space", "BASE", "Enter hangar"), action("F7", "DOOR", "Open hangar door"),
    action("F1", "EASY", "Start beginner"), action("F3", "MED", "Start advanced"),
    action("F5", "HARD", "Start suicidal difficulty"),
  ]],
  ["library:owner-crt-more-cybernoid", [
    action("Digit1", "BOMBS", "Select bombs"), action("Digit2", "MINES", "Select mines"),
    action("Digit3", "SHIELD", "Select shield"), action("Digit4", "BOUNCE", "Select bouncers"),
    action("Digit5", "SEEK", "Select seekers"),
  ]],
]);

export function fireCaption(gameKey) {
  if (gameKey === spy) return "FRONT";
  if (gameKey === pinball) return "RIGHT";
  if (gameKey === "library:owner-crt-jupiter-lander") return "THRUST";
  // These cartridges jump on the stick's FIRE switch, not on UP.
  return gameKey === "library:owner-crt-donkey-kong" || gameKey === "library:owner-crt-pitfall" ||
    gameKey === "library:owner-crt-more-jumpman-junior" || gameKey === "library:owner-crt-more-head-over-heels"
    ? "JUMP" : "FIRE";
}

// On touch devices, remember a manual SWAP for this particular cartridge.
// Restoring another game or leaving mobile play restores the previous port.
const cartridgePorts = new Map([
  ["library:owner-crt-popeye", 1],
  ["library:owner-crt-q-bert", 1],
  ["library:owner-crt-star-wars", 1],
  ["library:owner-crt-gateway-to-apshai", 2],
  ["library:owner-crt-ms-pac-man", 1],
  ["library:owner-crt-tapper", 2],
  ["library:owner-crt-jungle-hunt", 1],
  ["library:owner-crt-jupiter-lander", 1],
  ["library:owner-crt-radar-rat-race", 1],
  ["library:owner-crt-more-archon", 1],
  ["library:owner-crt-more-bruce-lee", 1],
  ["library:owner-crt-robotron-2084", 1],
  ["library:owner-crt-more-jumpman-junior", 2],
  ["library:owner-crt-more-head-over-heels", 1],
  ["library:owner-crt-more-cauldron", 2],
  ["library:owner-crt-defender", 1],
  ["library:owner-crt-moon-patrol", 1],
  ["library:owner-crt-gorf", 1],
  ["library:owner-crt-frogger", 1],
  ["library:owner-crt-gyruss", 1],
  ["library:owner-crt-pac-man", 2],
  ["library:owner-crt-more-forbidden-forest", 2],
  ["library:owner-crt-pitfall", 1],
  ["library:owner-crt-wizard-of-wor", 1],
  ["library:owner-crt-choplifter", 1],
  ["library:owner-crt-ghostbusters", 1],
  ["library:owner-crt-donkey-kong", 1],
  ["library:owner-crt-dig-dug", 1],
  ["library:owner-crt-river-raid", 1],
  ["library:owner-crt-centipede", 2],
  ["library:owner-crt-galaxian", 2],
  ["library:owner-crt-more-operation-wolf", 2],
]);

export function gamePorts(storage) {
  const globalKey = "ccg.emulator.c64.joystickPort";
  const session = new Map();
  let scopedKey = null;
  let previous;
  return {
    select(gameKey, current) {
      const next = cartridgePorts.has(gameKey) ? gameKey : null;
      if (next === scopedKey) return current;
      if (!scopedKey) previous = current;
      scopedKey = next;
      if (!next) return previous;
      if (session.has(next)) return session.get(next);
      try {
        const saved = storage().getItem(globalKey + "." + next);
        if (saved === "1" || saved === "2") return Number(saved);
      } catch { /* Use the cartridge default when storage is unavailable. */ }
      return cartridgePorts.get(next);
    },
    save(port) {
      if (scopedKey) session.set(scopedKey, port);
      try {
        storage().setItem(scopedKey ? globalKey + "." + scopedKey : globalKey, String(port));
      } catch { /* The current switch still works without persistent storage. */ }
    },
  };
}

export function defaultActions(gameKey) {
  return presets.get(gameKey) || [jump];
}

export function validateActions(gameKey, slots) {
  if (!Array.isArray(slots) || slots.length > slotCount) throw new Error("Choose up to five buttons.");
  const seen = new Set();
  return slots.map(({ code, label }) => {
    if (!actionKeys.has(code)) throw new Error("Choose a C64 key.");
    if (seen.has(code)) throw new Error("Use each key only once.");
    seen.add(code);
    if (code === "Jump") return jump;
    if (typeof label !== "string" || !/^[A-Z0-9 =+-]{0,7}$/.test(label)) {
      throw new Error("Use up to seven letters, numbers, spaces, +, - or =.");
    }
    const original = defaultActions(gameKey).find(item => item.code === code);
    if (original && (!label.trim() || original.label === label.trim())) return original;
    const name = actionKeys.get(code).toUpperCase();
    const caption = label.trim() || name;
    return action(code, caption, caption === name ? name : caption + " (" + name + ")", original?.warning);
  });
}

// Store only the choice of keys and captions, never input sequences or state.
export function gameActions(storage) {
  const prefix = "ccg.emulator.c64.buttons.v1.";
  const cache = new Map();
  return {
    read(gameKey) {
      if (!cache.has(gameKey)) {
        let slots;
        try {
          const value = storage().getItem(prefix + gameKey);
          slots = value ? validateActions(gameKey, JSON.parse(value)) : defaultActions(gameKey);
        } catch { slots = defaultActions(gameKey); }
        cache.set(gameKey, slots);
      }
      return cache.get(gameKey);
    },
    save(gameKey, slots) {
      const actions = slots === null ? defaultActions(gameKey) : validateActions(gameKey, slots);
      cache.set(gameKey, actions);
      try {
        if (slots === null) storage().removeItem(prefix + gameKey);
        else storage().setItem(prefix + gameKey, JSON.stringify(actions.map(({code, label}) => ({code, label}))));
        return true;
      } catch { return false; }
    },
  };
}

// Bind once, then populate only when opened. Keep edits tied to the mounted
// game even when a new selection, resume or exit occurs during editing.
export function mountActionEditor(consoleElement, profiles, onOpen, onSave) {
  const open = consoleElement?.querySelector("[data-edit-buttons]");
  const dialog = consoleElement?.querySelector("[data-button-editor]");
  if (!open || !dialog) return () => {};
  const fields = dialog.querySelector("[data-button-fields]");
  const status = dialog.querySelector("[role=status]");
  let gameKey;
  open.addEventListener("click", () => {
    if (!gameKey) return;
    onOpen();
    status.textContent = "";
    const actions = profiles.read(gameKey);
    fields.replaceChildren();
    for (let i = 0; i < slotCount; i++) {
      const row = document.createElement("div");
      const key = document.createElement("select");
      key.setAttribute("aria-label", "Button " + (i + 1) + " key");
      key.add(new Option("Off", ""));
      for (const [code, name] of actionKeys) key.add(new Option(name, code));
      key.value = actions[i]?.code || "";
      const caption = document.createElement("input");
      caption.setAttribute("aria-label", "Button " + (i + 1) + " label");
      caption.maxLength = 7;
      caption.autocomplete = "off";
      const syncCaption = () => {
        caption.disabled = !key.value || key.value === "Jump";
        caption.value = defaultActions(gameKey).find(item => item.code === key.value)?.label || "";
        caption.placeholder = actionKeys.get(key.value)?.toUpperCase() || "Label";
      };
      key.addEventListener("change", syncCaption);
      syncCaption();
      if (actions[i]) caption.value = actions[i].label;
      row.append(key, caption);
      fields.append(row);
    }
    dialog.showModal();
  });
  dialog.querySelector("[data-cancel]").addEventListener("click", () => dialog.close());
  function apply(slots) {
    if (!gameKey || !dialog.open) return;
    let saved;
    try { saved = profiles.save(gameKey, slots); }
    catch (error) { status.textContent = error.message; return; }
    if (!saved) {
      status.textContent = "Storage unavailable. Buttons apply for this visit only. Close to play.";
      onSave(false);
      return;
    }
    dialog.close();
    onSave(true);
  }
  dialog.querySelector("[data-defaults]").addEventListener("click", () => apply(null));
  dialog.querySelector("[data-save]").addEventListener("click", () => {
    const slots = Array.from(fields.children, row => ({
      code: row.querySelector("select").value,
      label: row.querySelector("input").value.trim().toUpperCase(),
    })).filter(slot => slot.code);
    apply(slots);
  });
  return key => {
    if (dialog.open && key !== gameKey) dialog.close();
    gameKey = key;
    open.hidden = !key || !dialog.showModal;
  };
}
