# MCP smoke test: Kiro drives the Banshee dashboard through the Playwright MCP server

Date: 2026-12-03

MCP config path: `.kiro/settings/mcp.json`  
Command: `npx -y @playwright/mcp@latest --headless --isolated`

URL opened: `http://localhost:20151/?seed=0xACE&budget=300&pace=0&autohaunt=1`

browser_* tools called (in order):
1. `browser_navigate`
2. `browser_wait_for` (time 8)
3. `browser_wait_for` (text "step 70 of 70")
4. `browser_snapshot`
5. `browser_click` (Shrink button)
6. `browser_wait_for` (text "Shrunk 70", time 30)
7. `browser_snapshot`
8. `browser_close`

Scream message: `TypeError: Cannot read properties of undefined (reading 'price')`  
Scream step: `step 70 of 70`

Shrink status line verbatim: `Shrunk 70 → 3 steps in 46 replays.`

Repro steps verbatim:
1. Type "short" into input (love-potion) — `type · html > body:nth-of-type(1) > div:nth-of-type(1) > aside:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(2) > input:nth-of-type(1)`
2. Click "Apply" — `click · #apply`
3. Click "Checkout" — `click · #checkout`

Shrunk step count: 3

Failures: the first two `browser_click` calls on the Shrink button failed (wrong element ref taken from the snapshot); the third, with ref e19, succeeded. Everything else completed as listed.
