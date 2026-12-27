const AUTH_LOG_PREFIX = '[CCG-AUTH]';

function clean(value) {
  return String(value ?? '').trim();
}

// UX validation mirrors the backend's public-name policy; the database remains authoritative.
export function validatePublicName(value, maxLength = 24) {
  // Normalize before measuring or passing a chosen identity to the database.
  const rawName = String(value ?? '');
  // Reject invisible identity modifiers before trimming or normalization.
  if (/\p{Default_Ignorable_Code_Point}/u.test(rawName)) return null;
  // Fold compatibility forms before trimming, measuring and checking reserved names.
  const name = clean(rawName.normalize('NFKC'));
  if (Array.from(name).length < 2 || Array.from(name).length > maxLength) return null;
  if (!/\p{L}/u.test(name) || /^(?:member|player|guest|anonymous|unknown|ccg member|[0-9a-f]{8}|player-[0-9a-z]{6})$/i.test(name)) return null;
  if (/[\p{Cc}\p{Cf}\p{Co}<>@\u2028\u2029\uFDD0-\uFDEF]/u.test(name)) return null;
  if (Array.from(name).some(char => {
    const point = char.codePointAt(0);
    return (point & 0xffff) >= 0xfffe || (point >= 0xd800 && point <= 0xdfff);
  })) return null;
  return name;
}

// Existing accounts may retain an unchanged handle accepted under the previous
// 3–31 lowercase ASCII policy. Never apply this exception to signup, fallback
// creation, a different user's identity, or an edited/new username.
export function validateProfileUsername(value, existingUsername) {
  const selected = validatePublicName(value);
  if (selected) return selected;
  if (typeof value !== 'string' || value !== existingUsername) return null;
  if (!/^[a-z0-9][a-z0-9-]{2,30}$/.test(value)) return null;
  return validatePublicName(value, 31);
}

// Advisory client copy of the existing server email admission rule. The
// server must still enforce it and confirm mailbox ownership independently.
export function signupEmailIsAdmissible(value) {
  const email = String(value || '').trim();
  if (Array.from(email).length < 5 || Array.from(email).length > 254) return false;
  if (!/^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(email)) return false;
  const [local, rawDomain] = email.split('@');
  if (Array.from(local).length > 64) return false;
  const domain = rawDomain.toLowerCase();
  if (/(^|\.)(invalid|test|localhost|example)$/.test(domain)) return false;
  return !/(^|\.)(example\.com|example\.net|example\.org|mailinator\.com|guerrillamail\.com|guerrillamail\.net|guerrillamail\.org|10minutemail\.com|yopmail\.com|temp-mail\.org|sharklasers\.com|getnada\.com|trashmail\.com|maildrop\.cc)$/.test(domain);
}

function bool(value) {
  return value === true || String(value ?? '').toLowerCase() === 'true';
}

function normalizeNotificationPreferences(preferences = {}) {
  return {
    notifyNewGames: bool(preferences.notifyNewGames),
    notifyNewsletter: bool(preferences.notifyNewsletter),
    choiceRecorded: bool(preferences.choiceRecorded)
  };
}

function generateUnsubscribeToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
}

