#!/usr/bin/env python3
"""Native Chromium coverage of the actual community modal and auth module.

Load repository JS and the component stylesheet in an isolated HTML fixture.
Every browser request is intercepted; the only auth client is an in-memory
stub. No Supabase request, real email, new account or profile write is allowed.
This is component qualification, not a live Auth configuration check.
"""
from pathlib import Path
import os
import shutil

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = "http://127.0.0.1:8123"
FIXTURE = """<!doctype html>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Community signup component qualification</title>
<style>*, *::before, *::after { box-sizing: border-box; } body { margin: 0; }</style>
<link rel="stylesheet" href="/resources/css/ccg-community.css">
<script src="/js/ccg-community-auth.js" defer></script>
<body></body>"""
STUB = """() => {
  const probe = window.__signupProbe = { calls: [], signinCalls: [], profileAccess: 0, ready: false, finish: null, finishSignin: null, rejectSignin: null };
  const client = {
    auth: {
      signUp(payload) {
        probe.calls.push(payload);
        return new Promise(resolve => { probe.finish = resolve; });
      },
      signInWithPassword(payload) {
        probe.signinCalls.push(payload);
        return new Promise((resolve, reject) => {
          probe.finishSignin = resolve;
          probe.rejectSignin = reject;
        });
      }
    },
    from() {
      probe.profileAccess++;
      throw new Error('Profile access forbidden in a confirmation-pending signup');
    }
  };
  window.ccgSupabase = {
    checkCommunityReadiness: async () => ({ ready: true }),
    waitForAuth: async () => null,
    waitForSessionReady: async () => null,
    resolveAuthReadyContext: () => { probe.ready = true; },
    getClient: async () => client
  };
}"""
ASSETS = {
    "/js/ccg-community-auth.js": "application/javascript",
    "/js/ccg-auth-core.js": "application/javascript",
    "/resources/css/ccg-community.css": "text/css",
}


