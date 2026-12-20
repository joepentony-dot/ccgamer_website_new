import { prepareFolder, createZip } from './package.mjs';
const input=document.getElementById('folder'), status=document.getElementById('status');
const build=document.getElementById('build'), download=document.getElementById('download');
let url=null, generation=0;
function clear() {
  generation++;
  if (url) URL.revokeObjectURL(url);
  url=null; download.hidden=true; download.removeAttribute('href');
}
input.addEventListener('change',()=>{
  clear(); build.disabled=!input.files.length;
  status.textContent=input.files.length?'Folder selected. Verify and prepare the package.':'Choose the original game folder.';
});
build.addEventListener('click',async()=>{
  clear(); const own=generation; build.disabled=true; input.disabled=true;
  status.textContent='Verifying the game files locally…';
  try {
    const entries=await prepareFolder(Array.from(input.files));
    if(own!==generation) return;
    url=URL.createObjectURL(createZip(entries));
    download.href=url; download.hidden=false;
    status.textContent='Verified package ready. Download it for the emulator compatibility test.';
  } catch(error) {
    if(own===generation) status.textContent=error instanceof Error?error.message:'Unable to prepare the folder.';
  } finally {
    if(own===generation){input.disabled=false; build.disabled=!input.files.length;}
  }
});
window.addEventListener('pagehide',clear);
window.addEventListener('pageshow',event=>{
  if(event.persisted){input.disabled=false; build.disabled=!input.files.length; status.textContent='Prepare the package again before downloading.';}
});
