#!/usr/bin/env node
"use strict";

import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert";
import { fileURLToPath } from "node:url";
import { d64Variant } from "../js/ccg-c64/core/media/d64.js";
import { createLocalDiskBootController } from "../js/ccg-c64/core/media/local-disk-boot.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const html = read("emulator/c64/index.html");
const css = read("resources/css/ccg-c64-emulator.css");
const app = read("js/ccg-c64/app.js");
const machine = read("js/ccg-c64/core/machine.js");
const cia = read("js/ccg-c64/core/cia.js");
const audioWorklet = read("js/ccg-c64/core/sid/sid-worklet.js");
const browserAudio = read("js/ccg-c64/core/sid/sid-browser-audio.js");
const sidWasmBlob = read("js/ccg-c64/core/sid/sid-wasm-blob.js");
const webglPresenter = read("js/ccg-c64/core/webgl-presenter.js");
const crtParams = read("js/ccg-c64/core/crt-params.js");
const sidFilter = read("js/ccg-c64/core/sid/sid-filter.js");
const g64 = read("js/ccg-c64/core/media/g64.js");
const gameVault = read("js/ccg-c64/game-vault.js");
const t64 = read("js/ccg-c64/t64.js");
const vault = read("js/ccg-c64/rom-vault.js");
const headers = read("_headers");
const emulation = read("emulation.html");
const onlineLibrary = JSON.parse(read("emulator/c64/library.json"));
const coiBootstrap = read("js/ccg-c64/coi-bootstrap.js");
const coiWorker = read("emulator/c64/coi-service-worker.js");
const c64AppManifest = JSON.parse(read("emulator/c64/manifest.webmanifest"));
const ccgMainManifest = JSON.parse(read("manifest.webmanifest"));
const c64AppInstaller = read("js/ccg-c64/install-app.js");
const c64AppIcon = read("emulator/c64/icons/ccg-c64-icon.svg");
const c64AppMaskableIcon = read("emulator/c64/icons/ccg-c64-icon-maskable.svg");
const c64IconRaster = [
  ["ccg-c64-192.png", 192],
  ["ccg-c64-512.png", 512],
  ["ccg-c64-apple-180.png", 180],
];

assert(html.includes("CCG BROWSER C64") || html.includes("CCG C64"), "CCG identity is required");
// The dedicated emulator PWA must not hijack the existing site-wide CCG app.
assert.equal(c64AppManifest.id, "/emulator/c64/");
assert.equal(c64AppManifest.scope, "/emulator/c64/");
assert.equal(new URL(c64AppManifest.start_url, "https://www.cheekycommodoregamer.co.uk").pathname,
  "/emulator/c64/");
assert.equal(c64AppManifest.display, "standalone");
assert.notEqual(c64AppManifest.id, ccgMainManifest.id,
  "The C64 app must install separately from the primary CCG website");
assert(c64AppManifest.icons.some(icon => icon.purpose === "any" && icon.src.endsWith("ccg-c64-icon.svg")),
  "C64 home screen app icon must be present");
assert(c64AppManifest.icons.some(icon => icon.purpose === "maskable" && icon.src.endsWith("ccg-c64-icon-maskable.svg")),
  "An Android maskable app icon must exist");
for (const [filename, edge] of c64IconRaster) {
  const image = fs.readFileSync(path.join(root, "emulator/c64/icons", filename));
  assert.equal(image.subarray(0, 8).toString("hex"), "89504e470d0a1a0a",
    "App icon must be a PNG image: " + filename);
  assert.equal(image.readUInt32BE(16), edge, "App icon width must match: " + filename);
  assert.equal(image.readUInt32BE(20), edge, "App icon height must match: " + filename);
}
assert(c64AppManifest.icons.some(icon => icon.sizes === "192x192" && icon.type === "image/png") &&
  c64AppManifest.icons.some(icon => icon.sizes === "512x512" && icon.type === "image/png"),
  "Android app installation needs 192px and 512px raster icon fallback");
assert(html.includes('rel="apple-touch-icon" sizes="180x180" href="/emulator/c64/icons/ccg-c64-apple-180.png"'),
  "iPhone installation must show the dedicated raster C64 icon");
assert(c64AppIcon.includes("<svg ") && c64AppMaskableIcon.includes("<svg "),
  "Both installable emulator app icon files must contain SVG markup");
assert(html.includes('rel="manifest" href="/emulator/c64/manifest.webmanifest"'),
  "Emulator must explicitly declare its own app manifest");
assert(html.includes("data-c64-app-install") && html.includes("data-c64-app-install-button") &&
  html.includes('src="/js/ccg-c64/install-app.js?ccg_rev=20261009_c64app_v2"'),
  "The mobile app needs a working installation entry point");
assert(css.includes(".ccg-c64-install-promo[hidden]") &&
  css.includes("@media (pointer: coarse)"),
  "App installation instructions must be hidden on desktop");
assert(c64AppInstaller.includes('window.addEventListener("beforeinstallprompt"') &&
  c64AppInstaller.includes("await prompt.prompt()") &&
  c64AppInstaller.includes('window.addEventListener("appinstalled"') &&
  c64AppInstaller.includes('navigator.standalone === true'),
  "Installer must support Android prompts, installed-state detection and iOS fallback");
// The prompt must be a sibling of the hidden game-library section, so
// errors or slow loading of game listings cannot hide the install option.
assert(html.indexOf('data-c64-app-install aria-label=') > html.indexOf('data-mobile-playbar hidden') &&
  html.indexOf('data-c64-app-install aria-label=') < html.indexOf('class="ccg-c64-display-head"') &&
  html.indexOf('data-c64-app-install aria-label=') < html.indexOf('ccg-c64-panel--library" hidden'),
  "C64 app install control must be visible before the library loads");
assert(css.includes(".ccg-c64-console:not(.is-mobile-playing) > .ccg-c64-install-promo:not([hidden])"),
  "C64 app install prompt must show independently during mobile library load");
assert(css.includes(".ccg-c64-console:fullscreen > .ccg-c64-install-promo { display: none !important; }"),
  "Installer must never obscure fullscreen gameplay");
