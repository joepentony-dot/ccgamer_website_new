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
