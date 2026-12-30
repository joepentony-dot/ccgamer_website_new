"""Launch private compatibility fixtures with an explicit local Chromium only.

Hosted qualification must continue using its installed Playwright-pinned
headless shell. A local binary override is diagnostic evidence only, not a
substitute for the hosted gate or an actual guest/hardware acceptance.
"""
import os


def launch_native_chromium(playwright):
    override = os.getenv("COLDITZ_CHROMIUM")
    if override and os.getenv("GITHUB_ACTIONS") != "true":
        return playwright.chromium.launch(headless=True, executable_path=override)
    return playwright.chromium.launch(headless=True)