def check(browser, width, height):
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        reduced_motion="reduce", service_workers="block",
    )
    external = []

    def intercept(route):
        url = route.request.url
        if url == ORIGIN + "/":
            route.fulfill(status=200, content_type="text/html", body=FIXTURE)
        elif url.startswith(ORIGIN + "/") and url[len(ORIGIN):] in ASSETS:
            relative = url[len(ORIGIN):]
            route.fulfill(
                status=200, content_type=ASSETS[relative],
                path=str(ROOT / relative.lstrip("/")),
            )
        elif url == ORIGIN + "/favicon.ico":
            route.fulfill(status=204)
        else:
            external.append(url)
            route.abort()

    ctx.route("**/*", intercept)
    ctx.add_init_script(script="(" + STUB + ")()")
    page = ctx.new_page()
    page.set_default_timeout(10000)
    try:
        page.goto(ORIGIN + "/", wait_until="load")
        page.wait_for_function("window.__signupProbe.ready")
        page.evaluate("window.ccgCommunityAuth.openAuthModal('welcome')")
        page.get_by_role("button", name="Create account", exact=True).click()
        dialog = page.get_by_role("dialog", name="Join or log in")
        form = dialog.locator("#ccg-signup-form")
        expect(form).to_be_visible()
        email = form.get_by_label("Email", exact=True)
        username = form.get_by_label("Public username", exact=True)
        display = form.get_by_label("Public display name (optional)", exact=True)
        password = form.get_by_label("Password", exact=True)
        submit = form.get_by_role("button", name="Create account", exact=True)
        message = dialog.locator("#ccg-auth-message")
        expect(email).to_have_attribute("required", "")
        expect(username).to_have_attribute("required", "")
        expect(password).to_have_attribute("minlength", "10")
        assert display.get_attribute("required") is None
        for field in (email, username, display, password, submit):
            field.scroll_into_view_if_needed()
            rect = field.bounding_box()
            assert rect and rect["x"] >= 0 and rect["x"] + rect["width"] <= width + 1, (width, rect)
        # Actual click exercises browser FormData and the shared module's real validator.
        email.fill("member@sub.yopmail.com")
        username.fill("RetroFan64")
        display.fill("")
        password.fill("fixture-password-only")
        submit.click()
        expect(message).to_contain_text("permanent email")
        expect(submit).to_be_enabled()
        assert page.evaluate("window.__signupProbe.calls.length") == 0
        email.fill("member+fixture@my-custom-domain.co.uk")
        username.fill("fc18fb47")
        submit.click()
        expect(message).to_contain_text("meaningful public username")
        expect(submit).to_be_enabled()
        assert page.evaluate("window.__signupProbe.calls.length") == 0
        username.fill("Se\u0301amus64")
        password.fill("short")
        # Direct dispatch deliberately bypasses the HTML minlength check.
        # The shared module must reject weak credentials independently.
        form.dispatch_event("submit")
        expect(message).to_contain_text("at least 10 characters")
        expect(submit).to_be_enabled()
        assert page.evaluate("window.__signupProbe.calls.length") == 0
        password.fill("fixture-password-only")
        if width > 700:
            display.fill("Sea\u0301n O'Brien")
        # Two submissions in the same task and another while the API is pending.
        form.evaluate("""f => {
          f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        }""")
        page.wait_for_function("window.__signupProbe.calls.length === 1 && typeof window.__signupProbe.finish === 'function'")
        expect(submit).to_be_disabled()
        form.dispatch_event("submit")
        assert page.evaluate("window.__signupProbe.calls.length") == 1
        data = page.evaluate("window.__signupProbe.calls[0].options.data")
        assert data["username"] == "Séamus64"
        assert data["display_name"] == ("Seán O'Brien" if width > 700 else "Séamus64")
        assert not data["notify_new_games"] and not data["notify_newsletter"]
        assert data["notification_preferences_presented"] is True
        # Server rejection releases the submit lock without clearing fields.
        page.evaluate("window.__signupProbe.finish({ error: { message: 'Please register with a valid, permanent email address.' } })")
        expect(message).to_contain_text("permanent email")
        expect(submit).to_be_enabled()
        expect(username).to_have_value("Se\u0301amus64")
        form.get_by_label("Email me about new games and content", exact=True).check()
        submit.click()
        page.wait_for_function("window.__signupProbe.calls.length === 2")
        chosen = page.evaluate("window.__signupProbe.calls[1].options.data")
        assert chosen["notify_new_games"] is True and chosen["notify_newsletter"] is False
        assert chosen["notification_preferences_presented"] is True
        expect(submit).to_be_disabled()
        # A user with no session must not trigger profile bootstrap.
        page.evaluate("window.__signupProbe.finish({ data: { user: { id: 'fixture-only' }, session: null }, error: null })")
        expect(message).to_contain_text("confirmation link")
        expect(dialog.locator("#ccg-signin-form")).to_be_visible()
        expect(form).not_to_be_visible()
        assert username.input_value() == "" and password.input_value() == ""
        assert page.evaluate("window.__signupProbe.profileAccess") == 0

        # Exercise the genuine rendered login form and real browser FormData.
        # Legacy sign-in passwords must not be subjected to signup policy.
        login = dialog.locator("#ccg-signin-form")
        login_email = login.get_by_label("Email", exact=True)
        login_password = login.get_by_label("Password", exact=True)
        login_submit = login.get_by_role("button", name="Sign in", exact=True)
        login_email.fill("member+fixture@my-custom-domain.co.uk")
        login_password.fill("old")
        for control in (login_email, login_password, login_submit):
            control.scroll_into_view_if_needed()
            rect = control.bounding_box()
            assert rect and rect["x"] >= 0 and rect["x"] + rect["width"] <= width + 1, (width, rect)
        login.evaluate("""f => {
          f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        }""")
        page.wait_for_function("window.__signupProbe.signinCalls.length === 1 && typeof window.__signupProbe.finishSignin === 'function'")
        expect(login_submit).to_be_disabled()
        login.dispatch_event("submit")
        assert page.evaluate("window.__signupProbe.signinCalls.length") == 1
        assert page.evaluate("window.__signupProbe.signinCalls[0].password") == "old"
        page.evaluate("window.__signupProbe.finishSignin({ error: { code: 'email_not_confirmed' } })")
        expect(message).to_contain_text("confirm your email")
        expect(login_submit).to_be_enabled()
        login_submit.click()
        page.wait_for_function("window.__signupProbe.signinCalls.length === 2")
        page.evaluate("window.__signupProbe.finishSignin({ error: { status: 429 } })")
        expect(message).to_contain_text("Too many attempts")
        expect(login_submit).to_be_enabled()
        login_submit.click()
        page.wait_for_function("window.__signupProbe.signinCalls.length === 3")
        page.evaluate("window.__signupProbe.rejectSignin(new Error('Failed to fetch'))")
        expect(message).to_contain_text("Please try again")
        expect(login_submit).to_be_enabled()
        login_submit.click()
        page.wait_for_function("window.__signupProbe.signinCalls.length === 4")
        page.evaluate("window.__signupProbe.finishSignin({ error: { message: 'Invalid login credentials' } })")
        expect(message).to_contain_text("Invalid email or password")
        expect(login_submit).to_be_enabled()
        assert page.evaluate("window.__signupProbe.profileAccess") == 0
        assert not external, external
        print(f"PASS {width}x{height}: signup and login rendering, validation, single-flight, rate limit, retry and confirmation; no real network")
    finally:
        ctx.close()


