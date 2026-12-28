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
    let processing = false;
    let completed = false;
    const controller = new AbortController();
    const {signal} = controller;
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
      controller.abort();
      detach();
      picker.value = '';
      picker.disabled = true;
      status.textContent = 'Private folder preparation interrupted. Reopen the private rehearsal and choose your folder again.';
      reject(Error('Private folder preparation interrupted by page lifecycle'));
    }
    async function onChange() {
      // The input's disabled attribute is presentation, not transaction state.
      // A queued change must never start a second verification or replace an
      // already handed-off in-memory package.
      if (processing || completed || picker.disabled) return;
      // prepareFolder checks the count before iterating, and snapshots only
      // allowlisted File objects before its first await. Do not expand an
      // oversized directory into a second in-memory list before that check.
      const files = picker.files;
      if (!files.length) return; // Cancelling the picker is not a rejection.
      processing = true;
      picker.disabled = true;
      status.textContent = 'Verifying original files…';
      try {
        const entries = await prepareFolder(files, {signal});
        signal.throwIfAborted();
        const executable = entries.find(entry => entry.path === fixedName);
        executable.bytes = await guardFullDrop(executable.bytes);
        signal.throwIfAborted();
        const bytes = new Uint8Array(await createZip(entries).arrayBuffer());
        signal.throwIfAborted();
        completed = true;
        detach();
        picker.value = '';
        picker.disabled = true;
        status.textContent = 'Verified local files. Select Start when ready.';
        // The only destination is the runtime's in-memory virtual filesystem.
        resolve(bytes);
      } catch {
        if (completed) return; // An interrupted operation cannot re-enable the picker.
        picker.value = '';
        status.textContent = 'Folder rejected. Choose a clean, complete Windows v1.3 folder.';
        picker.disabled = false;
      } finally {
        processing = false;
      }
    }
    window.addEventListener('pagehide', onInterrupted);
    document.addEventListener('freeze', onInterrupted);
    picker.addEventListener('change', onChange);
  });
}