function probeC64InstallVisibility(search, isStandalone) {
  const panel = { hidden: false };
  const button = { disabled: false, textContent: "", addEventListener() {} };
  const help = { open: false };
  const status = { textContent: "" };
  const elements = new Map([
    ["[data-c64-app-install]", panel],
    ["[data-c64-app-install-button]", button],
    ["[data-c64-app-install-help]", help],
    ["[data-c64-app-install-status]", status]
  ]);
  vm.runInNewContext(c64AppInstaller, {
    document: { querySelector: selector => elements.get(selector) ?? null },
    window: {
      location: { search },
      matchMedia: () => ({ matches: isStandalone, addEventListener() {} }),
      addEventListener() {}
    },
    navigator: { standalone: isStandalone },
    URLSearchParams
  });
  return { panel, button };
}
assert.equal(probeC64InstallVisibility("?source=pwa", true).panel.hidden, false,
  "The separate CCG website PWA must not hide the C64 install button");
assert.equal(probeC64InstallVisibility("", false).button.textContent, "HOW TO INSTALL",
  "Normal iPhone/Android browsers must show installation guidance");
assert.equal(probeC64InstallVisibility("?source=installed-c64-app", true).panel.hidden, true,
  "The dedicated installed C64 app must hide its own installation prompt");
assert(!/C64 READY\.?/i.test(html), "Upstream product branding must not appear in the CCG emulator UI");
assert(html.includes('width="384" height="272"'), "Native C64 canvas dimensions must be reserved");
assert(!html.includes("webkitdirectory"), "The emulator must not force a VICE-folder scan");
assert(html.includes('id="ccg-rom-set"') && html.includes("multiple"), "Direct multi-file system ROM selection must exist");
assert(html.includes("data-load-any-media"), "A file-first C64 media loader must exist");
assert(html.includes("data-media-dropzone"), "Drag-and-drop media loading must exist");
assert(html.includes("data-online-library-search"), "The game library needs a search box");
assert(html.includes('data-online-library-grid role="listbox"'),
  "Game suggestions must be an accessible listbox rather than a full grid");
assert(html.includes('role="combobox"') && html.includes('aria-autocomplete="list"') &&
  html.includes('aria-expanded="false"') &&
  html.includes('aria-controls="ccg-c64-library-options"'),
  "The compact game search must expose accessible combobox semantics");
assert(html.includes("data-online-library-suggestions hidden"),
  "Game suggestions must not be visible before typing");
assert(!html.includes("data-library-letters") && !html.includes("data-library-previous") &&
  !html.includes("data-library-next") && !html.includes("data-library-format"),
  "A-Z pagination and ALL browse controls must be removed");
assert(!html.includes("data-online-library-select"), "The obsolete giant game dropdown must be removed");
assert(html.includes("data-emulator-back"), "The emulator route must expose a visible Back control");
assert(html.includes('href="/home.html"') && html.includes('href="/games/"') && html.includes('href="/emulation.html"'), "The emulator route must expose core CCG site navigation");
assert(!/<iframe\b/i.test(html), "Stage 1 must not introduce eager third-party frames");
assert(!/<script[^>]+https?:/i.test(html), "Emulator shell must not load third-party scripts");
assert(/src="\/js\/ccg-c64\/coi-bootstrap\.js\?ccg_rev=[a-z0-9_]+"/.test(html), "Emulator shell must start through the COI bootstrap");
assert(!html.includes('src="/js/ccg-c64/app.js"'), "The C64 app must not start before cross-origin isolation is ready");
assert(coiBootstrap.includes('navigator.serviceWorker.register(WORKER_URL'), "COI bootstrap must register the route-scoped worker");
assert(coiBootstrap.includes('window.crossOriginIsolated === true'), "COI bootstrap must verify browser isolation before importing the emulator");
assert(/const APP_URL = "\/js\/ccg-c64\/app\.js\?ccg_rev=[a-z0-9_]+"/.test(coiBootstrap) &&
  coiBootstrap.includes("await import(APP_URL)"), "COI bootstrap must import the versioned emulator entry");
assert(coiBootstrap.includes("await startCompatibilityMode(") &&
  machine.includes("this.sidShared = sharedSidAvailable ? new SharedArrayBuffer") &&
  app.includes('SidBrowserAudio') && machine.includes('this.sidMessageSink') && audioWorklet.includes('attachSidReceiver'),
  "Browsers without shared memory must retain C64 video, controls and fallback SID transport");
assert(coiBootstrap.includes('location.reload()'), "COI bootstrap must reload once under the isolated document response");
assert(coiBootstrap.includes("if (isIOSDevice())") &&
  coiBootstrap.indexOf("if (isIOSDevice())") < coiBootstrap.indexOf("navigator.serviceWorker.register("),
  "iOS Safari must bypass isolation reloads but retain the already-isolated fast path");
assert(app.includes('phoneLibraryLayout.addListener(arrangePhoneLibrary)'),
  "Older iOS Safari media query listeners must not stop boot");
assert(app.includes("const localStorage = (() =>") && app.includes("new ROMVault(localStorage)"),
  "Restricted storage must not stop C64 firmware installation on iPhone");
assert(coiWorker.includes('Cross-Origin-Opener-Policy'), "COI worker must stamp COOP on emulator navigation responses");
assert(coiWorker.includes('Cross-Origin-Embedder-Policy'), "COI worker must stamp COEP on emulator navigation responses");
assert(coiWorker.includes('request.mode !== "navigate"'), "COI worker must remain scoped to document navigations");
assert(coiWorker.includes('url.pathname.startsWith(EMULATOR_SCOPE)'), "COI worker must not rewrite unrelated CCG routes");
assert(css.includes(".ccg-c64-control-stack"), "Compact modular control-deck layout must be present");
assert(css.includes('grid-template-areas: "console controls"'), "Desktop C64 workstation must pin console and controls to named grid areas");
assert(css.includes('.ccg-c64-workspace > :not(.ccg-c64-console):not(.ccg-c64-control-stack)'), "Injected route UI must not become a third workstation grid item");
assert(css.includes("grid-area: console"), "C64 display must stay in the left workstation column");
assert(css.includes("grid-area: controls"), "C64 controls must stay in the right workstation column");
assert(css.includes(".ccg-c64-screen-stage"), "Large emulator display stage must be present");
assert(css.includes("@media (max-width: 760px)"), "Mobile command-deck layout is required");
assert(!html.includes('data-jump-toggle') &&
  html.includes('data-mobile-crt-mode') &&
  html.includes('data-mobile-warp-load') &&
  html.indexOf('data-mobile-crt-mode') < html.indexOf('data-mobile-warp-load') &&
  html.indexOf('data-mobile-warp-load') < html.indexOf('data-mobile-joystick-swap'),
  "Mobile control order must be CRT, WARP LOAD, SWAP JOYSTICK");
