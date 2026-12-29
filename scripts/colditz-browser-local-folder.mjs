// Private browser-only rehearsal. Never upload original game bytes.
// Called once by the exact derived Boxedwine shell's archive loader.
import { prepareFolder, createZip, fixedName } from './package.mjs';
import { guardFullDrop } from './drop-guard.mjs';

let requested = false;
export function prepareBrowserLocalApp() {
  if (requested) throw Error('Local package already requested');
  requested = true;
  const picker = document.getElementById('ccg-local-folder');
  const status = document.getElementById('ccg-local-status');
  if (!picker || !status) throw Error('Missing local folder controls');
  picker.disabled = false;
  status.textContent = 'Choose your clean Colditz Escape v1.3 folder. Files stay in this browser.';
  return new Promise((resolve, reject) => {
    let active = null;
    let completed = false;
    function detach() {
      picker.removeEventListener('change', onChange);
      window.removeEventListener('pagehide', onInterrupted);
      document.removeEventListener('freeze', onInterrupted);
    }
    function onInterrupted() {
      if (completed) return;
      // The old document may survive in the back/forward cache or be frozen
      // and resumed without navigating. Never complete its old initialization.
      // Reject the original one-shot loader; only a fresh document/session
      // may start over. Do not interfere with an already handed-off guest.
      completed = true;
      active?.controller.abort();
      detach();
      picker.value = '';
      picker.disabled = true;
      status.textContent = 'Private folder preparation interrupted. Reopen the private rehearsal and choose your folder again.';
      reject(Error('Private folder preparation interrupted by page lifecycle'));
    }
    async function onChange() {
      if (completed) return;
      const files = picker.files;
      if (active) {
        // A native picker can deliver another selection while the old
        // asynchronous read is finishing. Never hand off the old package or
        // read the new selection automatically. A duplicate event for the
        // same FileList is harmless; require a fresh selection after abort.
        if (!active.sameSelection()) active.controller.abort();
        return;
      }
      if (picker.disabled || !files.length) return;
      const controller = new AbortController();
      const {signal} = controller;
      const count = files.length;
      // Clearing a native input can mutate the same live FileList in place.
      // Do not enumerate an oversized selection before the verifier rejects it.
      const selected = count <= 500 ? Array.from(files) : null;
      const sameSelection = () => picker.files === files && files.length === count &&
        (!selected || selected.every((file,i)=>files[i] === file));
      const own = {sameSelection, controller};
      active = own;
      function assertSelection() {
        // Also check across each async boundary if an input reset/replacement
        // did not deliver a change event. The browser read itself is not
        // cancellable, but its bytes cannot reach the guest.
        if (!sameSelection()) controller.abort();
        signal.throwIfAborted();
      }
      picker.disabled = true;
      status.textContent = 'Verifying original files…';
      try {
        const entries = await prepareFolder(files, {signal, checkSelection:assertSelection});
        assertSelection();
        const executable = entries.find(entry => entry.path === fixedName);
        executable.bytes = await guardFullDrop(executable.bytes);
        assertSelection();
        const bytes = new Uint8Array(await createZip(entries).arrayBuffer());
        assertSelection();
        completed = true;
        detach();
        picker.value = '';
        picker.disabled = true;
        status.textContent = 'Verified local files. Select Start when ready.';
        // The only destination is the runtime's in-memory virtual filesystem.
        resolve(bytes);
      } catch {
        if (completed) return; // An interrupted operation cannot re-enable the picker.
        const replaced = signal.aborted || !sameSelection();
        picker.value = '';
        status.textContent = replaced
          ? 'Folder rejected because the selection changed. Choose your original folder again.'
          : 'Folder rejected. Choose a clean, complete Windows v1.3 folder.';
        picker.disabled = false;
      } finally {
        if (active === own) active = null;
      }
    }
    window.addEventListener('pagehide', onInterrupted);
    document.addEventListener('freeze', onInterrupted);
    picker.addEventListener('change', onChange);
  });
}