RECOVERY_STUB = r"""(displayName) => {
  const username = 'legacy-handle-with-longer-name';
  const user = {id: 'fixture-owner'};
  let profile = {id:user.id, username, display_name:displayName, avatar_url:'fixture-avatar', role:'user'};
  const probe = window.__recoveryProbe = {ready:false, reads:0, updates:[], upserts:[], matched:true};
  const client = {
    from(table) {
      if (table !== 'profiles') throw Error('Unexpected table');
      return {
        select: () => ({eq: (key,id) => {
          if (key !== 'id' || id !== user.id) throw Error('Missing owner restriction');
          return {maybeSingle: async () => {
            probe.reads++;
            return {data:{...profile},error:null};
          }};
        }}),
        update: payload => ({eq:(key,id) => {
          if (key !== 'id' || id !== user.id) throw Error('Missing owner restriction');
          return {eq:(field,name) => {
            if (field !== 'username') throw Error('Missing unchanged-name restriction');
            return {select: () => ({maybeSingle: async () => {
              probe.updates.push({payload,id,name});
              if (!probe.matched || name !== profile.username) return {data:null,error:null};
              profile={...profile,...payload};
              return {data:{id},error:null};
            }})};
          }};
        }}),
        upsert: async payload => {
          probe.upserts.push(payload);
          return {data:null,error:{message:'Long names are not accepted by the server insert trigger'}};
        }
      };
    }
  };
  window.ccgSupabase = {
    checkCommunityReadiness: async () => ({ready:true}),
    waitForAuth: async () => ({user}),
    waitForSessionReady: async () => ({user}),
    resolveAuthReadyContext: () => {probe.ready=true;},
    getClient: async () => client
  };
}"""