assert(css.includes(".ccg-c64-console.is-mobile-playing .ccg-c64-mobile-warp-load") &&
  css.includes(".ccg-c64-mobile-warp-load { display: none !important; }"),
  "Warp control must be isolated to mobile gameplay and not alter desktop");
assert(app.includes('mobileWarpLoadButton?.addEventListener("click", () => { toggleWarpLoad(); screen?.focus(); });'),
  "Mobile warp button must use the existing warp toggle, not a second implementation");
assert(html.includes("data-mobile-joystick-swap") && html.includes("SWAP JOYSTICK · PORT 2"),
  "Mobile gameplay must expose a lower-right live joystick-port switch");
assert(css.includes(".ccg-c64-console.is-mobile-playing .ccg-c64-mobile-joystick-swap") &&
  css.includes(".ccg-c64-mobile-joystick-swap { display: none !important; }"),
  "Mobile joystick switch must be visible during gameplay and absent from desktop");
assert(app.includes('mobileJoystickSwapButton?.addEventListener("click", swapJoystickPort)'),
  "Mobile and desktop joystick buttons must share the existing Port 1/2 switching logic");
assert(html.includes('data-mobile-zoom-toggle') &&
  html.indexOf("data-mobile-exit-game") < html.indexOf("data-mobile-zoom-toggle") &&
  html.indexOf("data-mobile-zoom-toggle") < html.indexOf("data-mobile-keyboard-toggle"),
  "Zoom must be the middle control in the mobile game playbar");
const mobilePlaybarRule = css.match(/\.ccg-c64-console\.is-mobile-playing \.ccg-c64-mobile-playbar\s*\{([^}]+)\}/)?.[1] || "";
assert(/display:\s*flex\s*;/.test(mobilePlaybarRule) &&
  !/display:\s*grid\s*;/.test(mobilePlaybarRule) &&
  /flex:\s*0 0 auto\s*;/.test(mobilePlaybarRule),
  "Mobile playbar must retain the original single-row layout and height");
assert(!css.includes("grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr);"),
  "A three-column grid formerly caused mobile snap regression");
assert(css.includes(".ccg-c64-console.is-mobile-playing .ccg-c64-mobile-play-title") &&
  css.includes("display: none;"), "Game title must not add a second playbar row");
assert(app.includes('window.scrollTo?.({ top: 0, left: 0, behavior: "instant" })') &&
  app.includes('screen?.focus?.({ preventScroll: true })'),
  "Game launch should not scroll the screen below the viewport top");
assert(css.includes(".ccg-c64-console.is-mobile-playing.is-mobile-zoomed .ccg-c64-screen-bezel > #ccg-c64-screen") &&
  css.includes("transform: scale(1.15)") && css.includes("transform-origin: center center"),
  "Mobile zoom must crop the image within its existing bezel, without resizing the stage");
assert(app.includes('mobileZoomButton?.addEventListener("click", toggleMobileZoom)') &&
  app.includes("MOBILE_ZOOM_STORAGE_KEY") &&
  app.includes('mobilePlayConsole?.classList.toggle("is-mobile-zoomed", zooming)'),
  "Zoom must be reversible, persisted, and limited to mobile gameplay");
assert(html.includes("data-mobile-exit-game") && html.includes("data-mobile-keyboard-toggle") &&
  html.includes('id="ccg-c64-mobile-keyboard"'), "Mobile gameplay must provide Exit and the C64 keyboard overlay");
assert(app.includes('if (loaded && typeof enterMobilePlayMode === "function")') &&
  app.includes("function exitMobilePlayMode()"), "Successful LOAD should enter mobile gameplay with an exit route");
assert(app.includes("machine.cia1.setKey(held.col, held.row, true)") &&
  app.includes('setMobileKeyboardOpen(false)'), "The touch keyboard must drive real CIA keys and close on exit");
assert(css.includes("@media (pointer: coarse)") &&
  css.includes(".ccg-c64-console.is-mobile-playing") &&
  css.includes("position: fixed !important"), "Immersive mode must be confined to touch devices");
assert(vault.includes("ccg.emulator.c64.rom.kernal"), "CCG-local ROM namespace is required");
assert(vault.includes("export function pickRomFiles"), "Generic ROM-set matching must replace VICE-only discovery");
assert(vault.includes("async installFiles(files)"), "ROM vault must support installing a selected ROM set");
assert(vault.includes("sizes: [8192]"), "KERNAL/BASIC size validation is required");
assert(vault.includes("sizes: [4096]"), "CHARGEN size validation is required");
assert(vault.includes("sizes: [16384, 16386]"), "1541 size validation is required");
assert(app.includes("vault.restore()"), "Cached ROM restoration must be wired");
assert(app.includes("hostedFirmwareReadyPromise = bootWithHostedFirmware();") && app.includes("fetchVerifiedHostedROMs()"), "Original C64 firmware must load and boot on both desktop and mobile");
assert(app.includes("void powerOn();"), "Cached-ROM startup must invoke the real C64 power-on path");
assert(app.includes('document.querySelector("[data-emulator-back]")'), "Back navigation must be wired in the emulator application");
assert(!app.includes("if (!initial.allRequiredReady) showSetup()"), "First visit must not force the firmware setup modal");
assert(app.includes("pendingMedia"), "Media selected before system ROM setup must be queued");
assert(app.includes("queueMediaFile"), "File-first media routing must be wired");
assert(app.includes("initialiseOnlineLibrary"), "Online Library manifest loading must be wired");
assert(app.includes("PACK_CATALOG_URL") && app.includes("parsePackedCatalog"),
  "Searchable game browser must load the owner-uploaded packed game catalogue");
