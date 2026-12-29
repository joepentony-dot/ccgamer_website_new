import { prepareFolder, createZip } from './package.mjs';
const input=document.getElementById('folder'), status=document.getElementById('status');
const build=document.getElementById('build'), download=document.getElementById('download');
let url=null, active=null, preparedSelection=null, pageHidden=false, frozen=false;
const suspended=()=>pageHidden||frozen;
function clear() {
  // Invalidate both completed downloads and unfinished local reads. A File
  // read already in progress cannot be interrupted, but prepareFolder will
  // discard its result and refuse to open the remaining files.
  active?.abort();
  active=null;
  if (url) URL.revokeObjectURL(url);
  url=null; preparedSelection=null; download.hidden=true; download.removeAttribute('href');
}
input.addEventListener('change',()=>{
  if(suspended()) return;
  clear(); input.disabled=false; build.disabled=!input.files.length;
  status.textContent=input.files.length?'Folder selected. Verify and prepare the package.':'Choose the original game folder.';
});
function rejectChangedSelection(){
  clear(); input.value=''; input.disabled=false; build.disabled=true;
  status.textContent='Folder rejected because the selection changed. Choose your original folder again.';
}
download.addEventListener('click',event=>{
  if(url && !preparedSelection()){
    event.preventDefault();
    rejectChangedSelection();
  }
});
build.addEventListener('click',async()=>{
  // A queued click must not start a second verification while the current
  // transaction owns the picker, nor restart it on a hidden document.
  if(suspended() || active || build.disabled || input.disabled || !input.files.length) return;
  clear();
  const own=new AbortController(), files=input.files, count=files.length;
  // Chromium may retain the same live FileList object when its value clears.
  // Snapshot bounded File identities, not merely the container reference.
  const selected=count<=500?Array.from(files):null;
  const sameSelection=()=>input.files===files && files.length===count &&
    (!selected || selected.every((file,i)=>files[i]===file));
  function assertSelection(){
    if(!sameSelection()) own.abort();
    own.signal.throwIfAborted();
  }
  active=own; build.disabled=true; input.disabled=true;
  status.textContent='Verifying the game files locally…';
  try {
    const entries=await prepareFolder(files,{signal:own.signal,checkSelection:assertSelection});
    if(active!==own || suspended()) return;
    assertSelection();
    url=URL.createObjectURL(createZip(entries));
    preparedSelection=sameSelection;
    download.href=url; download.hidden=false;
    status.textContent='Verified package ready. Download it for the emulator compatibility test.';
  } catch(error) {
    if(active===own){
      if(own.signal.aborted || !sameSelection()) rejectChangedSelection();
      else status.textContent=error instanceof Error?error.message:'Unable to prepare the folder.';
    }
  } finally {
    if(active===own){
      active=null; input.disabled=false; build.disabled=!input.files.length;
    }
  }
});
function suspendPreparation(){
  clear(); input.value=''; input.disabled=true; build.disabled=true;
  status.textContent='Local preparation interrupted. Choose the original game folder again after returning.';
}
function restorePreparation(){
  // A resume can precede BFCache pageshow (or vice versa). Do not rearm
  // until both lifecycle interruptions have cleared, and never reuse a
  // previous folder selection, in-flight verification or generated ZIP.
  if(suspended()) return;
  input.value=''; input.disabled=false; build.disabled=true;
  status.textContent='Choose the original game folder again before preparing a package.';
}
window.addEventListener('pagehide',()=>{
  pageHidden=true;
  suspendPreparation();
});
window.addEventListener('pageshow',event=>{
  if(event.persisted && pageHidden){
    pageHidden=false;
    restorePreparation();
  }
});
document.addEventListener('freeze',()=>{
  frozen=true;
  suspendPreparation();
});
document.addEventListener('resume',()=>{
  if(!frozen) return;
  frozen=false;
  restorePreparation();
});
