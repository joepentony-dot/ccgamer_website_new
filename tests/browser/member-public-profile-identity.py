#!/usr/bin/env python3
"""Isolated browser qualification of the real profile-settings and public-member modules.

No account or Supabase endpoint is accessed; all requests are explicitly intercepted.
The existing activation of the optional public-profile component is unchanged.
"""
from pathlib import Path
from urllib.parse import urlencode, parse_qs, urlparse
import json
import os
import shutil

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = "http://127.0.0.1:8123"
HUB = """<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<main id="memberHub"><section id="memberSettings"><div class="profile-actions"></div></section></main>
<script type="module" src="/resources/js/auth/member-community.js"></script>"""
PUBLIC = """<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<main id="publicMemberPage"><p id="publicMemberLoading">Loading</p>
<section id="publicMemberHero" hidden><h1 id="publicMemberName"></h1><p id="publicMemberMeta"></p><p id="publicMemberBio"></p></section>
<section id="publicMemberSections" hidden><div id="publicMemberTopPicksGrid"></div>
<section id="publicMemberBadges"><div id="publicMemberBadgesGrid"></div></section>
<section id="publicMemberSharedList" hidden><h2 id="publicMemberSharedListTitle"></h2><div id="publicMemberSharedListGrid"></div></section></section></main>
<script type="module" src="/resources/js/auth/public-member.js"></script>"""
ASSETS = {
    "/resources/js/auth/member-community.js": "application/javascript",
    "/resources/js/auth/public-member.js": "application/javascript",
    "/resources/js/auth/supabase-client.js": "application/javascript",
    "/js/ccg-auth-core.js": "application/javascript",
    "/resources/css/member-community.css": "text/css",
    "/resources/css/public-member-profile-phase9.css": "text/css",
    "/resources/css/commodore-completionist.css": "text/css",
}
STUB = r"""(name) => {
  const probe = window.__profileProbe = { writes: [], reads: [], rpc: [], copy: [], duplicate: false };
  let record = { username: name, display_name: name, public_bio: '', is_public: false,
    show_top_picks: false, show_badges: false, public_list_key: 'none', public_list_title: 'My Collection' };
  const client = {
    auth: { getUser: async () => ({data: {user: {id: 'fixture-only'}}, error: null}) },
    from(table) {
      if (table === 'member_submissions') return {select: () => ({eq: () => ({order: () => ({limit: async () => ({data: [], error: null})})})})};
      if (table !== 'profiles') throw Error('Unexpected table: ' + table);
      return {
        select() { return {eq(id, value) {
          if (id !== 'id' || value !== 'fixture-only') throw Error('Unexpected owner filter');
          probe.reads.push(value);
          return {maybeSingle: async () => ({data: {...record}, error: null})};
        }}; },
        update(payload) { return {eq(id, value) {
          if (id !== 'id' || value !== 'fixture-only') throw Error('Unexpected owner filter');
          return {select: () => ({single: async () => {
            probe.writes.push(payload);
            if (probe.duplicate) return {data: null, error: {code: '23505'}};
            record = {...record, ...payload};
            return {data: {...record}, error: null};
          }})};
        }}; }
      };
    },
    async rpc(fn, args) {
      probe.rpc.push({fn, args});
      if (fn === 'get_my_member_activity') return {data: [], error: null};
      const privateFixture = new URL(location.href).searchParams.has('fixturePrivate');
      if (fn === 'get_my_public_profile_preview') return {data: {...record, bio: 'Private fixture'}, error: null};
      if (fn !== 'get_public_member_profile') throw Error('Unexpected RPC: ' + fn);
      return {data: !privateFixture && args.member_handle === name ? {...record, is_public: true} : null, error: null};
    }
  };
  window.ccgSupabase = {getClient: async () => client};
  Object.defineProperty(navigator, 'clipboard', {value: {writeText: async value => { probe.copy.push(value); }}});
}"""