assert(app.includes("refreshOnlineLibrarySuggestions") &&
       app.includes("suggestCatalogGames(onlineLibraryEntries, query, 8)") &&
       app.includes("setActiveLibrarySuggestion") &&
       app.includes('event.key === "ArrowDown"') &&
       app.includes('event.key === "Enter"'),
  "Search must show bounded keyboard-navigable typeahead suggestions");
assert(css.includes(".ccg-c64-library-suggestions[hidden]") &&
       css.includes("position: absolute;") &&
       css.includes(".ccg-c64-panel--library.is-suggesting"),
  "Suggestions must float over the control deck without increasing grid height");
assert(!app.includes("available.every(Boolean)") &&
       !app.includes('method: "HEAD"') &&
       app.includes("packed = data.entries.filter("),
  "Valid Blast catalogue must be searchable without eleven blocking HEAD checks");
assert(app.includes("packedCatalogueError") &&
       app.includes("onlineLibraryRetryButton") &&
       html.includes("data-online-library-retry hidden"),
  "Catalogue fetch failures must be explained with a visible retry rather than silently hiding 1,878 games");
assert(app.includes("directGameKeys") && app.includes("!directGameKeys.has("),
  "Archived game pack must not duplicate already hosted D64/CRT titles");
assert(app.includes('fetch("/emulator/c64/library.json"'), "Online Library must load from the CCG manifest");
assert(app.includes('import { C64Machine } from "./core/machine.js?ccg_rev=20261127_ios_sid_message_candidate_v4"'), "Machine core must be wired into the CCG app");
assert(app.includes("machine.runFrame()"), "PAL frame execution must be wired");
assert(app.includes("machine.loadPRG(bytes)"), "Stage 2 quick PRG loading must be wired");
assert(app.includes('import { KEY_MAP, CHAR_MAP } from "./core/cia.js"'), "C64 keyboard matrix maps must be wired");
assert(app.includes("machine.cia1.setKey"), "Physical keyboard input must reach the CIA1 matrix");
assert(app.includes("machine.setRestoreNmiLine"), "RESTORE/NMI keyboard handling must be wired");
assert(app.includes("navigator.getGamepads"), "Gamepad polling must be wired");
assert(app.includes("gamepadJoyByte = byte"), "Gamepad input must feed the shared Port 2 merger");
// Run the actual touch merger. Keyboard-mapped games must never also
// drive the joystick, including while one of several touches is released.
const touchMerger = app.match(/^function syncTouchJoystick\(\) \{[\s\S]*?^\}/m);
assert(touchMerger, "Touch joystick merger must be wired");
for (const mapped of [false, true]) {
  const held = new Map();
  const keys = [];
  const outputs = [];
  const context = vm.createContext({
    touchHeldMask: 0, touchJoyByte: 0xff, touchHeldButtons: held,
    activePadKeys: mapped ? new Map() : null,
    syncPadKeys(mask) { keys.push(mask); },
    pollGamepad() {},
    applyJoystickInput() { outputs.push(context.touchJoyByte); }
  });
  vm.runInContext(touchMerger[0], context);
  for (const mask of [1, 2, 4, 8]) {
    held.set("direction", { mask });
    context.syncTouchJoystick();
    held.set("fire", { mask: 16 });
    context.syncTouchJoystick();
    held.delete("direction");
    context.syncTouchJoystick();
    held.delete("fire");
    context.syncTouchJoystick();
    const masks = [mask, mask | 16, 16, 0];
    assert.deepStrictEqual(outputs.splice(0), masks.map(value => mapped ? 0xff : 0xff & ~value),
      "Each direction and Fire must merge and release independently on the active-low joystick only in joystick mode");
    assert.deepStrictEqual(keys.splice(0), mapped ? masks : [],
      "Only keyboard-mapped pads must forward simultaneous directions, Fire and releases to the matrix");
  }
}
assert(app.includes('event.code || `key:${event.key}`'), "Held keyboard identity must survive Shift changes");
assert(cia.includes("'*': { col: 6, row: 1, shift: false }"), "C64 asterisk must remain the unshifted matrix key");
assert(app.includes("else if (!charBinding.shift && shiftDown)"), "Symbol mapping must suppress host Shift when the C64 symbol is unshifted");
assert(app.includes("releasedLeftShift") && app.includes("releasedRightShift"), "Symbol mapping must restore either physical Shift key after a host-layout override");
assert(app.includes('event.getModifierState?.("AltGraph")'), "AltGr must not leak a phantom C64 CTRL modifier");
assert(app.includes('event.code === "ArrowLeft"') && app.includes('event.code === "ArrowUp"'), "VICE-style shifted cursor mapping must be retained");
assert(app.includes('F2: "F1"') && app.includes('F8: "F7"'), "VICE-style shifted function-key mapping must be retained");
assert(app.includes('import { D64, d64Variant } from "./core/media/d64.js"'), "D64 parser must be wired into the media bay");
assert(app.includes("machine.setD64(disk)"), "Drive 8 disk mounting must reach the machine core");
assert(app.includes("queueAutoStart(["), "The D64 loader must use the staged auto-start queue rather than the retired direct LOAD/RUN shortcut");
assert(app.includes('let driveMode = "fast"'), "Each emulator visit must start in Fast Load so ordinary disk images auto-start");
assert(app.includes("firstSupportedDroppedFile"), "Screen drop loading must choose a supported C64 media file");
assert(app.includes('mediaDropzone?.addEventListener("drop"'), "The C64 screen stage must accept dropped game media");
assert(app.includes("await queueMediaFile(file, { freshBoot: true })"), "Dropped media must use the same clean automatic boot/load route as primary file selection");
assert(html.includes("OPEN C64 GAME FILE") && html.includes("data-load-any-media"), "Primary file loader must keep an obvious local-media entry point");
assert(app.includes("function basicReady()"), "Auto-start must wait for a real BASIC READY prompt");
assert(app.includes("function queueAutoStart(steps)"), "Auto-start must use a staged load sequence");
assert(app.includes("function serviceAutoStart()"), "Auto-start sequence must advance from the emulation loop");
assert(app.includes("machine.bufferKeyboardText(autoStartTypeRest)"), "Long LOAD commands must be chunk-fed through the C64 keyboard buffer");

