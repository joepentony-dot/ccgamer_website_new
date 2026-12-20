// Private qualification only. The v1.3 engine has a fixed 189-entry room-object
// table; its original no-slot branch logs and then decrements the inventory.
// Retain the item on that branch, without changing the object table, assets,
// selected item, successful drop/pickup path, cheat, or save layout.
// Corresponding GPLv3 upstream logic: v1.3 main.c lines 850-883.
// The public package and previous fixed executable remain unchanged.
import { fixedDigest, digest } from '../games/ccg-games/colditz-exploration/package.mjs';

export const guardedDigest = 'fe072f8e2e6e2731d3ded12a0db56ead58826fe5573f9fe172d9a79ddcdaf951';
const hex = value => Uint8Array.from(value.match(/../g), x => parseInt(x, 16));
const off = va => va - 0x401000 + 0x400;
const encoder = new TextEncoder();

function writeExact(bytes, offset, before, after) {
  if (before.length !== after.length || before.some((b,i) => bytes[offset+i] !== b)) {
    throw Error('Unexpected drop-guard input bytes');
  }
  bytes.set(after, offset);
}
export async function guardFullDrop(input) {
  if (!(input instanceof Uint8Array) || input.length !== 623616 || await digest(input) !== fixedDigest) {
    throw Error('Drop guard requires exact previously verified fixed executable');
  }
  const bytes = Uint8Array.from(input);
  // Extend only into unused executable section padding. The existing cheat
  // stub is untouched. The redirected call and new stub are position-relative
  // and do not overlap any PE base-relocation entries.
  writeExact(bytes, 0x200, hex('bfc90300'), hex('cdc90300'));
  // Failed allocation only: jump to stub, log via original function, discard
  // its two arguments, and jump to shared cleanup after the decrement.
  // Successful allocation still jumps directly to the original decrement.
  writeExact(bytes, off(0x41e197), hex('e8a413ffff'), hex('e924f80100'));
  writeExact(bytes, off(0x43d9c0), new Uint8Array(13), hex('e87b1bfdff83c408e90108feff'));
  const before = encoder.encode('Could not find any free prop variable => discarding prop.\n');
  const after = new Uint8Array(before.length);
  after.set(encoder.encode('No free world item slot; item kept in inventory.\n'));
  writeExact(bytes, 0x6e15c, before, after);
  if (await digest(bytes) !== guardedDigest) throw Error('Guarded executable checksum mismatch');
  return bytes;
}