function buildErrorInfo(error, context) {
  const message = String(error?.message || '').trim();
  const lower = message.toLowerCase();
  const status = Number(error?.status || error?.code || 0) || null;
  const code = String(error?.code || '');

  let category = 'server';
  let userMessage = 'Authentication failed. Please try again.';

  if (status === 429 || /^(?:over_request_rate_limit|over_email_send_rate_limit|over_sms_send_rate_limit)$/.test(String(error?.code || '')) || lower.includes('rate limit')) {
    category = 'rate_limit';
    userMessage = 'Too many attempts. Please wait and try again.';
  } else if (code === 'captcha_failed') {
    category = 'captcha';
    userMessage = 'Security verification could not be completed. Please try again.';
  } else if (context === 'register' && code === 'email_address_invalid') {
    category = 'invalid_email';
    userMessage = 'Please use a valid, permanent email address.';
  } else if (context === 'register' && (code === 'signup_disabled' || code === 'email_provider_disabled')) {
    category = 'registration_disabled';
    userMessage = 'Registration is currently unavailable. Please try again later.';
  } else if (context === 'update-password' && code === 'same_password') {
    category = 'weak_password';
    userMessage = 'Choose a password different from your current password.';
  } else if (context === 'update-password' && code === 'reauthentication_needed') {
    category = 'session';
    userMessage = 'Please sign in again or request a fresh password reset link.';
  } else if (context === 'update-password' && ['session_not_found', 'flow_state_expired', 'flow_state_not_found'].includes(code)) {
    category = 'session';
    userMessage = 'Your recovery session has expired. Please request a fresh password reset link.';
  } else if (code === 'email_not_confirmed') {
    category = 'credentials';
    userMessage = 'Please confirm your email before logging in.';
  } else if (code === 'invalid_credentials') {
    category = 'credentials';
    userMessage = 'Invalid email or password.';
  } else if (code === 'weak_password' && !message) {
    category = 'weak_password';
    userMessage = 'Password does not meet the security requirements. Choose a stronger password.';
  } else if (context === 'register' && (lower.includes('ccg_profiles_username_canonical_key') || error?.constraint === 'ccg_profiles_username_canonical_key' ||
      lower.includes('ccg_profiles_username_nfkc_key') || error?.constraint === 'ccg_profiles_username_nfkc_key')) {
    category = 'public_name';
    userMessage = 'That public username is already in use. Choose another username.';
  } else if (!message) {
    category = 'unknown';
    userMessage = 'Unexpected authentication error. Please try again.';
  } else if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('load failed')) {
    category = 'network';
    userMessage = 'Network/CORS issue while contacting auth service. Please retry in a moment.';
  } else if (lower.includes('invalid login credentials') || lower.includes('invalid_grant')) {
    category = 'credentials';
    userMessage = 'Invalid email or password.';
  } else if (lower.includes('email not confirmed')) {
    category = 'credentials';
    userMessage = 'Please confirm your email before logging in.';
  } else if (
    code === 'weak_password'
    || lower.includes('password should be at least')
    || lower.includes('password must be at least')
    || lower.includes('weak password')
    || lower.includes('weak_password')
  ) {
    category = 'weak_password';
    const minimumMatch = message.match(/at least\s+(\d+)\s+characters?/i);
    userMessage = minimumMatch
      ? `Password must be at least ${minimumMatch[1]} characters.`
      : 'Password does not meet the security requirements. Choose a stronger password.';
  } else if (lower.includes('already registered') || lower.includes('user already registered')) {
    category = 'duplicate_email';
    userMessage = 'This email is already registered. Use Forgot password to reset your password.';
  } else if (context === 'register' && (lower.includes('meaningful username') || lower.includes('meaningful display name'))) {
    category = 'public_name';
    userMessage = 'Choose a meaningful public username and display name, not an ID or placeholder.';
  } else if (context === 'register' && (lower.includes('permanent email') || lower.includes('invalid email') || lower.includes('email address is invalid'))) {
    category = 'invalid_email';
    userMessage = 'Please use a valid, permanent email address.';
  } else if (context === 'register' && lower.includes('database error saving new user')) {
    category = 'signup_rejected';
    userMessage = 'Registration could not be completed. Check your permanent email address, or try another public username.';
  } else if (lower.includes('jwt') || lower.includes('session') || lower.includes('token')) {
    category = 'session';
    userMessage = 'Session issue detected. Please sign in again.';
  } else if (lower.includes('cors') || lower.includes('origin')) {
    category = 'cors';
    userMessage = 'Origin/CORS configuration blocked this request.';
  }

  const info = {
    context,
    category,
    status,
    detail: message || 'Unknown error',
    message: userMessage
  };

  try {
    console.error(`${AUTH_LOG_PREFIX} ${context}`, info);
  } catch (_error) {
    // ignore
  }

  return info;
}

async function waitForSupabaseCore() {
  const timeoutMs = 8000;
  const intervalMs = 50;
  const started = Date.now();

  while (Date.now() - started < timeoutMs) {
    if (window.ccgSupabase && typeof window.ccgSupabase.getClient === 'function') {
      return window.ccgSupabase;
    }
    await new Promise((resolve) => window.setTimeout(resolve, intervalMs));
  }

  throw new Error('Supabase auth core not initialized. Ensure /js/ccg-supabase-config.js and /js/ccg-supabase-client.js load first.');
}

async function getSupabaseClient() {
  const api = await waitForSupabaseCore();
  return api.getClient();
}

