"""Private qualification helper for one freshly exported first-slot save.

No untrusted general save parser, no arbitrary guest path, no public endpoint
or persistence. Use only with a save produced by the owner's own isolated
Colditz session and an independently recorded exact SHA-256.
"""
import base64
import binascii
import hashlib
import os
from pathlib import Path
import re
import stat

SIZE = 100202
WIRE_LENGTH = 4 * ((SIZE + 2) // 3)
SLOT = "colditz_01.sav"
SHA = re.compile(r"[a-f0-9]{64}")


class UnverifiedLinkedCheckpoint(ValueError):
    """Our exclusive link succeeded, but its final receipt did not complete."""

    def __init__(self, path, directory, staged, pending_staging=None):
        message = "Final private checkpoint could not be verified; checkpoint may already exist. Locate and verify before retrying"
        if pending_staging is not None:
            message += (f"; staging alias {pending_staging} could not be removed. "
                        "Resolve that alias in the original private directory before confirmation; "
                        "never remove the named checkpoint")
        super().__init__(message)
        # Identity only: do not retain save bytes or an open descriptor here.
        self.linked = (path, directory, staged, pending_staging)


def verify_generated_save(path: Path, expected_sha: str) -> bytes:
    """Read one explicitly selected, independently pinned original checkpoint.

    Reject observable source-path changes, including an identical-byte file
    substituted at the selected name. The immutable verified snapshot is what
    the later pre-Start import uses; this is not a guarantee against a rename
    after the verification completes, nor proof of an actual gameplay Save.
    """
    if not isinstance(expected_sha, str) or not SHA.fullmatch(expected_sha):
        raise ValueError("A regular local generated-save file and exact SHA-256 are required")
    path = path.absolute()

    def identity(info):
        return (info.st_dev, info.st_ino, info.st_mode, info.st_size,
                info.st_mtime_ns, info.st_ctime_ns)

    def named_stat():
        # Do not canonicalize an alias into a different, silently accepted
        # selection. Reject both final and intermediate symlinks and '..'.
        info = path.lstat()
        if (stat.S_ISREG(info.st_mode) and path.resolve(strict=True) == path
                and ".." not in path.parts):
            return info
        raise ValueError("A regular local generated-save file without aliases is required")

    try:
        initial_info = named_stat()
        initial = identity(initial_info)
    except (OSError, RuntimeError) as exc:
        raise ValueError("A regular local generated-save file is required") from exc
    if initial_info.st_size != SIZE:
        raise ValueError("Only the qualified first-slot save size is accepted")
    # Bound the opened-file read even if its size changes. Compare the
    # selected name and descriptor before and after reading/hash verification.
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_BINARY", 0)
    try:
        with os.fdopen(os.open(path, flags), "rb") as stream:
            opened = identity(os.fstat(stream.fileno()))
            if opened != initial or identity(named_stat()) != opened:
                raise ValueError("Generated save selection changed during open")
            data = stream.read(SIZE + 1)
            if len(data) != SIZE or hashlib.sha256(data).hexdigest() != expected_sha:
                raise ValueError("Generated save checksum mismatch")
            if identity(os.fstat(stream.fileno())) != opened or identity(named_stat()) != opened:
                raise ValueError("Generated save selection changed during verification")
    except (OSError, RuntimeError) as exc:
        raise ValueError("Generated save selection changed or is unavailable") from exc
    return data


def _require_verified_snapshot(data: bytes, expected_sha: str):
    # The regular-file reader and browser export both return immutable bytes.
    # Require that exact type: a caller-owned bytearray/memoryview can change
    # between hashing, disk/driver transfer and final readback comparison.
    # Do not copy or silently accept a different snapshot after verification.
    if (type(data) is not bytes or not isinstance(expected_sha, str) or
            not SHA.fullmatch(expected_sha) or len(data) != SIZE or
            hashlib.sha256(data).hexdigest() != expected_sha):
        raise ValueError("Generated save checksum mismatch; immutable exact bytes required")


def preload_first_slot(page, data: bytes, expected_sha: str):
    """Only before Start. No runtime/guest disk injection after launch."""
    _require_verified_snapshot(data, expected_sha)
    return page.evaluate("""async ({data,sha}) => {
      if (typeof ROOT !== 'string' || ROOT !== '/root/app/ccg-colditz-private.zip')
        throw Error('Unexpected private root');
      const dir = ROOT + '/home/username/.wine/drive_c/files';
      const path = dir + '/colditz_01.sav';
      const start = document.getElementById('startbtn');
      let started = false, interrupted = false;
      const markStarted = () => { started = true; };
      const markInterrupted = () => { interrupted = true; };
      function assertSafeSlot() {
        if (interrupted) throw Error('Save preload interrupted by page lifecycle; start a fresh private session');
        // The pinned shell sets awaitingStart only after filesystem setup,
        // and sets isRunning before hiding Start. An enabled/visible button
        // by itself is not a runtime readiness receipt. Missing or
        // contradictory flags fail closed, including after the async digest.
        if (typeof isRunning !== 'boolean' || isRunning ||
            typeof awaitingStart !== 'boolean' || !awaitingStart ||
            started || !start || start !== document.getElementById('startbtn') ||
            !start.isConnected || start.disabled || start.hidden ||
            start.style.display === 'none' || !start.getClientRects().length ||
            ROOT !== '/root/app/ccg-colditz-private.zip')
          throw Error('Save must be preloaded before Start');
        if (FS.analyzePath(path).exists) throw Error('Refusing to overwrite existing save');
      }
      assertSafeSlot();
      // Transfer a bounded canonical base64 string through the local browser
      // driver, not a 100,202-element JSON number array. The original save
      // bytes and digest are unchanged. This is not encryption.
      let decoded;
      if (typeof data !== 'string' || data.length !== 133604)
        throw Error('Save checksum mismatch');
      try { decoded = atob(data); }
      catch (_) { throw Error('Save checksum mismatch'); }
      if (decoded.length !== 100202 || btoa(decoded) !== data)
        throw Error('Save checksum mismatch');
      const bytes = Uint8Array.from(decoded, c => c.charCodeAt(0));
      const hex = b => [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
      start.addEventListener('click', markStarted, true);
      // A suspended/BFCache document may keep the same Start flags and slot.
      // Never commit an import whose verification crossed that lifecycle.
      window.addEventListener('pagehide', markInterrupted);
      document.addEventListener('freeze', markInterrupted);
      try {
        if (bytes.length !== 100202 || hex(await crypto.subtle.digest('SHA-256',bytes)) !== sha)
          throw Error('Save checksum mismatch');
        // SHA-256 is async: Start may have been clicked or another import may
        // have created the slot while it ran. Recheck both before any write.
        // The commit and exact readback are synchronous, with no await between.
        assertSafeSlot();
        FS.mkdirTree(dir);
        // Emscripten FS uses Linux numeric O_WRONLY | O_CREAT | O_EXCL.
        // Do not use a truncating mode or depend on 'wx' string support.
        FS.writeFile(path, bytes, {flags:1|64|128});
        const readback = FS.readFile(path);
        if (readback.length !== bytes.length || !readback.every((value,i)=>value===bytes[i]))
          throw Error('Save readback mismatch');
        return {slot:'colditz_01.sav',size:readback.length,sha};
      } finally {
        window.removeEventListener('pagehide', markInterrupted);
        document.removeEventListener('freeze', markInterrupted);
        start.removeEventListener('click', markStarted, true);
      }
    }""", {"data":base64.b64encode(data).decode("ascii"), "sha":expected_sha})


def read_first_slot(page, imported_sha=None):
    """Read (never write) the exact native first slot after a manual in-game Save.

    A stable snapshot and hash do not establish which gameplay milestone was
    saved. The operator must record the actual HUD and ordinary Load result.
    """
    snapshot = page.evaluate("""async () => {
      const root = '/root/app/ccg-colditz-private.zip';
      const path = root + '/home/username/.wine/drive_c/files/colditz_01.sav';
      let interrupted = false;
      const markInterrupted = () => { interrupted = true; };
      // Compare the observable virtual-file identity as well as its bytes.
      // Reading may update atime, so deliberately exclude it. This is not
      // a guest Save receipt until the manual gameplay checks also pass.
      function slotIdentity() {
        const info = FS.lstat(path);
        if (!FS.isFile(info.mode) || info.size !== 100202)
          throw Error('Expected regular first-slot save of qualified size');
        const stamp = value => value instanceof Date ? value.getTime() :
          typeof value === 'number' ? value : NaN;
        const identity = [info.dev, info.ino, info.mode, info.size,
                          stamp(info.mtime), stamp(info.ctime)];
        if (!identity.every(Number.isSafeInteger))
          throw Error('Cannot verify first-slot save identity');
        return identity;
      }
      function sameIdentity(first, second) {
        return first.every((value,i) => value === second[i]);
      }
      const changed = () => Error('Save changed during export; retry after Save finishes');
      function readSlot(expectedIdentity) {
        if (interrupted) throw Error('Save export interrupted by page lifecycle; reverify the private session and Save');
        if (typeof ROOT !== 'string' || ROOT !== root)
          throw Error('Unexpected private root');
        const start = document.getElementById('startbtn');
        // A loading or failed archive setup can disable/hide Start without
        // launching the emulator. Require the pinned shell's positive
        // accepted-Start state on both reads, not merely UI ineligibility.
        // This does not prove a guest Save: the manual caller still verifies
        // the game window, ordinary Save and isolation separately.
        if (typeof isRunning !== 'boolean' || !isRunning ||
            typeof awaitingStart !== 'boolean' || awaitingStart ||
            !start || (start.getClientRects().length && !start.disabled &&
                        !start.hidden && start.style.display !== 'none'))
          throw Error('Export requires completed Start');
        const identity = slotIdentity();
        // If a new inode or rewrite arrived during hashing, don't even open
        // it as part of the old receipt. Require a fresh explicit export.
        if (expectedIdentity && !sameIdentity(expectedIdentity, identity))
          throw changed();
        const stream = FS.open(path, 0);
        let bytes;
        try {
          if (!FS.isFile(stream.node.mode))
            throw Error('Expected regular first-slot save');
          if (!sameIdentity(identity, slotIdentity())) throw changed();
          bytes = new Uint8Array(100203);
          if (FS.read(stream, bytes, 0, bytes.length, 0) !== 100202)
            throw Error('Unexpected first-slot read length');
        } finally {
          FS.close(stream);
        }
        if (!sameIdentity(identity, slotIdentity())) throw changed();
        return {bytes:bytes.slice(0, 100202),identity};
      }
      // Do not join two otherwise equal reads across an observed suspension
      // or pagehide. The old document may restore with identical endpoint
      // bytes/flags; a fresh explicit export is required instead.
      window.addEventListener('pagehide', markInterrupted);
      document.addEventListener('freeze', markInterrupted);
      try {
        const {bytes,identity} = readSlot();
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        const recheck = readSlot(identity);
        if (!bytes.every((value,i) => value === recheck.bytes[i]))
          throw changed();
        const sha = [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
        // Avoid spreading the complete save onto the JS call stack and avoid
        // allocating a JSON number per byte in the driver. A short-lived
        // binary string stays entirely in this private local browser session.
        let binary = '';
        for (let i = 0; i < bytes.length; i += 8192)
          binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return {slot:'colditz_01.sav',data:btoa(binary),sha};
      } finally {
        window.removeEventListener('pagehide', markInterrupted);
        document.removeEventListener('freeze', markInterrupted);
      }
    }""")
    if not isinstance(snapshot, dict) or snapshot.get("slot") != SLOT:
        raise ValueError("Unexpected first-slot export")
    encoded = snapshot.get("data")
    sha = snapshot.get("sha")
    if (not isinstance(encoded, str) or len(encoded) != WIRE_LENGTH or
            not isinstance(sha, str) or not SHA.fullmatch(sha)):
        raise ValueError("Malformed first-slot export")
    try:
        data = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error) as exc:
        raise ValueError("Malformed first-slot export") from exc
    # validate=True rejects non-alphabet bytes, but can still accept
    # noncanonical padding bits. Never accept a different wire encoding or
    # a different byte count as a valid original snapshot.
    if len(data) != SIZE or base64.b64encode(data).decode("ascii") != encoded:
        raise ValueError("Malformed first-slot export")
    if hashlib.sha256(data).hexdigest() != sha:
        raise ValueError("Export checksum mismatch")
    if imported_sha is not None and sha == imported_sha:
        raise ValueError("First slot still matches imported checkpoint or last preserved checkpoint; no new Save verified")
    return data, sha


