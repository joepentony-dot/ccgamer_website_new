import { byId, setMessage } from './ui-helpers.js';

const message = byId('unsubMessage');
const button = byId('unsubBtn');
const fragment = new URLSearchParams(location.hash.slice(1));
const query = new URLSearchParams(location.search);
const announcement = fragment.has('stop');
// Never let parameter order decide which recipient or list to change.
const tokens = [...fragment.getAll('stop'), ...query.getAll('token'), ...query.getAll('t')];
const misplaced = query.has('stop') || fragment.has('token') || fragment.has('t');
const token = !misplaced && tokens.length === 1 ? tokens[0] : null;
const invalid = 'This link is invalid or has already been used. You can also change notifications in Account Settings.';
if (tokens.length || misplaced) history.replaceState(null, '', location.pathname);

if (!token || (announcement && !/^[0-9a-f]{64}$/.test(token))) {
  setMessage(message, invalid, 'error');
} else {
  button.disabled = false;
  if (!announcement) byId('unsubScope').textContent = 'Unsubscribe from the mailing list linked to this email.';
  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    setMessage(message, 'Updating your preferences…', 'info');
    try {
      const client = await window.ccgSupabase.getClient();
      const { data, error } = await client.rpc(announcement ? 'ccg_stop_announcements' : 'unsubscribe_by_token', { p_token: token });
      if (error) throw new Error('Update unavailable');
      if (data === true || (!announcement && data?.success === true)) {
        setMessage(message, announcement ? 'Game and newsletter announcements are now off.' : 'You have been unsubscribed from this mailing list.', 'success');
      } else {
        setMessage(message, invalid, 'error');
      }
    } catch {
      setMessage(message, 'Unable to confirm the update. Check Account Settings or try again.', 'error');
      button.disabled = false;
    }
  });
}