async function ensureProfileBootstrap(user, preferences = null) {
  if (!user?.id) return { error: null };

  try {
    const supabase = await getSupabaseClient();
    const existing = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (existing.error && !String(existing.error.code || '').startsWith('PGRST')) {
      console.warn(`${AUTH_LOG_PREFIX} profile-check`, existing.error);
      return { error: null };
    }

    if (!existing.data) {
      const metadata = user.user_metadata || {};
      const selectedUsername = validatePublicName(metadata.username);
      const selectedDisplayName = validatePublicName(metadata.display_name, 64) || selectedUsername;
      const normalized = normalizeNotificationPreferences(preferences || {
        notifyNewGames: metadata.notify_new_games,
        notifyNewsletter: metadata.notify_newsletter,
        choiceRecorded: metadata.notification_preferences_presented
      });
      const recordedAt = normalized.choiceRecorded ? new Date().toISOString() : null;

      const inserted = await supabase
        .from('profiles')
        .insert({
          id: user.id,
          username: selectedUsername,
          display_name: selectedDisplayName,
          role: 'user',
          bio: '',
          avatar_url: '',
          email: user.email || null,
          created_at: new Date().toISOString(),
          notify_new_games: normalized.notifyNewGames,
          notify_newsletter: normalized.notifyNewsletter,
          notify_new_games_choice_recorded: normalized.choiceRecorded,
          notify_newsletter_choice_recorded: normalized.choiceRecorded,
          notification_preferences_updated_at: recordedAt,
          unsub_token: generateUnsubscribeToken()
        });

      if (inserted.error) {
        console.warn(`${AUTH_LOG_PREFIX} profile-insert`, inserted.error);
      }
    }
  } catch (error) {
    console.warn(`${AUTH_LOG_PREFIX} profile-bootstrap`, error);
  }

  return { error: null };
}

function sanitizeEmailPassword(email, password) {
  const safeEmail = clean(email);
  const safePassword = String(password ?? '');

  if (!safeEmail || !safePassword) {
    return {
      error: {
        category: 'credentials',
        message: 'Email and password are required.',
        detail: 'Missing email/password values.'
      }
    };
  }

  return { safeEmail, safePassword, error: null };
}

export async function registerUser(email, password, notificationPreferences = {}, publicName = null, publicDisplayName = null) {
  const { safeEmail, safePassword, error: inputError } = sanitizeEmailPassword(email, password);
  if (inputError) return { data: null, error: inputError };

  if (safePassword.length < 10) {
    return {
      data: null,
      error: {
        category: 'weak_password',
        message: 'Password must be at least 10 characters.',
        detail: 'Registration password did not meet the 10-character minimum.'
      }
    };
  }

  if (!signupEmailIsAdmissible(safeEmail)) {
    return { data: null, error: { category: 'invalid_email', message: 'Please use a valid, permanent email address.' } };
  }
  const selectedName = validatePublicName(publicName);
  if (publicName !== null && !selectedName) {
    return { data: null, error: { category: 'public_name', message: 'Choose a meaningful public username (2–24 characters, not an email, ID or placeholder).' } };
  }
  const selectedDisplayName = clean(publicDisplayName) ? validatePublicName(publicDisplayName, 64) : selectedName;
  if (clean(publicDisplayName) && (!selectedName || !selectedDisplayName)) {
    return { data: null, error: { category: 'public_name', message: 'Choose a meaningful public display name (2–64 characters).' } };
  }
  const preferences = normalizeNotificationPreferences(notificationPreferences);

  try {
    const supabase = await getSupabaseClient();
    const result = await supabase.auth.signUp({
      email: safeEmail,
      password: safePassword,
      options: {
        data: {
          ...(selectedName ? { username: selectedName, display_name: selectedDisplayName } : {}),
          notify_new_games: preferences.notifyNewGames,
          notify_newsletter: preferences.notifyNewsletter,
          notification_preferences_presented: preferences.choiceRecorded
        }
      }
    });
    if (result.error) return { data: null, error: buildErrorInfo(result.error, 'register') };

    // Both signup surfaces require mailbox confirmation. An immediate session
    // indicates provider configuration drift; do not bootstrap a profile or
    // return an authenticated signup to either caller. Provider confirmation
    // remains a mandatory deployment gate, not a client-side security boundary.
    if (result.data?.session) {
      let logoutFailed = false;
      try {
        const logout = await supabase.auth.signOut({ scope: 'local' });
        logoutFailed = Boolean(logout?.error);
      } catch (_error) {
        logoutFailed = true;
      }
      return { data: null, error: {
        category: 'registration_confirmation_required',
        message: logoutFailed
          ? 'Registration requires email verification. Sign out before continuing and contact CCG support.'
          : 'Registration requires email verification. Please contact CCG support before signing in.'
      } };
    }
    // A successful confirmation-pending signup has an explicit null session
    // and a provider-issued user identity. Never report success for an
    // incomplete response, and never retry signup automatically.
    if (result?.data?.session !== null ||
        typeof result?.data?.user?.id !== 'string' || !result.data.user.id.trim()) {
      return { data: null, error: {
        category: 'registration_unconfirmed',
        message: 'Registration could not be confirmed. Please try again later.'
      } };
    }
    return result;
  } catch (error) {
    return { data: null, error: buildErrorInfo(error, 'register') };
  }
}