def check_legacy_recovery(browser, width, height, needs_repair):
    ctx = browser.new_context(viewport={"width": width, "height": height}, service_workers="block")
    external = []

    def intercept(route):
        url = route.request.url
        if url == ORIGIN + "/":
            route.fulfill(status=200, content_type="text/html", body=FIXTURE)
        elif url.startswith(ORIGIN + "/") and url[len(ORIGIN):] in ASSETS:
            relative = url[len(ORIGIN):]
            route.fulfill(status=200, content_type=ASSETS[relative], path=str(ROOT / relative.lstrip("/")))
        elif url == ORIGIN + "/favicon.ico":
            route.fulfill(status=204)
        else:
            external.append(url)
            route.abort()

    ctx.route("**/*", intercept)
    display = "Member" if needs_repair else "Legacy Alias"
    ctx.add_init_script(script="(" + RECOVERY_STUB + ")(" + repr(display) + ")")
    page = ctx.new_page()
    page.set_default_timeout(10000)
    name = "legacy-handle-with-longer-name"
    try:
        page.goto(ORIGIN + "/", wait_until="load")
        page.wait_for_function("window.__recoveryProbe.ready")
        dialog = page.get_by_role("dialog", name="Join or log in")
        if not needs_repair:
            expect(dialog).not_to_be_visible()
            profile = page.evaluate("window.ccgCommunityAuth.getProfileReady()")
            assert profile["username"] == name and profile["display_name"] == display
            expect(dialog).not_to_be_visible()
            assert page.evaluate("window.__recoveryProbe.updates.length + window.__recoveryProbe.upserts.length") == 0
        else:
            expect(dialog).to_be_visible()
            form = dialog.locator("#ccg-username-form")
            field = form.get_by_label("Choose a public username", exact=True)
            submit = form.get_by_role("button", name="Save profile")
            message = dialog.locator("#ccg-auth-message")
            expect(field).to_have_value(name)
            # A modified long name stays invalid, even on a legacy account.
            field.fill(name.upper())
            submit.click()
            expect(message).to_contain_text("meaningful public username")
            assert page.evaluate("window.__recoveryProbe.updates.length + window.__recoveryProbe.upserts.length") == 0
            # An unchanged stored name can repair the display name without a new username or an insert.
            field.fill(name)
            page.evaluate("window.__recoveryProbe.matched=false")
            submit.click()
            expect(message).to_contain_text("Your profile changed")
            expect(submit).to_be_enabled()
            assert page.evaluate("window.__recoveryProbe.upserts.length") == 0
            page.evaluate("window.__recoveryProbe.matched=true")
            submit.click()
            expect(dialog).not_to_be_visible()
            profile = page.evaluate("window.ccgCommunityAuth.getProfileReady()")
            assert profile["username"] == name and profile["display_name"] == name
            assert profile["avatar_url"] == "fixture-avatar"
            writes = page.evaluate("window.__recoveryProbe.updates")
            assert writes == [{"payload":{"display_name":name},"id":"fixture-owner","name":name}] * 2
            assert page.evaluate("window.__recoveryProbe.upserts.length") == 0
        assert not external, external
        print(f"PASS {width}x{height}: legacy recovery repair={needs_repair}, exact owner update, no insert or network")
    finally:
        ctx.close()



