// Immutable source revision and conservative ref-update recovery for all publisher writers.
const SHA = /^[a-f0-9]{40}$/;

export async function readPublishingHead(request, branch) {
  const branchPath = branch.split('/').map(encodeURIComponent).join('/');
  const head = (await request(`/git/ref/heads/${branchPath}`))?.object?.sha;
  if (!SHA.test(head || '')) throw new Error('Could not verify the current publishing revision. Nothing was published.');
  return head;
}

export async function advancePublishingRef({ request, branch, baseSha, commitSha, fallback }) {
  if (!SHA.test(baseSha || '') || !SHA.test(commitSha || '')) throw new Error('Invalid publishing revision.');
  const head = await readPublishingHead(request, branch);
  if (head !== baseSha) throw new Error('The repository changed during publishing. Your form is still here; refresh and review the latest content before retrying.');
  const branchPath = branch.split('/').map(encodeURIComponent).join('/');
  try {
    await request(`/git/refs/heads/${branchPath}`, {
      method: 'PATCH', body: { sha: commitSha, force: false }
    });
    return { mode: 'direct', commitSha };
  } catch (error) {
    // A lost response can mean the write succeeded. Never create a second PR blindly.
    const current = await readPublishingHead(request, branch);
    if (current === commitSha) return { mode: 'direct', commitSha };
    if (current !== baseSha) throw new Error('The repository changed during publishing. Refresh and review before retrying.');
    // Only a definitive rejection on the original revision can enter the existing review path.
    if (branch === 'main' && [403, 422].includes(error.status) && typeof fallback === 'function') {
      return fallback();
    }
    throw new Error('Publishing could not be confirmed. Check GitHub before retrying; no fallback submission was created.', { cause: error });
  }
}

/** Compare JSON data independently of object property order (array order remains significant). */
export function sameGameRecord(left, right) {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length &&
      left.every((value, index) => sameGameRecord(value, right[index]));
  }
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length &&
    keys.every(key => Object.hasOwn(right, key) && sameGameRecord(left[key], right[key]));
}

export function requireCurrentGameBaseline(baseline, current, selectedSlug) {
  if (!baseline || !current || !selectedSlug || baseline.slug !== selectedSlug || current.slug !== selectedSlug ||
      !sameGameRecord(baseline, current)) {
    throw new Error('This game has changed since you opened it, or the original selection is unavailable. Nothing was saved. Keep a copy of your draft, then use Reload selected game from GitHub to review the latest record.');
  }
}

// A single-value source field is not authority to discard additional verified source URLs.
export function updatedSourceUrls(original, value) {
  const initial = Array.isArray(original) ? String(original[0] || '') : '';
  return value === initial ? original : (value ? [value] : []);
}