def check(browser, width, height, name):
    ctx = browser.new_context(viewport={"width": width, "height": height}, service_workers="block")
    external = []

    def intercept(route):
        url = urlparse(route.request.url)
        if f"{url.scheme}://{url.netloc}" != ORIGIN:
            external.append(route.request.url)
            route.abort()
        elif url.path == "/":
            route.fulfill(status=200, content_type="text/html", body=HUB)
        elif url.path == "/community/member.html":
            route.fulfill(status=200, content_type="text/html", body=PUBLIC)
        elif url.path in ASSETS:
            route.fulfill(status=200, content_type=ASSETS[url.path], path=str(ROOT / url.path.lstrip("/")))
        elif url.path == "/games/games-search.json":
            route.fulfill(status=200, content_type="application/json", body="[]")
        elif url.path == "/favicon.ico":
            route.fulfill(status=204)
        else:
            external.append(route.request.url)
            route.abort()

    ctx.route("**/*", intercept)
    ctx.add_init_script(script=f"({STUB})({json.dumps(name)})")
    page = ctx.new_page()
    page.set_default_timeout(10000)
    try:
        page.goto(ORIGIN + "/")
        field = page.locator("#memberPublicUsername")
        expect(field).to_have_value(name)
        page.locator("#memberPublicSettings summary").click()
        status = page.locator("#memberPublicProfileStatus")
        save = page.get_by_role("button", name="Save public profile")
        preview = page.locator("#memberOpenPublicProfile")
        copy = page.locator("#memberCopyPublicLink")
        enabled = page.locator("#memberPublicEnabled")
        expect(enabled).not_to_be_checked()
        # A real input event must preserve the selected spelling, accents and script.
        field.fill("")
        field.fill(name)
        expect(field).to_have_value(name)
        assert parse_qs(urlparse(preview.get_attribute("href")).query)["u"] == [name]
        copy.click()
        assert parse_qs(urlparse(page.evaluate("window.__profileProbe.copy[0]")).query)["u"] == [name]
        page.locator("#memberPublicBio").fill("Fixture bio")
        save.click()
        expect(status).to_contain_text("remains private")
        first = page.evaluate("window.__profileProbe.writes[0]")
        assert first["username"] == name and first["public_bio"] == "Fixture bio" and not first["is_public"]
        enabled.check()
        page.locator("#memberPublicListKey").select_option("owned")
        save.click()
        expect(status).to_contain_text("saved and visible")
        second = page.evaluate("window.__profileProbe.writes[1]")
        assert second["username"] == name and second["is_public"] and second["public_list_key"] == "owned"
        # Invalid changes are not silently transformed into a different identity.
        for invalid in ("fc18fb47", "guest", "member@example.com", "A" * 25):
            field.fill(invalid)
            expect(field).to_have_value(invalid)
            expect(preview).not_to_be_visible()
            expect(copy).to_be_disabled()
            save.click()
            expect(status).to_contain_text("meaningful public username")
            assert page.evaluate("window.__profileProbe.writes.length") == 2
        field.fill("Other Name")
        page.evaluate("window.__profileProbe.duplicate = true")
        save.click()
        expect(status).to_contain_text("already in use")
        assert page.evaluate("window.__profileProbe.writes[2].username") == "Other Name"
        # Use an actual percent-encoded link; no client-side case-folding before the server RPC.
        public_url = ORIGIN + "/community/member.html?" + urlencode({"u": name})
        page.goto(public_url)
        expect(page.locator("#publicMemberName")).to_have_text(name)
        assert page.evaluate("window.__profileProbe.rpc[0]") == {"fn": "get_public_member_profile", "args": {"member_handle": name}}
        page.goto(public_url + "&fixturePrivate=1")
        expect(page.locator("#publicMemberLoading")).to_contain_text("private, unavailable")
        expect(page.locator("#publicMemberHero")).not_to_be_visible()
        # Private owner preview remains a distinct authenticated RPC; no public lookup or disclosure.
        page.goto(ORIGIN + "/community/member.html?preview=1")
        expect(page.locator("#publicMemberPreviewNotice")).to_contain_text("Only you can see this preview")
        assert page.evaluate("window.__profileProbe.rpc.map(x => x.fn)") == ["get_my_public_profile_preview"]
        assert not external, external
        print(f"PASS {width}x{height} {name}: exact identity, private/public settings, invalid changes, duplicate, encoded lookup, owner preview")
    finally:
        ctx.close()


def main():
    with sync_playwright() as pw:
        exe = os.environ.get("CHROME_BIN") or shutil.which("google-chrome") or shutil.which("chromium")
        browser = pw.chromium.launch(executable_path=exe, args=["--no-sandbox", "--disable-dev-shm-usage"])
        try:
            for width, height in ((320, 568), (390, 844), (1440, 900)):
                for name in ("Séamus64", "玩家", "Al"):
                    check(browser, width, height, name)
            check(browser, 1440, 900, "legacy-handle-with-longer-name")
        finally:
            browser.close()


if __name__ == "__main__":
    main()
