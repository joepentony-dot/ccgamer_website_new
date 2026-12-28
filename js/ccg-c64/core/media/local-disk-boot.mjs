// An exact, locally supplied disk needs a different BASIC command sequence
// from generic LOAD"*"/RUN. This does not identify any ranked media or grant
// score eligibility. Do not persist this qualification to a saved game.
const ACCEPTED_BYTES = 174848;
export const LOCAL_AZTEC_DISK_SHA256 = 'f9157e8ddcf63f01c0266ee7ca80a4efa6b481ec08896c7271a2ae1aa69c0e94';
export function isLocalDirectoryBootCandidate(media) {
  return media?.type === 'd64' && media.freshBoot === true &&
    !media.sourceKey && !media.gameKey && media.bytes instanceof Uint8Array &&
    media.bytes.length === ACCEPTED_BYTES;
}
export function createLocalDiskBootController({ subtle = globalThis.crypto?.subtle } = {}) {
  let mounted = null, revision = 0;
  // The caller supplies only bytes from the current fresh local-file request.
  // A filename, catalogue claim or saved-game field never selects this path.
  async function verify(media) {
    if (!isLocalDirectoryBootCandidate(media) || !subtle) return false;
    try {
      const digest = await subtle.digest('SHA-256', media.bytes);
      return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('') === LOCAL_AZTEC_DISK_SHA256;
    } catch { return false; }
  }
  function steps(directoryBoot = false) {
    return [
      { ready: true },
      { type: directoryBoot ? 'LOAD"-AZTEC CHALLENGE",8,1\r' : 'LOAD"*",8,1\r' },
      { loadDone: true },
      { type: directoryBoot ? 'SYS4096\r' : 'RUN\r' },
      { postRun: 'disk' },
    ];
  }
  function remember(machine, disk, gameKey) {
    mounted = { machine, disk, gameKey };
  }
  function canRestart(machine, gameKey) {
    const disk = machine?.currentD64;
    return !!(mounted && mounted.machine === machine && mounted.disk === disk &&
      mounted.gameKey === gameKey && disk?.writeProtected === true &&
      disk.dirty === false && machine.truedriveEnabled === false);
  }
  return Object.freeze({ verify, steps, remember, canRestart, get revision(){ return revision; }, clear(){ mounted = null; revision++; } });
}
