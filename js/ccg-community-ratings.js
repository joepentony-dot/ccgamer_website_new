(function () {
  const IS_ADMIN_PATH = window.location.pathname.startsWith('/admin/');
  if (IS_ADMIN_PATH) {
    console.info('[CCG-AUTH] Public auth guard disabled on admin path');
  }

  /* ===============================================
     OMEGA COMMUNITY AUTH LOCK
     Prevents endless retry loop by validating auth
     and refreshing sessions before rating writes.
     =============================================== */

  function ratingsEnabled() {
    return Boolean(window.CCG_COMMUNITY_FLAGS?.COMMUNITY_RATINGS_ENABLED);
  }

  function renderRatingsDisabled() {
    const mount = document.getElementById('ccg-community-rating');
    if (!mount) return;
    mount.innerHTML = '<div class="ccg-community-card"><h3>Community Rating</h3><p class="ccg-community-muted">Ratings are currently disabled.</p></div>';
  }

  function getGameSlug() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('id');

    const bodySlug = document.body.getAttribute('data-game-slug');
    if (bodySlug) return bodySlug;
    const canonical = document.getElementById('game-canonical');
    if (canonical) {
      const href = canonical.getAttribute('href') || '';
      const match = href.match(/\/games\/([^/]+)\/?$/);
      if (match && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(match[1])) return match[1];
    }
    return fromQuery || null;
  }

  function isNotConfiguredError(error) {
    const code = String(error && error.code || '');
    const message = String(error && error.message || '').toLowerCase();
    return code === '42P01'
      || code === 'PGRST202'
      || code === 'PGRST205'
      || message.includes('relation')
      || message.includes('function')
      || message.includes('does not exist')
      || message.includes('not found');
  }

  function isServerError(error) {
    const code = String(error && (error.status || error.code) || '');
    return code === '500' || code === '502' || code === '503' || code === '504';
  }

  function isAuthError(error) {
    const code = String(error && (error.status || error.code) || '');
    const message = String(error && error.message || '').toLowerCase();
    return code === '401'
      || code === '403'
      || code === 'PGRST301'
      || message.includes('jwt')
      || message.includes('token')
      || message.includes('auth');
  }



  function isNetworkError(error) {
    const message = String(error && error.message || '').toLowerCase();
    const code = String(error && (error.status || error.code) || '');
    return code === '0' || message.includes('network') || message.includes('failed to fetch') || message.includes('load failed');
  }

  function routeToLogin() {
    if (IS_ADMIN_PATH) {
      // Admin pages are governed by admin/js/guard.js only
      return;
    }
    if (window.ccgCommunityAuth && typeof window.ccgCommunityAuth.goToLogin === 'function') {
      window.ccgCommunityAuth.goToLogin(window.location.pathname + window.location.search + '#ccg-community-rating-panel');
      return;
    }
    window.location.href = '/auth/login.html?returnTo=' + encodeURIComponent(window.location.pathname + window.location.search + '#ccg-community-rating-panel');
  }
  async function refreshAuthSession(supabase) {
    try {
      await supabase.auth.refreshSession();
      return true;
    } catch (_error) {
      return false;
    }
  }

  async function runQueryWithAuthRetry(runQuery, supabase) {
    const result = await runQuery();
    if (!result || !result.error || !isAuthError(result.error)) {
      return result;
    }

    const refreshed = await refreshAuthSession(supabase);
    if (!refreshed) return result;
    return runQuery();
  }

  function toUserMessage(error) {
    const code = String(error && error.code || '');
    const message = String(error && error.message || '').toLowerCase();
    if (code === '401' || code === '403' || code === 'PGRST301' || message.includes('jwt') || message.includes('auth')) return 'Not logged in';
    if (code === '42501' || message.includes('row-level security') || message.includes('permission denied')) return 'You do not have permission to save this rating. Please try logging in again.';
    if (isNotConfiguredError(error)) return 'Server error';
    if (isNetworkError(error)) return 'Network issue';
    if (isServerError(error)) return 'Server error';
    return error && error.message ? error.message : 'Server error';
  }

  function renderUnavailable(mount) {
    mount.innerHTML = '<div class="ccg-community-card"><h3>Community Rating</h3><p>Community rating is currently unavailable.</p></div>';
  }

  function meterMarkup(averageValue, count) {
    const clamped = Math.max(0, Math.min(10, Number(averageValue) || 0));
    const pct = (clamped / 10) * 100;
    const voteLabel = count === 1 ? '1 community vote' : count + ' community votes';

    return '' +
      '<div class="ccg-rating-overview">' +
      '  <div class="ccg-rating-score" aria-label="' + (count ? clamped.toFixed(1) + ' out of 10 from ' + voteLabel : 'No community ratings yet') + '">' +
      '    <strong>' + (count ? clamped.toFixed(1) : '—') + '</strong><span>/10</span>' +
      '  </div>' +
      '  <p class="ccg-rating-votes">' + voteLabel + '</p>' +
      '</div>' +
      '<div class="ccg-community-meter" aria-label="Community rating meter" role="img">' +
      '  <div class="ccg-community-meter__track">' +
      '    <div class="ccg-community-meter__fill" style="--ccg-meter-target:' + pct.toFixed(2) + '%"></div>' +
      '  </div>' +
      '  <div class="ccg-community-meter__segments" aria-hidden="true">' +
      Array.from({ length: 10 }).map(function (_, i) {
        return '<span class="ccg-community-meter__segment' + (i < Math.round(clamped) ? ' is-active' : '') + '"></span>';
      }).join('') +
      '  </div>' +
      '</div>';
  }

  async function fetchRatingSummary(supabase, slug) {
    const rpcRes = await supabase.rpc('ccg_game_rating_summary', { p_game_key: slug });

    if (!rpcRes.error) {
      const row = Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data;
      return {
        count: Number(row && row.rating_count || 0),
        averageValue: Number(row && row.average_rating || 0),
        source: 'rpc'
      };
    }

    if (!isNotConfiguredError(rpcRes.error)) {
      return { error: rpcRes.error };
    }

    // Compatibility fallback while the read-model migration reaches production.
    // The normal path above keeps the browser from downloading every rating row.
    const avgRes = await supabase.from('ratings').select('rating').eq('game_key', slug);
    if (avgRes.error) return { error: avgRes.error };

    const rows = avgRes.data || [];
    const count = rows.length;
    const averageValue = count
      ? rows.reduce(function (sum, row) { return sum + Number(row.rating || 0); }, 0) / count
      : 0;

    return {
      count: count,
      averageValue: averageValue,
      source: 'fallback'
    };
  }

  function getRatingPanel() {
    return document.getElementById('ccg-community-rating-panel');
  }

  function updateRatingMeta(averageValue, count) {
    const meta = document.getElementById('ccg-rating-summary-meta');
    const compact = document.getElementById('ccg-community-compact-score');
    const average = Number(averageValue || 0);

    if (!count || average <= 0) {
      if (meta) {
        meta.textContent = '';
        meta.hidden = true;
        meta.removeAttribute('title');
      }
      if (compact) {
        compact.textContent = '';
        compact.hidden = true;
        compact.removeAttribute('title');
      }
      return;
    }

    const score = average.toFixed(1) + '/10';
    const votes = count + (count === 1 ? ' community vote' : ' community votes');

    if (meta) {
      meta.hidden = false;
      meta.textContent = score;
      meta.title = votes;
    }
    if (compact) {
      compact.hidden = false;
      compact.textContent = score;
      compact.title = votes;
    }
  }

  let generation = 0;
  let savedRating = '';
  async function render() {
    const current = ++generation;
    const mount = document.getElementById('ccg-community-rating');
    if (!mount) return;

    const slug = getGameSlug();
    const readiness = await window.ccgSupabase.checkCommunityReadiness();
    if (!readiness.ready) {
      renderUnavailable(mount);
      return;
    }

    try {
      await window.ccgSupabase.waitForAuth();
    } catch (_error) {
      mount.innerHTML = '<div class="ccg-community-card"><h3>Community Rating</h3><p class="ccg-community-muted">Network issue</p></div>';
      return;
    }

    if (!slug) {
      mount.innerHTML = '<div class="ccg-community-card"><p>Community rating is unavailable for this page.</p></div>';
      return;
    }

    let context = null;
    let supabase = null;
    try {
      context = await window.ccgSupabase.getCurrentUserContext();
      supabase = await window.ccgSupabase.getClient();
    } catch (_error) {
      mount.innerHTML = '<div class="ccg-community-card"><h3>Community Rating</h3><p class="ccg-community-muted">Network issue</p></div>';
      return;
    }

    const user = context.user;
    const summary = await runQueryWithAuthRetry(function () {
      return fetchRatingSummary(supabase, slug);
    }, supabase);

    if (current !== generation) return;
    if (summary.error && isNotConfiguredError(summary.error)) {
      renderUnavailable(mount);
      return;
    }

    if (summary.error) {
      renderUnavailable(mount);
      return;
    }

    updateRatingMeta(summary.averageValue, summary.count);

    let yourRating = '';
    if (user) {
      const yourRes = await runQueryWithAuthRetry(function () {
        return supabase.from('ratings').select('rating').eq('game_key', slug).eq('user_id', user.id).maybeSingle();
      }, supabase);
      if (current !== generation) return;
      if (yourRes.data && yourRes.data.rating) yourRating = String(yourRes.data.rating);
    }

    mount.innerHTML = '' +
      '<div class="ccg-community-card ccg-community-rating-card">' +
      '  <div class="ccg-community-card__heading">' +
      '    <div><p class="ccg-community-eyebrow">Community score</p><h3>Player Rating</h3></div>' +
      '    <p class="ccg-community-muted">Separate from the CCG editorial score.</p>' +
      '  </div>' +
      meterMarkup(summary.averageValue, summary.count) +
      (user
        ? ('<form id="ccg-rating-form" class="ccg-community-rating-form">' +
           '  <fieldset class="ccg-rating-fieldset">' +
           '    <legend>' + (yourRating ? 'Change your rating' : 'Rate this game') + '</legend>' +
           '    <div class="ccg-rating-choice-grid" role="radiogroup" aria-label="Rate this game from 1 to 10">' +
           Array.from({ length: 10 }, function (_unused, index) {
             var score = index + 1;
             return '<label class="ccg-rating-choice">' +
               '<input type="radio" name="rating" value="' + score + '"' + (yourRating === String(score) ? ' checked' : '') + ' required>' +
               '<span>' + score + '</span>' +
               '</label>';
           }).join('') +
           '    </div>' +
           '  </fieldset>' +
           '  <div class="ccg-rating-form__actions">' +
           '    <button class="ccg-community-btn" type="submit">' + (yourRating ? 'Update rating' : 'Save rating') + '</button>' +
           '    <span id="ccg-rating-status" class="ccg-community-muted" aria-live="polite"></span>' +
           '  </div>' +
           '</form>')
        : '<div class="ccg-community-guest-action"><p class="ccg-community-muted">Ratings are public to read. Log in only when you want to add your own score.</p><button class="ccg-community-btn" id="ccg-login-to-rate" type="button">Log in to rate</button></div>') +
      '</div>';

    if (!user) {
      const btn = document.getElementById('ccg-login-to-rate');
      if (btn) btn.addEventListener('click', function () { routeToLogin(); });
      return;
    }

    const form = document.getElementById('ccg-rating-form');
    if (!form) return;

    if (savedRating && savedRating === yourRating) {
      document.getElementById('ccg-rating-status').textContent = 'Saved to your account. ' + yourRating + '/10';
    }
    savedRating = '';
    let isSubmitting = false;

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      const status = document.getElementById('ccg-rating-status');
      if (isSubmitting) return;
      const rating = Number(new FormData(form).get('rating'));
      if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
        status.textContent = 'Rating must be from 1 to 10.';
        return;
      }

      status.textContent = 'Saving…';
      isSubmitting = true;
      form.querySelector('button').disabled = true;
      try {
        try {
          await window.ccgSupabase.waitForAuth();
        } catch (_error) {
          status.textContent = 'Not logged in';
          routeToLogin();
          return;
        }

        let activeUser = null;
        const authRes = await supabase.auth.getUser();
        activeUser = authRes && authRes.data ? authRes.data.user : null;
        if (!activeUser || activeUser.id !== user.id) {
          const refreshed = await refreshAuthSession(supabase);
          if (refreshed) {
            const refreshedRes = await supabase.auth.getUser();
            activeUser = refreshedRes && refreshedRes.data ? refreshedRes.data.user : null;
          }
        }

        if (!activeUser || activeUser.id !== user.id) {
          status.textContent = 'Not logged in';
          routeToLogin();
          return;
        }

        const { error } = await runQueryWithAuthRetry(function () {
          return supabase
            .from('ratings')
            .upsert({ user_id: activeUser.id, game_key: slug, rating: rating }, { onConflict: 'user_id,game_key' });
        }, supabase);

        if (error) {
          status.textContent = toUserMessage(error);
          return;
        }

        status.textContent = 'Saved to your account.';
        savedRating = String(rating);
        window.dispatchEvent(new CustomEvent('ccg:rating-updated', { detail: { gameSlug: slug } }));
      } catch (_error) {
        status.textContent = 'Could not confirm your score. Please try again.';
      } finally {
        form.querySelector('button').disabled = false;
        isSubmitting = false;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!ratingsEnabled()) {
      renderRatingsDisabled();
      return;
    }
    const panel = getRatingPanel();
    if (panel) {
      if (!['#ccg-community-rating-panel', '#ccg-community-game-title'].includes(location.hash)) panel.open = false;
      panel.dataset.ccgCompactDefault = 'true';
      panel.addEventListener('toggle', function () {
        if (panel.open && savedRating) render();
      });
    }

    // Populate once, including the collapsed score. Opening the panel reuses it.
    render();

    window.addEventListener('ccg:auth-ready', function () { render(); });
    window.addEventListener('ccg:auth-changed', function () { render(); });
    window.addEventListener('ccg:rating-updated', function () { if (!panel || panel.open) render(); });
  });
})();