/* Fast virtual disk regression: a complete KERNAL LOAD can happen between
   two staged-loader ticks. READY must advance to RUN once a disk-load event
   has been observed, but not when no load or busy transition occurred. */
const basicReadyFn = app.match(/^function basicReady\(\) \{[\s\S]*?^\}/m)?.[0];
const serviceAutoStartFn = app.match(/^function serviceAutoStart\(\) \{[\s\S]*?^\}/m)?.[0];
assert(basicReadyFn && serviceAutoStartFn, "Auto-start behavioural probe requires the current loader");
function probeAutoRun({ trapEvent, sawBusy }) {
  let typed = "";
  const ram = new Uint8Array(65536);
  ram[0x002C] = 0x08;
  const ctx = {
    machine: { mem: { ram }, bufferKeyboardText(value) { typed += value; return value.length; } },
    running: true, paused: false, autoStartBudget: 1000,
    autoStartSteps: [{ loadDone: true }, { type: "RUN\r" }],
    autoStartTypeRest: "", autoStartSawBusy: sawBusy,
    autoWarpLoadEvents: trapEvent ? 1 : 0,
    stageNote: null,
    cancelAutoStart() { ctx.autoStartSteps = null; },
  };
  vm.runInNewContext(basicReadyFn + "\n" + serviceAutoStartFn +
    "\nserviceAutoStart();\nserviceAutoStart();", ctx);
  return { typed, remaining: ctx.autoStartSteps?.length ?? 0 };
}
assert.equal(probeAutoRun({ trapEvent: true, sawBusy: false }).typed, "RUN\r",
  "A completed fast disk LOAD must not stall at BASIC READY without RUN");
assert.equal(probeAutoRun({ trapEvent: false, sawBusy: true }).typed, "RUN\r",
  "Slower LOAD still needs to advance to RUN after BASIC becomes ready");
assert.equal(probeAutoRun({ trapEvent: false, sawBusy: false }).typed, "",
  "Do not inject RUN before a LOAD event or busy transition has been observed");
assert(html.includes("data-catalogue-dialog") && html.includes("data-catalogue-open") &&
  html.includes("data-catalogue-query") && html.includes("data-catalogue-results"),
  "Complete games browser must be discoverable, searchable and keyboard accessible");
const browser = read("js/ccg-c64/catalogue-browser.js");
assert(browser.includes("PAGE_SIZE = 60") && browser.includes('event.key === "Escape"') &&
  browser.includes("play(id)") && app.includes("mountCatalogueBrowser"),
  "Games catalogue must be paginated, dismissible and launch existing verified library entries");
assert(html.includes("data-vault-feedback") && html.includes("RESUME SAVE") &&
  app.includes('showVaultFeedback("✓ "') &&
  !/async function loadGameVaultSlot\(\) \{\s*if \(!running\) return;/.test(app),
  "Save/restore must report results and support resuming a stored state after C64 power-off");
assert(css.includes(".ccg-c64-advanced-grid") && css.includes(".ccg-c64-catalogue-dialog"),
  "Advanced tools and the full catalogue require responsive emulator-only styles");

// Regression: desktop Save / Resume must occupy the complete six-track control
// deck, not the narrow first track that stretches every control vertically.
const desktopUsabilityCss = css.slice(css.indexOf("/* CCG C64 usability refresh"));
assert(desktopUsabilityCss.includes("@media (min-width: 960px)") &&
  /\.ccg-c64-control-stack\s*>\s*\.ccg-c64-panel--vault\s*\{[^}]*grid-area:\s*vault;[^}]*grid-column:\s*1\s*\/\s*-1;[^}]*\}/.test(desktopUsabilityCss),
  "Desktop Save / Resume must explicitly span all six control columns");
assert(!/\.ccg-c64-panel--vault\s*\{\s*grid-column:\s*auto;\s*\}/.test(desktopUsabilityCss),
  "Never reintroduce the one-column desktop Game Vault squeeze");
assert(html.includes('class="ccg-c64-panel ccg-c64-panel--vault"') &&
  html.includes('class="ccg-c64-advanced"') &&
  html.indexOf('class="ccg-c64-panel ccg-c64-panel--vault"') <
    html.indexOf('class="ccg-c64-advanced"'),
  "Save / Resume must remain a top-level grid item before the collapsible advanced tools");

assert(app.includes("{ loadDone: true }"), "Disk/tape auto-start must wait for loading to finish before RUN");
assert(app.includes("prepareFreshGameSession()"), "Primary file loading must be able to start a clean C64 session");

// Regression: Bruce Lee Trilogy CRT -> EXIT GAME -> Thing On A Spring PRG
// must cold-boot without the previous cartridge or disk/tape mounted.
// The old implementation only cleared media for an ALREADY running C64.
const clearMountedGameMediaSource = app.match(/^function clearMountedGameMedia\(\) \{[\s\S]*?^\}/m)?.[0];
assert(clearMountedGameMediaSource, "A shared media clear function must exist");
const freshGameQueueSource = app.slice(
  app.indexOf("async function queueMedia("), app.indexOf("async function queueMediaFile("));
assert(/if \(freshBoot && !wasRunning\) clearMountedGameMedia\(\);\s*if \(!running\) await powerOn\(\);/.test(freshGameQueueSource),
  "New game must remove old cartridge/disk/tape before powerOn reattaches old media");
assert(freshGameQueueSource.includes("if (freshBoot && wasRunning) await prepareFreshGameSession();"),
  "Switching games while C64 is running must retain its existing clean-start route");