export async function loginUser(email, password) {
  const { safeEmail, safePassword, error: inputError } = sanitizeEmailPassword(email, password);
  if (inputError) return { data: null, error: inputError };

  try {
    const supabase = await getSupabaseClient();
    const result = await supabase.auth.signInWithPassword({ email: safeEmail, password: safePassword });
    if (result.error) return { data: null, error: buildErrorInfo(result.error, 'login') };

    await ensureProfileBootstrap(result.data?.user || result.data?.session?.user || null);
    return result;
  } catch (error) {
    return { data: null, error: buildErrorInfo(error, 'login') };
  }
}

export async function logoutUser() {
  try {
    const supabase = await getSupabaseClient();
    return await supabase.auth.signOut();
  } catch (error) {
    return { error: buildErrorInfo(error, 'logout') };
  }
}

export async function sendPasswordReset(email, redirectTo) {
  const safeEmail = clean(email);
  if (!safeEmail) {
    return { error: { category: 'credentials', message: 'Email is required.', detail: 'Missing email value.' } };
  }

  try {
    const supabase = await getSupabaseClient();
    const result = await supabase.auth.resetPasswordForEmail(safeEmail, { redirectTo: clean(redirectTo) || undefined });
    if (result.error) return { data: null, error: buildErrorInfo(result.error, 'forgot-password') };
    return result;
  } catch (error) {
    return { data: null, error: buildErrorInfo(error, 'forgot-password') };
  }
}

export async function updatePassword(newPassword) {
  const safePassword = String(newPassword ?? '');
  if (!safePassword) {
    return { error: { category: 'credentials', message: 'New password is required.', detail: 'Missing password value.' } };
  }
  // New passwords use the same minimum as registration. Login remains compatible
  // with existing passwords; the provider remains authoritative for enforcement.
  if (safePassword.length < 10) {
    return { error: { category: 'weak_password', message: 'Password must be at least 10 characters.' } };
  }

  try {
    const supabase = await getSupabaseClient();
    const result = await supabase.auth.updateUser({ password: safePassword });
    if (result.error) return { data: null, error: buildErrorInfo(result.error, 'update-password') };
    return result;
  } catch (error) {
    return { data: null, error: buildErrorInfo(error, 'update-password') };
  }
}

// Standalone signup needs an explicit session-read outcome. The shared
// app hydration path deliberately falls back to null on bootstrap failures,
// which is useful for browsing but not for enabling a registration form.
// This local session probe gates UI only; it grants no authentication or
// profile access and does not establish the provider's signup settings.
export async function getRegistrationReadiness() {
  const unavailable = () => ({ data: null, error: {
    category: 'registration_readiness',
    message: 'Registration is currently unavailable. Please try again later.'
  } });
  try {
    const supabase = await getSupabaseClient();
    const result = await supabase.auth.getSession();
    if (result?.error) return unavailable();
    if (result?.data?.session === null) return { data: { user: null }, error: null };
    const user = result?.data?.session?.user;
    if (typeof user?.id === 'string' && user.id.trim()) {
      return { data: { user: { id: user.id } }, error: null };
    }
    return unavailable();
  } catch (_error) {
    return unavailable();
  }
}

export async function getCurrentUser() {
  try {
    const api = await waitForSupabaseCore();
    if (typeof api.getCurrentUserContext === 'function') {
      const context = await api.getCurrentUserContext();
      return { data: { user: context?.user || null }, error: null };
    }

    const supabase = await api.getClient();
    return supabase.auth.getUser();
  } catch (error) {
    return { data: { user: null }, error: buildErrorInfo(error, 'get-current-user') };
  }
}

export function onAuthStateChange(callback) {
  let subscription = null;

  const ready = waitForSupabaseCore()
    .then((api) => api.getClient())
    .then((supabase) => {
      const result = supabase.auth.onAuthStateChange(callback);
      subscription = result?.data?.subscription || null;
      return result;
    })
    .catch((error) => {
      buildErrorInfo(error, 'on-auth-state-change');
      return null;
    });

  return {
    ready,
    unsubscribe() {
      try {
        subscription?.unsubscribe?.();
      } catch (_error) {
        // ignore
      }
    }
  };
}

if (typeof window !== 'undefined') {
  window.ccgAuthCore = window.ccgAuthCore || {
    registerUser,
    loginUser,
    logoutUser,
    sendPasswordReset,
    updatePassword,
    getCurrentUser,
    onAuthStateChange
  };
}
