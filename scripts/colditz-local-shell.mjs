// Derive a private, local-folder-only shell from exact verified upstream files.
// No public runtime, game data, third-party uploads or service worker.
import { createHash } from 'node:crypto';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const upstreamShellSHA = '037e856f44acbcc3854b9aaece0a4c36f4b1ca12fc34a1fa9635e3c5509abbbb';
export const upstreamHtmlSHA = 'e948d6f905189bb8d5fe956a4cf1fb5ab802a3123ca9c7c61da76c9c47d8e466';
const archiveBranch = 'function buildAppFileSystem(callback) {';
const privateBranch = `function buildAppFileSystem(callback) {
            // The private local-only shell never fetches application bytes.
            if (Config.appZipFile !== "ccg-colditz-private.zip" || Config.appPayload.length || Config.extract) {
                failArchiveSetup(new Error("Unexpected private local application parameters"));
                return;
            }
            import("./ccg-local-folder.mjs").then(module => module.prepareBrowserLocalApp())
                .then(bytes => prepareDemoArchive(Config.appZipFile, bytes, Config.extractedAppDir))
                .then(callback).catch(failArchiveSetup);
        }
        `;
const controls = '<div id=controls class=emscripten>';
const localControls = '<section id="ccg-local-preparation"><label for="ccg-local-folder">Your original Colditz Escape folder</label> <input id="ccg-local-folder" type="file" webkitdirectory multiple disabled><p id="ccg-local-status" role="status">Preparing private emulator…</p></section>';
function replaceOnce(source, before, after) {
  if (source.split(before).length !== 2) throw Error('Unexpected upstream shell layout');
  return source.replace(before, after);
}
export function deriveLocalFolderRuntime(files) {
  const shell = files.get('boxedwine-shell.js'), html = files.get('boxedwine.html');
  if (!shell || !html || sha(shell) !== upstreamShellSHA || sha(html) !== upstreamHtmlSHA) {
    throw Error('Local-folder mode requires exact pinned upstream shell and HTML');
  }
  const next = new Map(files);
  const originalShell = shell.toString('utf8');
  const start = originalShell.indexOf(archiveBranch);
  const end = originalShell.indexOf('// Only disc 1 is loaded before starting.', start);
  if (start < 0 || end < start || originalShell.indexOf(archiveBranch, start + 1) >= 0) throw Error('Unexpected archive loader');
  next.set('boxedwine-shell.js', Buffer.from(originalShell.slice(0,start) + privateBranch + originalShell.slice(end)));
  next.set('boxedwine.html', Buffer.from(replaceOnce(html.toString('utf8'), controls, localControls + controls)));
  return next;
}