const activeFreshSessionSource = app.slice(
  app.indexOf("async function prepareFreshGameSession()"),
  app.indexOf("function frameLoop("));
assert(activeFreshSessionSource.includes("clearMountedGameMedia();"),
  "Running-machine clean boots must use the same media clear function");
const savedDriveMode = [];
const localDiskBoot = createLocalDiskBootController();
const previousGameKey = "local:previous.d64";
const previousDisk = { writeProtected: true, dirty: false };
const previousMachine = { currentD64: previousDisk, truedriveEnabled: false };
localDiskBoot.remember(previousMachine, previousDisk, previousGameKey);
assert(localDiskBoot.canRestart(previousMachine, previousGameKey),
  "Regression fixture must begin with an active verified-local disk restart");
const previousRevision = localDiskBoot.revision;
const oldMedia = {
  localDiskBoot,
  currentSessionGame: { gameKey: previousGameKey, gameTitle: "Previous game" },
  mountedDisk: { name: "previous.d64" },
  mountedDiskKey: "library:previous:0",
  diskSideCache: new Map([["library:previous:0", { name: "previous.d64" }]]),
  mountedTape: { name: "previous.tap" },
  mountedCartridge: { name: "Bruce-Lee-Trilogy.crt" },
  driveMode: "true",
  diskSlotStatus: { textContent: "PREVIOUS D64" },
  tapeSlotStatus: { textContent: "PREVIOUS TAP" },
  cartridgeSlotStatus: { textContent: "BRUCE LEE TRILOGY" },
  localStorage: { setItem: (...args) => savedDriveMode.push(args) },
};
vm.runInNewContext(clearMountedGameMediaSource + "\nclearMountedGameMedia();", oldMedia);
assert.equal(localDiskBoot.canRestart(previousMachine, previousGameKey), false,
  "Previous verified-local disk restart must not carry over into the next game");
assert.equal(localDiskBoot.revision, previousRevision + 1,
  "Fresh game must invalidate an in-flight local disk verification");
assert.equal(oldMedia.currentSessionGame.gameKey, "session:basic",
  "Fresh boot must clear the previous session identity");
assert.equal(oldMedia.mountedDisk, null, "Previous game's disk must not survive a new LOAD");
assert.equal(oldMedia.mountedDiskKey, null, "Previous game's disk identity must be removed");
assert.equal(oldMedia.diskSideCache.size, 0, "Previous game's swapped disk sides must not carry over");
assert.equal(oldMedia.mountedTape, null, "Previous game's tape must not survive a new LOAD");
assert.equal(oldMedia.mountedCartridge, null, "Previous CRT must not boot when selecting a PRG");
assert.equal(oldMedia.driveMode, "fast", "A new game should default to Fast Load");
assert.equal(savedDriveMode[0]?.[1], "fast", "Saved drive mode should match fresh game state");
assert.equal(oldMedia.cartridgeSlotStatus.textContent, "CRT / EASYFLASH",
  "Previous cartridge title must disappear from the media slot UI");

assert(app.includes("queueMediaFile(file, { freshBoot: true })"), "Primary file and drop routes must request a clean auto-start session");
assert(app.includes("queueAutoStart(localDiskBoot.steps(directoryBoot));"),
  "Disk media loader must use the verified local-or-generic boot controller");
