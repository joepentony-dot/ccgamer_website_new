(function () {
  const IS_ADMIN_PATH = window.location.pathname.startsWith('/admin/');
  if (IS_ADMIN_PATH) {
    console.info('[CCG-AUTH] Public auth guard disabled on admin path');
  }

  const state = {
    initialized: false,
    currentUser: null,
    currentProfile: null,
    modal: null,
    refreshPromise: null
  };

  function normalizeSupabaseUrl(raw) {
    const value = String(raw || '').trim();
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) return value.replace(/\/+$/, '');
    const cleaned = value.replace(/\/+$/, '');
    if (cleaned.includes('.supabase.co')) {
      return `https://${cleaned}`;
    }
    return `https://${cleaned}.supabase.co`;
  }

  function getSupabaseProjectRef() {
    try {
      const url = normalizeSupabaseUrl(window.CCG_SUPABASE_URL);
      return new URL(url).hostname.split('.')[0] || '';
    } catch {
      return '';
    }
  }

  function clearSupabaseStorage(storage, projectRef) {
    if (!storage) return;
    if (projectRef) {
      for (let i = storage.length - 1; i >= 0; i -= 1) {
        const key = storage.key(i);
        if (key && key.startsWith(`sb-${projectRef}-`)) {
          try {
            storage.removeItem(key);
          } catch {
            // ignore storage issues
          }
        }
      }
    }
    for (let i = storage.length - 1; i >= 0; i -= 1) {
      const key = storage.key(i);
      if (!key) continue;
      if (key.startsWith('ccg-community-profile') || key.startsWith('ccg-community-avatar')) {
        try {
          storage.removeItem(key);
        } catch {
          // ignore storage issues
        }
      }
    }

    const localKeys = ['ccg_username', 'ccg-user', 'ccg-auth-token', 'ccg-auth-refresh-token'];
    localKeys.forEach(function (key) {
      try {
        storage.removeItem(key);
      } catch {
        // ignore storage issues
      }
    });
  }

  function clearAuthCookies() {
    const cookies = document.cookie ? document.cookie.split(';') : [];
    cookies.forEach(function (pair) {
      const cookieName = pair.split('=')[0].trim();
      if (!cookieName) return;
      document.cookie = cookieName + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    });
  }

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c];
    });
  }

  function setMessage(msg, type) {
    const el = document.getElementById('ccg-auth-message');
    if (!el) return;
    el.textContent = msg || '';
    el.dataset.type = type || 'info';
  }

  function showToast(message, type) {
    const text = String(message || '').trim();
    if (!text) return;

    const existing = document.getElementById('ccg-community-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'ccg-community-toast';
    toast.className = 'ccg-community-toast';
    toast.setAttribute('role', 'status');
    toast.dataset.type = type || 'info';
    toast.textContent = text;
    document.body.appendChild(toast);

    window.setTimeout(function () {
      toast.classList.add('is-visible');
    }, 10);

    window.setTimeout(function () {
      toast.classList.remove('is-visible');
      window.setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    }, 3600);
  }

  function redirectToLogin(returnTo) {
    if (IS_ADMIN_PATH) {
      // Admin pages are governed by admin/js/guard.js only
      return;
    }
    if (isPublicAuthRoute()) {
      return;
    }
    const target = new URL('/auth/login.html', window.location.origin);
    const fallbackReturn = window.location.pathname + window.location.search + window.location.hash;
    target.searchParams.set('returnTo', returnTo || fallbackReturn);
    window.location.href = target.pathname + target.search;
  }

  function isPublicAuthRoute(pathname) {
    const path = String(pathname || window.location.pathname || '/').toLowerCase();
    const normalized = path.endsWith('/') ? path.slice(0, -1) : path;
    const publicAuthRoutes = new Set([
      '/auth/login.html',
      '/auth/register.html',
      '/auth/forgot.html',
      '/auth/reset.html'
    ]);

    return normalized.startsWith('/auth/') || publicAuthRoutes.has(normalized);
  }

  async function loadAuthCore() {
    try {
      return await import('/js/ccg-auth-core.js');
    } catch (error) {
      console.error('[CCG-AUTH] profile identity validation unavailable', error);
      return null;
    }
  }

  function safeProfileSeed(user, validatePublicName) {
    if (!user) return '';
    // Only explicitly selected metadata may seed a public identity.
    return validatePublicName(user.user_metadata?.username) || '';
  }

  function isLegacyIdFallback(value, user) {
    const text = String(value || '').trim().toLowerCase();
    const prefix = String(user && user.id || '').slice(0, 8).toLowerCase();
    return Boolean(text && prefix && text === prefix);
  }

  function shouldReplaceDisplayName(value, user) {
    const text = String(value || '').trim();
    if (!text || text.toLowerCase() === 'member') return true;
    return isLegacyIdFallback(text, user);
  }

  function toggleView(view) {
    document.querySelectorAll('[data-ccg-auth-view]').forEach((panel) => {
      panel.hidden = panel.getAttribute('data-ccg-auth-view') !== view;
    });
  }

  function isCommunityUnavailableError(error) {
    const code = String(error && error.code || '');
    const message = String(error && error.message || '').toLowerCase();
    return code === '42P01' || code === 'PGRST205' || message.includes('relation') || message.includes('does not exist');
  }

  function communityUnavailableMessage() {
    return 'Community services are temporarily unavailable. Please try again shortly.';
  }

  function normalizeAuthError(error, context) {
    const raw = String(error && error.message || 'Unknown auth error');
    const lower = raw.toLowerCase();
    const details = { context: context || 'unknown', detail: raw, code: error && error.code ? String(error.code) : '', status: error && error.status ? Number(error.status) : null };

    let message = raw;
    if (details.status === 429 || /^(?:over_request_rate_limit|over_email_send_rate_limit|over_sms_send_rate_limit)$/.test(details.code) || lower.includes('rate limit')) {
      message = 'Too many attempts. Please wait and try again.';
    } else if (details.code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
      message = 'Please confirm your email before signing in. Check your inbox and spam folder for the confirmation link.';
    } else if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('load failed')) {
      message = 'Network/CORS issue while contacting auth service. Please try again.';
    } else if (lower.includes('invalid login credentials') || lower.includes('invalid_grant')) {
      message = 'Invalid email or password.';
    } else if (lower.includes('session') || lower.includes('token') || lower.includes('jwt')) {
      message = 'Session error detected. Please sign in again.';
    }

    console.error('[CCG-AUTH] ' + details.context, details);
    return message;
  }

  async function safeGetClient() {
    try {
      return await window.ccgSupabase.getClient();
    } catch (_error) {
      setMessage(communityUnavailableMessage(), 'error');
      return null;
    }
  }

  function openModal(view) {
    if (!state.modal) createModal();
    state.modal.hidden = false;
    state.modal.setAttribute('aria-hidden', 'false');
    toggleView(view || 'welcome');
    setMessage('');
  }

  function closeModal() {
    if (!state.modal) return;
    state.modal.hidden = true;
    state.modal.setAttribute('aria-hidden', 'true');
  }

  function createModal() {
    const wrap = document.createElement('div');
    wrap.id = 'ccg-community-auth-modal';
    wrap.className = 'ccg-community-modal';
    wrap.hidden = true;
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = '' +
      '<div class="ccg-community-modal__backdrop" data-close-modal></div>' +
      '<div class="ccg-community-modal__panel" role="dialog" aria-modal="true" aria-label="Join or log in">' +
      '  <button class="ccg-community-modal__close" type="button" data-close-modal aria-label="Close">×</button>' +
      '  <div class="ccg-community-modal__header">' +
      '    <h2>CCG Community</h2>' +
      '    <p>Log in to rate and comment.</p>' +
      '  </div>' +
      '  <div class="ccg-community-auth__message" id="ccg-auth-message" aria-live="polite"></div>' +
      '  <section data-ccg-auth-view="welcome">' +
      '    <div class="ccg-community-auth__actions">' +
      '      <button type="button" class="ccg-community-btn" data-switch-view="signin">Log in</button>' +
      '      <button type="button" class="ccg-community-btn ccg-community-btn--ghost" data-switch-view="signup">Create account</button>' +
      '    </div>' +
      '  </section>' +
      '  <section data-ccg-auth-view="signin" hidden>' +
      '    <form id="ccg-signin-form" class="ccg-community-form">' +
      '      <label>Email<input type="email" name="email" required autocomplete="email"></label>' +
      '      <label>Password<input type="password" name="password" required autocomplete="current-password"></label>' +
      '      <button type="submit" class="ccg-community-btn">Sign in</button>' +
      '    </form>' +
      '    <button type="button" class="ccg-community-link-btn" data-switch-view="signup">Need an account? Create one</button>' +
      '  </section>' +
      '  <section data-ccg-auth-view="signup" hidden>' +
      '    <form id="ccg-signup-form" class="ccg-community-form">' +
      '      <label>Email<input type="email" name="email" required maxlength="254" autocomplete="email"></label>' +
      '      <label>Public username<input type="text" name="username" required minlength="2" maxlength="96" autocomplete="username"></label>' +
      '      <label>Public display name (optional)<input type="text" name="display_name" minlength="2" maxlength="256" autocomplete="nickname"></label>' +
      '      <p>Choose a public username (2–24 characters), not your email address. Leave the optional display name (2–64 characters) blank to use your username.</p>' +
      '      <label>Password<input type="password" name="password" required minlength="10" autocomplete="new-password"></label>' +
      '      <p>Use at least 10 characters, including a letter and a digit.</p>' +
      '      <fieldset class="ccg-signup-notifications"><legend>Optional email updates</legend>' +
      '        <label><input type="checkbox" name="notify_new_games" value="yes"> Email me about new games and content</label>' +
      '        <label><input type="checkbox" name="notify_newsletter" value="yes"> Email me CCG newsletters</label>' +
      '        <p>You can change these choices in your member settings or unsubscribe. Account verification is still required.</p>' +
      '      </fieldset>' +
      '      <button type="submit" class="ccg-community-btn">Create account</button>' +
      '    </form>' +
      '    <button type="button" class="ccg-community-link-btn" data-switch-view="signin">Already have an account? Log in</button>' +
      '  </section>' +
      '  <section data-ccg-auth-view="username" hidden>' +
      '    <form id="ccg-username-form" class="ccg-community-form">' +
      '      <label>Choose a public username<input type="text" name="username" required minlength="2" maxlength="48" autocomplete="username"></label>' +
      '      <button type="submit" class="ccg-community-btn">Save profile</button>' +
      '    </form>' +
      '  </section>' +
      '</div>';

    document.body.appendChild(wrap);
    state.modal = wrap;

    wrap.addEventListener('click', function (event) {
      if (event.target.matches('[data-close-modal]')) closeModal();
      if (event.target.matches('[data-switch-view]')) toggleView(event.target.getAttribute('data-switch-view'));
    });

    const signinForm = wrap.querySelector('#ccg-signin-form');
    let signinPending = false;
    signinForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (signinPending) return;
      // Prevent duplicate requests before client initialization as well as during sign-in.
      signinPending = true;
      const submit = signinForm.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      setMessage('Signing in…');
      try {
        const formData = new FormData(signinForm);
        const email = String(formData.get('email') || '').trim();
        const password = String(formData.get('password') || '');
        const supabase = await safeGetClient();
        if (!supabase) return;
        const result = await supabase.auth.signInWithPassword({ email, password });
        if (result.error) return setMessage(normalizeAuthError(result.error, 'modal-signin'), 'error');
        setMessage('Welcome back!', 'success');
        closeModal();
        await refreshCurrentUser();
      } catch (error) {
        setMessage(normalizeAuthError(error, 'modal-signin'), 'error');
      } finally {
        signinPending = false;
        if (submit) submit.disabled = false;
      }
    });

    const signupForm = wrap.querySelector('#ccg-signup-form');
    let signupPending = false;
    signupForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (signupPending) return;
      // Lock before the first await (including loading shared identity validation).
      signupPending = true;
      const submit = signupForm.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      setMessage('Creating account…');
      try {
        const formData = new FormData(signupForm);
        const email = String(formData.get('email') || '').trim();
        const password = String(formData.get('password') || '');
        const core = await loadAuthCore();
        if (!core) return setMessage(communityUnavailableMessage(), 'error');
        const username = formData.get('username');
        const displayName = String(formData.get('display_name') || '').trim();
        if (!core.validatePublicName(username)) return setMessage('Choose a meaningful public username (2–24 characters, not an email, ID or placeholder).', 'error');
        if (displayName && !core.validatePublicName(displayName, 64)) return setMessage('Choose a meaningful public display name (2–64 characters).', 'error');
        if (!core.signupEmailIsAdmissible(email)) return setMessage('Please use a valid, permanent email address.', 'error');
        const preferences = {
          notifyNewGames: formData.get('notify_new_games') === 'yes',
          notifyNewsletter: formData.get('notify_newsletter') === 'yes',
          choiceRecorded: true
        };
        const result = await core.registerUser(email, password, preferences, username, displayName);
        if (result.error) return setMessage(result.error.message, 'error');
        signupForm.reset();
        if (result.data?.session) {
          closeModal();
          await refreshCurrentUser();
        } else {
          toggleView('signin');
          setMessage('Check your email for the confirmation link before signing in.', 'success');
        }
      } catch (error) {
        setMessage(normalizeAuthError(error, 'modal-signup'), 'error');
      } finally {
        signupPending = false;
        if (submit) submit.disabled = false;
      }
    });

    const usernameForm = wrap.querySelector('#ccg-username-form');
    let usernamePending = false;
    usernameForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (!state.currentUser || usernamePending) return;
      const user = state.currentUser;
      const existingProfile = state.currentProfile?.id === user.id ? state.currentProfile : null;
      usernamePending = true;
      const submit = usernameForm.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      try {
        const formData = new FormData(usernameForm);
        const core = await loadAuthCore();
        if (!core) return setMessage(communityUnavailableMessage(), 'error');
        const username = core.validateProfileUsername(formData.get('username'), existingProfile?.username);
        if (!username) return setMessage('Choose a meaningful public username (2–24 characters, not an email, ID or placeholder).', 'error');
        const supabase = await safeGetClient();
        if (!supabase || state.currentUser?.id !== user.id) return;

        const currentDisplayName = existingProfile?.display_name;
        const displayName = shouldReplaceDisplayName(currentDisplayName, user)
          ? username
          : core.validatePublicName(currentDisplayName, 64) || username;

        let error;
        if (!core.validatePublicName(username)) {
          // The server's BEFORE INSERT name check still rejects long handles.
          // A confirmed unchanged legacy handle must use an owner-scoped
          // display-only UPDATE, never upsert or recreate that username.
          const result = await supabase
            .from('profiles')
            .update({ display_name: displayName })
            .eq('id', user.id)
            .eq('username', username)
            .select('id')
            .maybeSingle();
          error = result.error;
          if (!error && !result.data) {
            return setMessage('Your profile changed. Reopen profile setup and try again.', 'error');
          }
        } else {
          ({ error } = await supabase
            .from('profiles')
            .upsert({ id: user.id, username, display_name: displayName }, { onConflict: 'id' }));
        }

        if (error) {
          if (isCommunityUnavailableError(error)) return setMessage(communityUnavailableMessage(), 'error');
          if (String(error.code || '') === '23505') return setMessage('That public username is already in use. Choose another username.', 'error');
          return setMessage(error.message, 'error');
        }
        setMessage('Profile ready!', 'success');
        await refreshCurrentUser();
        closeModal();
      } catch (error) {
        setMessage(normalizeAuthError(error, 'profile-recovery'), 'error');
      } finally {
        usernamePending = false;
        if (submit) submit.disabled = false;
      }
    });
  }

  async function fetchProfile(userId) {
    const supabase = await safeGetClient();
    if (!supabase) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, role, created_at, display_name, bio')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      if (error.code === 'PGRST116' || isCommunityUnavailableError(error)) return null;
      return null;
    }

    return data || null;
  }

  async function createFallbackProfile(user) {
    if (!user || !user.id) return null;
    const supabase = await safeGetClient();
    if (!supabase) return null;

    const core = await loadAuthCore();
    if (!core) return null;
    const selectedUsername = safeProfileSeed(user, core.validatePublicName);
    // Do not invent an identity when no username was deliberately selected.
    if (!selectedUsername) return null;
    const selectedDisplayName = core.validatePublicName(user.user_metadata?.display_name, 64) || selectedUsername;
    const payload = {
      id: user.id,
      username: selectedUsername,
      display_name: selectedDisplayName,
      bio: null,
      avatar_url: user.user_metadata && user.user_metadata.avatar_url ? String(user.user_metadata.avatar_url) : null
    };

    const { data, error } = await supabase
      .from('profiles')
      .insert(payload)
      .select('id, username, avatar_url, role, created_at, display_name, bio')
      .maybeSingle();

    if (error) {
      if (error.code === '23505') return fetchProfile(user.id);
      console.error('[CCG-AUTH] profile auto-create failed', error);
      return null;
    }
    return data || payload;
  }

  async function ensureProfile() {
    if (!state.currentUser) return null;
    const profile = await fetchProfile(state.currentUser.id);
    state.currentProfile = profile;
    if (!profile || !profile.username) {
      openModal('username');
      setMessage('Welcome! Please choose your public username.');
    }
    return profile;
  }

  async function refreshCurrentUser() {
    if (state.refreshPromise) return state.refreshPromise;

    state.refreshPromise = (async function () {
      const session = await window.ccgSupabase.waitForAuth();
      const user = session && session.user ? session.user : null;
      state.currentUser = user || null;

      if (state.currentUser) {
        const profile = await fetchProfile(state.currentUser.id);
        state.currentProfile = profile || await createFallbackProfile(state.currentUser);
        const core = await loadAuthCore();
        const legacyRecovery = !state.currentProfile || !state.currentProfile.username || isLegacyIdFallback(state.currentProfile.username, state.currentUser);
        const validUsername = core?.validateProfileUsername(state.currentProfile?.username, state.currentProfile?.username);
        const invalidIdentity = core && (!validUsername || !core.validatePublicName(state.currentProfile?.display_name, 64));
        if (legacyRecovery || invalidIdentity) {
          // Recovery is voluntary; never rewrite identities on read or
          // overwrite an in-progress recovery form. Preserve valid handles.
          const recoveryPanel = state.modal?.querySelector('[data-ccg-auth-view="username"]');
          if (!state.modal || state.modal.hidden || !recoveryPanel || recoveryPanel.hidden) {
            openModal('username');
            const field = state.modal.querySelector('#ccg-username-form input[name="username"]');
            if (field) field.value = validUsername || '';
            setMessage(validUsername
              ? 'Confirm your existing public username to repair your display name, or choose another.'
              : 'Welcome! Please choose your public username.');
          }
        }
      } else {
        state.currentProfile = null;
      }

      const role = (state.currentProfile && state.currentProfile.role)
        || (state.currentUser && state.currentUser.app_metadata && state.currentUser.app_metadata.role)
        || null;
      window.ccgSupabase.resolveAuthReadyContext({
        user: state.currentUser,
        profile: state.currentProfile,
        session,
        isAuthenticated: Boolean(state.currentUser),
        role,
        permissions: {
          canRate: Boolean(state.currentUser),
          canComment: Boolean(state.currentUser),
          canModerate: role === 'admin' || role === 'editor' || role === 'mod'
        }
      });
    })().finally(function () {
      state.refreshPromise = null;
    });

    return state.refreshPromise;
  }

  async function initAuth() {
    if (state.initialized) return;
    state.initialized = true;
    createModal();

    const readiness = await window.ccgSupabase.checkCommunityReadiness();
    if (!readiness.ready) {
      setMessage(communityUnavailableMessage(), 'error');
      return;
    }

    await window.ccgSupabase.waitForAuth();
    await window.ccgSupabase.waitForSessionReady();
    await refreshCurrentUser();
  }

  async function requireAuth() {
    if (isPublicAuthRoute()) {
      return null;
    }
    await initAuth();
    if (!state.currentUser) {
      redirectToLogin();
      return null;
    }
    if (!state.currentProfile || !state.currentProfile.username) {
      openModal('username');
      return null;
    }
    return state.currentUser;
  }

  async function logout() {
    const supabase = await safeGetClient();
    if (!supabase) return;
    const projectRef = getSupabaseProjectRef();
    /* ===================================================
       OMEGA LOGOUT LOCK — DO NOT REMOVE
       Why: Supabase auth caches can persist a session even
       after signOut unless storage keys are cleared.
       =================================================== */
    try {
      await supabase.auth.signOut({ scope: 'global' });
    } finally {
      clearSupabaseStorage(window.localStorage, projectRef);
      clearSupabaseStorage(window.sessionStorage, projectRef);
      clearAuthCookies();
      state.currentUser = null;
      state.currentProfile = null;
      window.CCG_AUTH = { loggedIn: false, user: null, profile: null, session: null, username: '' };
      window.dispatchEvent(new CustomEvent('ccg:auth-changed', { detail: { event: 'SIGNED_OUT', user: null, session: null } }));
      showToast('You have been logged out.', 'success');
    }
  }

  window.ccgCommunityAuth = {
    init: initAuth,
    openAuthModal: openModal,
    goToLogin: redirectToLogin,
    closeAuthModal: closeModal,
    requireAuth,
    logout,
    getUser: function () { return state.currentUser; },
    getProfile: function () { return state.currentProfile; },
    getProfileReady: function () { return refreshCurrentUser().then(function () { return state.currentProfile; }); },
    isAdminOrMod: function () {
      const role = state.currentProfile && state.currentProfile.role;
      return role === 'admin' || role === 'editor' || role === 'mod';
    },
    esc,
    showToast
  };

  document.addEventListener('DOMContentLoaded', function () {
    initAuth().catch(function () {
      setMessage(communityUnavailableMessage(), 'error');
    });
  });

  window.addEventListener('ccg:auth-ready', refreshCurrentUser);
  window.addEventListener('ccg:auth-changed', refreshCurrentUser);
})();
