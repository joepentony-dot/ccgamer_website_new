import { prepareFolder, createZip } from './package.mjs';
const input=document.getElementById('folder'), status=document.getElementById('status');
const build=document.getElementById('build'), download=document.getElementById('download');
let url=null, active=null, suspended=false;
function clear() {
  // Invalidate both completed downloads and unfinished local reads. A File
  // read already in progress cannot be interrupted, but prepareFolder will
  // discard its result and refuse to open the remaining files.
  active?.abort();
  active=null;
  if (url) URL.revokeObjectURL(url);
  url=null; download.hidden=true; download.removeAttribute('href');
}
input.addEventListener('change',()=>{
  if(suspended) return;
  clear(); input.disabled=false; build.disabled=!input.files.length;
  status.textContent=input.files.length?'Folder selected. Verify and prepare the package.':'Choose the original game folder.';
});
build.addEventListener('click',async()=>{
  // A queued click must not start a second verification while the current
  // transaction owns the picker, nor restart it on a hidden document.
  if(suspended || active || build.disabled || input.disabled || !input.files.length) return;
  clear();
  const own=new AbortController();
  active=own; build.disabled=true; input.disabled=true;
  status.textContent='Verifying the game files locally…';
  try {
    const entries=await prepareFolder(input.files,{signal:own.signal});
    if(active!==own || suspended || own.signal.aborted) return;
    url=URL.createObjectURL(createZip(entries));
    download.href=url; download.hidden=false;
    status.textContent='Verified package ready. Download it for the emulator compatibility test.';
  } catch(error) {
    if(active===own) status.textContent=error instanceof Error?error.message:'Unable to prepare the folder.';
  } finally {
    if(active===own){
      active=null; input.disabled=false; build.disabled=!input.files.length;
    }
  }
});
window.addEventListener('pagehide',()=>{
  suspended=true;
  clear(); input.value=''; input.disabled=true; build.disabled=true;
});
window.addEventListener('pageshow',event=>{
  if(event.persisted){
    // A restored document has no old package or folder authorization.
    suspended=false; input.value=''; input.disabled=false; build.disabled=true;
    status.textContent='Choose the original game folder again before preparing a package.';
  }
});