assert.deepEqual(localDiskBoot.steps(false), [
  { ready: true }, { type: 'LOAD"*",8,1\r' }, { loadDone: true }, { type: "RUN\r" }, { postRun: "disk" },
], "Ordinary disk auto-start must retain LOAD wildcard, completion gate and RUN");
assert(app.includes('{ type: "RUN\\r" }'), "Disk/tape auto-start must enter RUN after loading");
assert(html.includes("AUTO START") && html.includes("DRAG &amp; DROP"), "The emulator UI must advertise screen drop auto-start");
assert(html.includes("data-load-disk"), "The CCG media bay must expose its disk load control");
assert(html.includes('accept=".d64,.d71,.d81,.g64"'), "Disk bay must expose D64/D71/D81/G64 workflows");
assert(app.includes("new G64(bytes)"), "G64 raw-track media must be wired");
assert(g64.includes("GCR-1541"), "G64 parser must validate the raw-track signature");
assert(html.includes("data-drive-mode"), "Disk bay must expose Fast Load / True 1541 switching");
assert(html.includes("data-load-tape"), "Datasette bay must expose TAP/T64 loading");
assert(html.includes("data-load-cartridge"), "Cartridge bay must expose CRT loading");
assert(html.includes('accept=".prg,.d64,.d71,.d81,.g64,.tap,.t64,.crt"'), "Unified loader must advertise every supported user-media format");
assert(html.includes("data-vault-save"), "Game Vault must expose save controls");
assert(html.includes("data-joy-mask"), "Mobile touch joystick controls must exist");
assert(app.includes('machine.loadTap(bytes)'), "TAP media must reach the datasette");
assert(app.includes("extractFirstT64Program(bytes)"), "T64 quick-load path must be wired");
assert(app.includes("machine.loadCartridge(bytes)"), "CRT media must reach the cartridge hardware path");
assert(app.includes("machine.serializeState()"), "Game Vault must capture restorable machine state");
assert(app.includes("restored.restoreState(payload.state)"), "Game Vault must restore machine state");
assert(gameVault.includes('indexedDB.open(DB_NAME, DB_VERSION)'), "Game Vault must use browser-local IndexedDB");
assert(t64.includes("extractFirstT64Program"), "T64 parser must be present");
assert(html.includes("data-input-status"), "The command deck must expose live input state");
assert(html.includes("data-audio-status"), "The command deck must expose SID audio state");
assert(html.includes("data-audio-toggle"), "The command deck must expose SID mute control");
assert(html.includes("data-crt-toggle"), "The deck must expose CRT preset switching");
assert(html.includes("data-size-toggle"), "The deck must expose fit/2x display switching");
assert(html.includes("data-warp-load"), "The deck must expose Warp Load");
assert(app.includes("const WARP_FRAME_BUDGET_MS = 12"), "Warp Load must be bounded by a real-time budget");
assert(app.includes("const WARP_MAX_FRAMES_PER_TICK = 1024"), "Warp Load must retain a runaway-frame safety guard");
assert(app.includes("performance.now() - start < WARP_FRAME_BUDGET_MS"), "Warp must use as many emulated frames as the device can sustain, not a fixed 4x speed");
assert(app.includes("frameAccumulator += delta"), "Normal PAL-timed playback must remain unchanged when Warp is off");
assert(app.includes("WARP SILENT"), "Warp Load must silence SID output while accelerated");
assert(app.includes("sidAudio.resync()") && browserAudio.includes("type: 'resync'"), "SID resync must remain available when Warp Load returns to 1x");
assert(browserAudio.includes("audioWorklet.addModule(this.workletUrl)"), "SID AudioWorklet module must be loaded");
assert(app.includes('SID_WORKLET_URL = "/js/ccg-c64/core/sid/sid-worklet.js?ccg_rev='), "The upstream-quality SID worklet path must be active");
assert(browserAudio.includes("shared: machine.sidShared"), "SID worklet must receive the machine SharedArrayBuffer");
assert(browserAudio.includes("engine: 'wasm'"), "The upstream reSID WASM engine must be requested");
assert(browserAudio.includes("new this.browser.AudioWorkletNode(context, 'sid-processor'"), "The upstream SID processor name must be used");
assert(audioWorklet.includes("registerProcessor('sid-processor'"), "Upstream SID processor must be registered");
assert(audioWorklet.includes("EVENT_LOOKAHEAD_CYCLES"), "SID timing/lookahead transport must be retained");
assert(audioWorklet.includes("SIDFilter"), "SID worklet must use the reSID-derived filter/mixer stage");
assert(audioWorklet.includes("SIDExternalFilter"), "SID worklet must use the C64 external RC output stage");
assert(audioWorklet.includes("sidWasmBytes"), "SID worklet must wire the embedded WASM engine");
assert(sidWasmBlob.includes("export function sidWasmBytes"), "Compiled SID WASM payload must be present");
assert(sidFilter.includes("filter8580new"), "Retained SID filter source must identify its reSID lineage");
assert(webglPresenter.includes("export class WebGLPresenter"), "Upstream WebGL presenter must be bundled");
assert(app.includes("WebGLPresenter.create"), "WebGL presenter must be the primary display path");
assert(app.includes("presentationBuffer()"), "Presented VIC-II buffer must feed WebGL");
assert(crtParams.includes("CRT_PRESETS"), "CRT preset definitions must be bundled");
assert(app.includes("presetParams(crtMode)"), "CRT presets must reach the presenter");
assert(!app.includes("frames < 3"), "The old three-frame catch-up cap must not throttle emulation after a stall");
assert(browserAudio.includes("type: 'resync'"), "SID must resync after host-side pauses and display transitions");
assert(headers.includes("/emulator/c64/*"), "Emulator-specific headers are required");
assert(headers.includes("Cross-Origin-Embedder-Policy: require-corp"), "COEP must be scoped for SharedArrayBuffer");
assert(emulation.includes('href="/emulator/c64/"'), "Emulation hub must link to the CCG browser emulator");
assert.equal(onlineLibrary.version, 1, "Online Library manifest version must be pinned");
assert(Array.isArray(onlineLibrary.entries), "Online Library manifest must contain an array (which may be empty)");
assert(!onlineLibrary.entries.some((entry) => entry.id === "ccg-emulator-test-prg" || entry.title === "CCG Emulator Test"),
  "The dummy CCG test PRG must never appear in the public catalogue");
assert(onlineLibrary.entries.every((entry) => entry.approved === true &&
  typeof entry.license === "string" && entry.license.trim() &&
  ((typeof entry.url === "string" && entry.url.startsWith("/emulator/c64/media/")) ||
   (typeof entry.dataBase64 === "string" && entry.dataBase64.length > 0))),
  "Public games need explicit redistribution approval, licence and media");
for (const [id, title] of [["zork-i", "Zork I"], ["zork-ii", "Zork II"], ["zork-iii", "Zork III"]]) {
  const entry = onlineLibrary.entries.find(item => item.id === id);
  assert(entry && entry.title === title && entry.format === "d64" &&
    entry.url === "/emulator/c64/media/" + id + ".d64",
    "Zork disk must have the exact approved title and a usable same-origin URL: " + id);
}
assert(html.includes('class="ccg-c64-panel ccg-c64-panel--library" hidden'),
  "Online Library must be hidden until approved titles are available");
assert(app.includes("onlineLibraryPanel.hidden = onlineLibraryEntries.length === 0"),
  "Approved titles must automatically reveal Online Library");

// Verify real, present disk/cartridge files and the individual permissions and
// hashes. No dummy or user-rejected media may be resurrected by a test.
for (const retiredName of ["snake64.prg", "8bit-island.prg", "meteor-storm.prg"]) {
  assert(!fs.existsSync(path.join(root, "emulator/c64/media", retiredName)),
    "A user-rejected preloaded game must not remain publicly downloadable: " + retiredName);
}
assert(onlineLibrary.entries.every((entry) =>
  !["snake64", "8bit-island", "meteor-storm", "ccg-emulator-test-prg"].includes(entry.id)),
  "Removed game titles must not return to the public Online Library");

const gameNotices = onlineLibrary.entries.some((entry) => entry.license === "MIT")
  ? read("emulator/c64/media/LICENCES.txt") : "";