def validate_export_target(path: Path, repository: Path):
    """Reject unsafe or occupied locations before beginning a gameplay session."""
    return _validated_export_target(path, repository)[0]


def prepare_export_target(path: Path, repository: Path):
    """Capture the intended private destination before a manual gameplay interval."""
    return _validated_export_target(path, repository)


def _validated_export_target(path: Path, repository: Path, *, require_new=True):
    """Return the private destination and the identity observed at preflight."""
    if os.name != "posix":
        raise ValueError("Checkpoint preservation requires the POSIX private rehearsal host")
    path = path.absolute()
    parent = path.parent.resolve(strict=True)
    if path.parent != parent or parent == repository.resolve() or repository.resolve() in parent.parents:
        raise ValueError("Choose an existing private directory outside the repository, without aliases")
    if path.suffix.lower() != ".sav":
        raise ValueError("Checkpoint filename must end in .sav")
    info = parent.stat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise ValueError("Checkpoint directory must be owned by you and private (0700)")
    if require_new and (path.exists() or path.is_symlink()):
        raise FileExistsError("Refusing to replace an existing checkpoint")
    return path, info


def _assert_export_directory(path, repository, directory_fd, preflight):
    """Reject observable parent replacement, relocation or permission changes.

    The opened descriptor anchors all filesystem mutations; this check also
    verifies that it still names the intended private location. As with any
    pathname check, it cannot exclude a rename by another process between
    observations. Do not move/change the directory during a rehearsal.
    """
    try:
        parent = path.parent.resolve(strict=True)
        repo = repository.resolve(strict=True)
        opened = os.fstat(directory_fd)
        named = path.parent.stat(follow_symlinks=False)
        if (parent != path.parent or parent == repo or repo in parent.parents or
                not os.path.samestat(preflight, opened) or
                not os.path.samestat(opened, named) or
                not stat.S_ISDIR(opened.st_mode) or opened.st_uid != os.getuid() or
                opened.st_mode & 0o077):
            raise ValueError("Checkpoint directory changed; choose a stable private directory")
    except OSError as exc:
        raise ValueError("Checkpoint directory changed; choose a stable private directory") from exc


