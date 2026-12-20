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
  return new Promise(resolve => {
    picker.addEventListener('change', async () => {
      const files = [...picker.files];
      if (!files.length || picker.disabled) return;
      picker.disabled = true;
      status.textContent = 'Verifying original files…';
      try {
        const entries = await prepareFolder(files);
        const executable = entries.find(entry => entry.path === fixedName);
        executable.bytes = await guardFullDrop(executable.bytes);
        const bytes = new Uint8Array(await createZip(entries).arrayBuffer());
        picker.value = '';
        status.textContent = 'Verified local files. Select Start when ready.';
        // The only destination is the runtime's in-memory virtual filesystem.
        resolve(bytes);
      } catch {
        picker.value = '';
        status.textContent = 'Folder rejected. Choose a clean, complete Windows v1.3 folder.';
        picker.disabled = false;
      }
    });
  });
}