const seenGameIds = new Set();
for (const entry of onlineLibrary.entries) {
  assert(!seenGameIds.has(entry.id), "Duplicate approved game ID: " + entry.id);
  seenGameIds.add(entry.id);
  assert(entry.approved === true && typeof entry.license === "string" && entry.license.trim(),
    "Public games must have a recorded redistribution permission: " + entry.id);
  assert((/^\/emulator\/c64\/media\/[A-Za-z0-9._-]+\.(?:prg|d64|d71|d81|g64|crt)$/i.test(entry.url) ||
    /^\/emulator\/c64\/media\/cartridge-replacements\/[a-z0-9-]+\.crt$/.test(entry.url)) &&
    !entry.url.includes(".."),
    "Media URL must be a safe, locally hosted game file path: " + entry.id);
  const program = fs.readFileSync(path.join(root, entry.url.slice(1)));
  assert.equal(program.length, entry.bytes, "Hosted file must match manifest byte size: " + entry.id);
  if (entry.format === "prg") {
    assert.equal(program[0] | (program[1] << 8), 0x0801,
      "PRG must contain the expected C64 BASIC load address: " + entry.id);
  } else if (entry.format === "d64") {
    assert.equal(d64Variant(program.length)?.kind, "d64",
      "Hosted D64 must have supported disk geometry (including original error-byte variants): " + entry.id);
  } else if (entry.format === "crt") {
    assert.equal(program.subarray(0, 16).toString("ascii"), "C64 CARTRIDGE   ",
      "CRT game must have Commodore cartridge header: " + entry.id);
    const hwType = program.readUInt16BE(0x16);
    assert([0, 1, 3, 5, 7, 8, 15, 17, 18, 19, 32].includes(hwType),
      "CRT game must use an emulator-supported cartridge hardware type: " + entry.id);
  }
  if (entry.sourceBlob) {
    assert(entry.license === "MIT", "Source-republished games must retain their original licence");
    assert(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(entry.source) &&
      /^[a-f0-9]{40}$/.test(entry.sourceCommit) &&
      /^[a-f0-9]{40}$/.test(entry.sourceBlob),
      "Open-source games need pinned upstream provenance: " + entry.id);
    const hash = createHash("sha1").update(`blob ${program.length}\0`).update(program).digest("hex");
    assert.equal(hash, entry.sourceBlob, "Hosted game must match original developer's binary: " + entry.id);
    assert(gameNotices.includes(entry.sourceBlob) && gameNotices.includes(entry.sourceCommit),
      "MIT game must retain its third-party licence notices: " + entry.id);
  } else {
    assert(/^[a-f0-9]{64}$/.test(entry.sha256) &&
      entry.license.includes("CCG website owner"),
      "Owner-authorised media needs the stated permission and a pinned SHA-256: " + entry.id);
    assert.equal(createHash("sha256").update(program).digest("hex"), entry.sha256,
      "Hosted game must exactly match the owner-provided disk/cartridge image: " + entry.id);
  }
}
assert(app.includes("machine.injectRun()") &&
  app.includes("await queueMedia({") &&
  app.includes("name: filename, type, bytes, sourceKey: firstKey") &&
  app.includes("}, { freshBoot: true })" ) &&
  app.includes("loadPackedGameBytes(entry, onlineLibraryPackCache)") &&
  app.includes("packed = data.entries.filter("),

  "Online Library selection must preserve media bytes and auto-start while tracking the first disk");

assert(html.includes("data-keyboard-joystick"),
  "Players must be able to use a keyboard as C64 joystick");


const ccgHome = read("home.html");
const ccgEmulationGuide = read("emulation.html");
const configuredStaticPages = JSON.parse(read("tools/seo/static-pages.json"));
const canonicalSitemap = read("sitemap-pages.xml");
const emulatorMetaTitle = html.match(/<title>([^<]+)<\/title>/)?.[1] || "";
assert(/^C64 Emulator Online/.test(emulatorMetaTitle) && /Commodore 64 Games/.test(emulatorMetaTitle),
  "Direct emulator landing page must target C64 emulator and Commodore 64 search intent");
assert(html.includes('rel="canonical" href="https://www.cheekycommodoregamer.co.uk/emulator/c64/"') &&
  html.includes('name="robots" content="index,follow'),
  "Emulator must be indexable and canonicalize directly to its own route");
assert(html.includes('<h1 class="ccg-c64-kicker">C64 Emulator') &&
  html.includes('aria-labelledby="ccg-c64-discovery-title"') &&
  html.includes("Play Commodore 64 games online"),
  "Search engines and visitors need one visible H1 and useful introductory text");
assert(html.includes('property="og:url" content="https://www.cheekycommodoregamer.co.uk/emulator/c64/"') &&
  html.includes('name="twitter:url" content="https://www.cheekycommodoregamer.co.uk/emulator/c64/"'),
  "Social sharing must always link straight to the C64 emulator, not the hub");
const ldBlock = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
assert(ldBlock, "Emulator needs search-engine readable WebApplication schema");
const ld = JSON.parse(ldBlock);
assert.equal(ld["@type"], "WebApplication");
assert.equal(ld.url, "https://www.cheekycommodoregamer.co.uk/emulator/c64/");
assert.equal(ld.offers.price, "0");
assert(configuredStaticPages.includes("emulator/c64/index.html"),
  "Sitemap generator config must include the actual emulator index.html");
assert(canonicalSitemap.includes("<loc>https://www.cheekycommodoregamer.co.uk/emulator/c64/</loc>"),
  "Published sitemap must list the canonical directory URL once");
assert.equal((canonicalSitemap.match(/<loc>https:\/\/www\.cheekycommodoregamer\.co\.uk\/emulator\/c64\/<\/loc>/g) || []).length, 1,
  "Emulator sitemap canonical must appear exactly once");
assert(ccgHome.includes('class="home-c64-emulator-promo" href="/emulator/c64/"') &&
  ccgHome.includes("Play Commodore 64 Games Online") &&
  ccgHome.includes('href="/resources/css/home-c64-emulator-promo.css"'),
  "Homepage must give users a static, crawlable C64 emulator link with intact existing tiles");
assert(ccgEmulationGuide.includes('class="emu-play-now__launch" href="/emulator/c64/"') &&
  ccgEmulationGuide.includes("<span>PLAY C64 GAMES NOW</span>"),
  "Emulation guide must have a prominent first-party interactive emulator launch link");
const homePromotionCss = read("resources/css/home-c64-emulator-promo.css");
assert(homePromotionCss.includes("home-c64-emulator-promo") &&
  homePromotionCss.includes("@media (max-width: 680px)"),
  "Home emulator promotion must remain responsive and scoped outside home thumbnail rules");

console.log("CCG browser C64 Stage 1 contract passed.");