def _verify_linked_checkpoint(path, directory_fd, staged, data, *, sync_file=False):
    """Read back the final private name, not just the temporary inode.

    Fail closed on an observable replacement, alias, mode change, or content
    change. This is a bounded verification of the observed destination, not
    a guarantee that another process cannot change it after the receipt.
    """
    def valid(info):
        return (os.path.samestat(staged, info) and stat.S_ISREG(info.st_mode) and
                info.st_uid == os.getuid() and stat.S_IMODE(info.st_mode) == 0o600 and
                info.st_size == SIZE)
    flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
    fd = os.open(path.name, flags, dir_fd=directory_fd)
    with os.fdopen(fd, "rb") as stream:
        before = os.fstat(stream.fileno())
        if not valid(before) or stream.read(SIZE + 1) != data:
            raise ValueError("Linked checkpoint identity, permissions or bytes changed")
        if sync_file:
            os.fsync(stream.fileno())
        after = os.fstat(stream.fileno())
        named = os.stat(path.name, dir_fd=directory_fd, follow_symlinks=False)
        if (not valid(after) or not valid(named) or
                before.st_mtime_ns != after.st_mtime_ns or before.st_ctime_ns != after.st_ctime_ns or
                after.st_mtime_ns != named.st_mtime_ns or after.st_ctime_ns != named.st_ctime_ns):
            raise ValueError("Linked checkpoint changed during verification")


