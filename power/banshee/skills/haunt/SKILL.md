---
name: haunt
description: Haunt a web page with Banshee through the Playwright MCP server, wait for the scream, shrink the trace, and report the minimal repro as a Playwright test
---
# Haunt a page

Use this when asked to "haunt", "fuzz" or "monkey test" a page that is served next to the Banshee dashboard.

## Step 1: Open the dashboard
With the Playwright MCP tools, `browser_navigate` to the dashboard with query parameters: `?seed=<hex or int>&budget=<n>&pace=0&autohaunt=1`. The ghost starts immediately. Without `autohaunt=1`, click the **Haunt** button.

## Step 2: Wait for the scream
`browser_wait_for` the text `step N of N` in the Scream panel, or `no failures` in the status line when the budget runs out. Read the failure source, message and step from a `browser_snapshot`.

## Step 3: Shrink
Click **Shrink**. `browser_wait_for` the text `Shrunk` (the status line reads `Shrunk N -> M steps in K replays`). Take one `browser_snapshot` and read the Repro panel: the numbered steps are the minimal repro.

## Step 4: Report
Write a short report: seed, budget, failure, `N -> M` shrink, the steps verbatim, and the repro URL from the Repro panel. If asked for a test, click **Export Playwright test** or rebuild it from the steps: `goto` the target URL, one `page.locator(selector)` call per step, then `expect(errors).toEqual([])` with `page.on('pageerror')` and `page.on('console')` collectors.

## Rules
- Never edit the app to make the repro pass; propose the fix separately (the `exorcist` agent in this repo does that).
- One shrink per failure; if the full trace does not reproduce, say so instead of retrying.