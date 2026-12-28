import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {parseAdditionalCrtCatalog, preferSelectedCartridges, preferSierraCrossfireCrt, isVerifiedSierraCrossfireCrt} from "../js/ccg-c64/game-catalog.js";
import routes from "../scripts/c64-play-links/build-play-links.cjs";

const read = path => readFileSync(path, "utf8");
const approved = parseAdditionalCrtCatalog(JSON.parse(read("emulator/c64/media/cartridge-replacements/active.json")));
const visible = preferSierraCrossfireCrt(preferSelectedCartridges(approved));
const links = JSON.parse(read("play-links.json")).routes;
const cabinets = JSON.parse(read("emulator/c64/desktop-cabinets.json")).entries;
const editions = {
  "aztec-challenge": "owner-crt-more-aztec-challenge",
  "crossfire": "owner-crt-more-crossfiresierraonline-0c60e852f438",
  "dropzone": "owner-crt-more-dropzone",
  "paradroid": "owner-crt-more-paradroid",
  "uridium": "owner-crt-more-uridium-14770873b1ee"
};

for (const [slug,id] of Object.entries(editions)) {
  test(slug + " game page and short link load the exact approved cabinet edition", () => {
    const entry = visible.find(row => row.id === id);
    assert.ok(entry?.approved);
    const bytes = readFileSync(entry.url.slice(1));
    assert.equal(bytes.length, entry.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), entry.sha256);
    if (slug === "crossfire") assert.ok(isVerifiedSierraCrossfireCrt(entry));
    if (slug === "uridium") {
      const art = cabinets.find(row => row.slug === slug);
      assert.equal(art.entryId, id);
      assert.equal(art.sha256, entry.sha256);
    }
    const target = "/emulator/c64/?game=" + id + "&amp;autoplay=1";
    const page = read("games/" + slug + "/index.html");
    const buttons = page.match(/<a\b[^>]*data-ccg-play-in-emulator="true"[^>]*>/g) || [];
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].match(/\bhref="([^"]+)"/)?.[1], target);
    assert.equal(links.find(row => row.slug === slug)?.target, target);
    assert.equal(read("play/" + slug + "/index.html"), routes.html(target, "/games/" + slug + "/"));
  });
}