def preserve_checkpoint(path: Path, data: bytes, sha: str, repository: Path, *, prepared=None):
    """Atomically create a new private checkpoint, never overwrite an older one.

    POSIX local rehearsal only; explicit existing private directory, no upload.
    """
    import secrets
    _require_verified_snapshot(data, sha)
    path, preflight = _validated_export_target(path, repository)
    if prepared is not None:
        intended_path, intended_directory = prepared
        if path != intended_path or not os.path.samestat(preflight, intended_directory):
            raise ValueError("Checkpoint directory changed since selection; explicitly select a new private destination")
        preflight = intended_directory
    # Anchor the temp file, exclusive link and cleanup to one opened private
    # directory. Never truncate a previous checkpoint or follow a final alias.
    directory_fd = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    temp = None
    try:
        _assert_export_directory(path, repository, directory_fd, preflight)
        name = ".colditz-checkpoint-" + secrets.token_hex(16)
        fd = os.open(name, os.O_RDWR | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW,
                     0o600, dir_fd=directory_fd)
        temp = name
        with os.fdopen(fd, "w+b") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
            stream.seek(0)
            if stream.read(SIZE + 1) != data:
                raise ValueError("Private export readback mismatch")
            staged = os.fstat(stream.fileno())
        # Atomic non-replacing link, including against concurrent exports
        # or a dangling symlink at the destination.
        _assert_export_directory(path, repository, directory_fd, preflight)
        os.link(temp, path.name, src_dir_fd=directory_fd, dst_dir_fd=directory_fd,
                follow_symlinks=False)
        try:
            os.fsync(directory_fd)
            _assert_export_directory(path, repository, directory_fd, preflight)
            # Remove only our staging name. Verify the final name after
            # cleanup and synchronize the directory entry before a receipt.
            os.unlink(temp, dir_fd=directory_fd)
            temp = None
            os.fsync(directory_fd)
            _verify_linked_checkpoint(path, directory_fd, staged, data)
            _assert_export_directory(path, repository, directory_fd, preflight)
        except (OSError, ValueError) as exc:
            # The link succeeded; never erase the named checkpoint or issue
            # a success receipt for a changed/unverified final destination.
            # The caller retains the original verified snapshot in memory.
            # Final cleanup must not mask the successful-link identity with
            # an ordinary OSError: the caller would retry creation instead
            # of confirming the already-linked checkpoint. If cleanup still
            # fails, retain the exact staging name and require explicit
            # resolution before issuing a receipt; do not delete the final name.
            pending_staging = temp
            temp = None
            if pending_staging is not None:
                try:
                    os.unlink(pending_staging, dir_fd=directory_fd)
                except FileNotFoundError:
                    pending_staging = None
                except OSError:
                    pass
                else:
                    pending_staging = None
            raise UnverifiedLinkedCheckpoint(path, preflight, staged, pending_staging) from exc
    finally:
        try:
            if temp is not None:
                os.unlink(temp, dir_fd=directory_fd)
        finally:
            os.close(directory_fd)
    return {"slot": SLOT, "size": SIZE, "sha": sha}