def check_standalone_registration(browser, width, height):
    ctx = browser.new_context(viewport={"width": width, "height": height}, service_workers="block")
    external = []
    assets = {
        "/auth/register.html": "text/html",
        "/resources/css/auth.css": "text/css",
        "/js/ccg-auth-core.js": "application/javascript",
        "/resources/js/auth/ui-helpers.js": "application/javascript",
    }
    # Only the actual candidate page, shared auth module and CSS are served.
    # Stub the provider, analytics and config scripts; no real network or account.
    def intercept(route):
        url = route.request.url
        path = url[len(ORIGIN):] if url.startswith(ORIGIN + "/") else ""
        if path in assets:
            route.fulfill(status=200, content_type=assets[path], path=str(ROOT / path.lstrip("/")))
        elif path in ("/js/analytics.js", "/js/ccg-supabase-config.js", "/js/ccg-supabase-client.js", "/favicon.ico"):
            route.fulfill(status=200, content_type="application/javascript", body="")
        else:
            external.append(url)
            route.abort()

    ctx.route("**/*", intercept)
    ctx.add_init_script(script="(" + STUB + ")(); window.ccgSupabase.getCurrentUserContext = async () => ({user:null}); const getClient = window.ccgSupabase.getClient; window.ccgSupabase.getClient = async () => { const client = await getClient(); client.auth.getSession = async () => ({data:{session:null},error:null}); return client; };")
    page = ctx.new_page()
    page.set_default_timeout(10000)
    try:
        page.goto(ORIGIN + "/auth/register.html", wait_until="load")
        form = page.locator("#registerForm")
        expect(form).to_be_visible()
        email = form.get_by_label("Email", exact=True)
        username = form.get_by_label("Public username", exact=True)
        display = form.get_by_label("Public display name (optional)", exact=True)
        password = form.get_by_label("Password", exact=True)
        confirm = form.get_by_label("Confirm password", exact=True)
        submit = form.get_by_role("button", name="Create account", exact=True)
        message = page.locator("#formMessage")
        for control in (email, username, display, password, confirm, submit):
            control.scroll_into_view_if_needed()
            rect = control.bounding_box()
            assert rect and rect["x"] >= 0 and rect["x"] + rect["width"] <= width + 1, (width, rect)
        email.fill("member@sub.yopmail.com")
        username.fill("RetroFan64")
        password.fill("fixture-password-only")
        confirm.fill("fixture-password-only")
        submit.click()
        expect(message).to_contain_text("permanent email")
        email.fill("member+fixture@my-custom-domain.co.uk")
        username.fill("Guest")
        submit.click()
        expect(message).to_contain_text("meaningful public username")
        username.fill("Se\u0301amus64")
        display.fill("Member")
        submit.click()
        expect(message).to_contain_text("meaningful public display name")
        display.fill("")
        password.fill("short")
        form.dispatch_event("submit")
        expect(message).to_contain_text("at least 10 characters")
        password.fill("fixture-password-only")
        confirm.fill("different-fixture")
        submit.click()
        expect(message).to_contain_text("Passwords do not match")
        assert page.evaluate("window.__signupProbe.calls.length") == 0
        confirm.fill("fixture-password-only")
        if width > 700:
            display.fill("Sea\u0301n O'Brien")
        form.evaluate("""f => {
          f.dispatchEvent(new Event('submit', {bubbles:true,cancelable:true}));
          f.dispatchEvent(new Event('submit', {bubbles:true,cancelable:true}));
        }""")
        page.wait_for_function("window.__signupProbe.calls.length === 1 && typeof window.__signupProbe.finish === 'function'")
        expect(submit).to_be_disabled()
        form.dispatch_event("submit")
        assert page.evaluate("window.__signupProbe.calls.length") == 1
        data = page.evaluate("window.__signupProbe.calls[0].options.data")
        assert data["username"] == "Séamus64"
        assert data["display_name"] == ("Seán O'Brien" if width > 700 else "Séamus64")
        assert not data["notify_new_games"] and not data["notify_newsletter"]
        assert data["notification_preferences_presented"] is True
        page.evaluate("window.__signupProbe.finish({error:{status:429}})")
        expect(message).to_contain_text("Too many attempts")
        expect(submit).to_be_enabled()
        expect(username).to_have_value("Se\u0301amus64")
        games = form.get_by_label("Email me about new games", exact=True)
        news = form.get_by_label("Email me about videos, Retro Specials and newsletters", exact=True)
        expect(games).not_to_be_checked()
        expect(news).not_to_be_checked()
        # Exercise the other three choices with the intercepted provider only.
        # The last request confirms, so the existing post-confirmation guard still runs.
        choices = ((False, True), (True, True), (True, False))
        for attempt, (new_games, newsletter) in enumerate(choices, start=2):
            games.set_checked(new_games)
            news.set_checked(newsletter)
            submit.click()
            page.wait_for_function("n => window.__signupProbe.calls.length === n", arg=attempt)
            expect(submit).to_be_disabled()
            chosen = page.evaluate("window.__signupProbe.calls.at(-1).options.data")
            assert chosen["notify_new_games"] is new_games
            assert chosen["notify_newsletter"] is newsletter
            assert chosen["notification_preferences_presented"] is True
            if attempt < 1 + len(choices):
                page.evaluate("window.__signupProbe.finish({error:{status:429}})")
                expect(message).to_contain_text("Too many attempts")
                expect(submit).to_be_enabled()
        page.evaluate("window.__signupProbe.finish({data:{user:{id:'fixture-only'},session:null},error:null})")
        expect(message).to_contain_text("confirmation link")
        expect(form).not_to_be_visible()
        assert password.input_value() == "" and confirm.input_value() == ""
        form.dispatch_event("submit")
        assert page.evaluate("window.__signupProbe.calls.length") == 1 + len(choices)
        assert page.evaluate("window.__signupProbe.profileAccess") == 0
        assert not external, external
        print(f"PASS {width}x{height}: standalone registration validation, confirmation, single-flight and retry; no real network")
    finally:
        ctx.close()