def confirm_linked_checkpoint(path: Path, data: bytes, sha: str, repository: Path, *, prepared, linked):
    """Explicitly retry only the receipt of our earlier successful link.

    No creation, overwriting, unlinking or replacement. An occupied destination
    from another attempt is never eligible. Re-establish the original private
    directory and the exact linked inode, bytes, permissions and synchronization
    before acknowledging the already-preserved snapshot.
    """
    _require_verified_snapshot(data, sha)
    path, preflight = _validated_export_target(path, repository, require_new=False)
    intended_path, intended_directory = prepared
    linked_path, linked_directory, staged, pending_staging = linked
    if (path != intended_path or path != linked_path or
            not os.path.samestat(preflight, intended_directory) or
            not os.path.samestat(preflight, linked_directory)):
        raise ValueError("Checkpoint directory changed; cannot confirm prior link")
    directory_fd = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        _assert_export_directory(path, repository, directory_fd, preflight)
        # Confirmation never removes even the original staging name. The
        # operator must resolve failed cleanup in the private directory; if
        # another file now occupies the name, do not treat that as resolved.
        if pending_staging is not None:
            try:
                os.stat(pending_staging, dir_fd=directory_fd, follow_symlinks=False)
            except FileNotFoundError:
                pass
            else:
                raise ValueError("Unresolved staging alias; resolve it in the private directory before confirming")
        # Retry synchronization only on the original directory and exact file.
        # The final readback checks inode, file type, mode, size and exact
        # immutable bytes; an observable different inode is rejected even
        # when it contains identical bytes.
        os.fsync(directory_fd)
        _verify_linked_checkpoint(path, directory_fd, staged, data, sync_file=True)
        _assert_export_directory(path, repository, directory_fd, preflight)
    finally:
        os.close(directory_fd)
    return {"slot": SLOT, "size": SIZE, "sha": sha}