def check_auth_native_fallback(browser, width, height):
    """Block the real auth-module import and exercise native browser form behavior.

    All requests are intercepted. Synthetic fields are never sent to any network.
    Even a programmatic native form.submit() must produce no credential payload.
    """
    cases = (
        ("login", ("email", "password")),
        ("forgot", ("email",)),
        ("reset", ("password", "confirmPassword")),
    )
    for name, fields in cases:
        ctx = browser.new_context(viewport={"width": width, "height": height}, service_workers="block")
        path = "/auth/" + name + ".html"
        posts = []
        unexpected = []
        blocked_module = []
        def intercept(route):
            request = route.request
            url = request.url
            if url == ORIGIN + path and request.method == "GET":
                route.fulfill(status=200, content_type="text/html", path=str(ROOT / path.lstrip("/")))
            elif request.method == "POST" and url == ORIGIN + path:
                posts.append((url, request.post_data or ""))
                route.fulfill(status=200, content_type="text/html", body="<p>Isolated empty native POST</p>")
            elif url == ORIGIN + "/resources/css/auth.css":
                route.fulfill(status=200, content_type="text/css", path=str(ROOT / "resources/css/auth.css"))
            elif url == ORIGIN + "/resources/js/auth/auth-core.js":
                blocked_module.append(True)
                route.abort()
            elif url in tuple(ORIGIN + p for p in (
                "/js/analytics.js", "/js/ccg-supabase-config.js", "/js/ccg-supabase-client.js",
                "/resources/js/auth/ui-helpers.js", "/resources/js/auth/auth-status.js", "/favicon.ico",
            )):
                route.fulfill(status=200, content_type="application/javascript", body="")
            else:
                unexpected.append((request.method, url))
                route.abort()
        ctx.route("**/*", intercept)
        page = ctx.new_page()
        page.set_default_timeout(10000)
        try:
            page.goto(ORIGIN + path, wait_until="load")
            form = page.locator("form")
            expect(form).to_be_visible()
            expect(form.locator('button[type="submit"]')).to_be_disabled()
            expect(page.locator("#formMessage")).to_contain_text("Loading secure")
            assert blocked_module, path
            for field in fields:
                control = form.locator("#" + field)
                control.fill("test@fixture.invalid" if field == "email" else "fixture-only-password")
                assert control.get_attribute("name") is None, (path, field)
            assert form.evaluate("f => [...new FormData(f).entries()]") == []
            form.locator("#" + fields[-1]).press("Enter")
            assert not posts and page.url == ORIGIN + path, (path, posts, page.url)
            with page.expect_navigation(wait_until="load"):
                form.evaluate("f => HTMLFormElement.prototype.submit.call(f)")
            assert posts == [(ORIGIN + path, "")], (path, posts)
            assert not unexpected, unexpected
            print(f"PASS {width}x{height}: {name} disabled with module import failure, forced native POST empty; no external network")
        finally:
            ctx.close()


def main():
    with sync_playwright() as pw:
        exe = os.environ.get("CHROME_BIN") or shutil.which("google-chrome") or shutil.which("chromium")
        browser = pw.chromium.launch(executable_path=exe, args=["--no-sandbox", "--disable-dev-shm-usage"])
        try:
            for width, height in ((320, 568), (390, 844), (1440, 900)):
                check(browser, width, height)
                check_standalone_registration(browser, width, height)
                check_auth_native_fallback(browser, width, height)
                for needs_repair in (False, True):
                    check_legacy_recovery(browser, width, height, needs_repair)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
