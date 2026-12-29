# OddsLink Data Explorer

Standalone HTML, CSS and JavaScript source with an optional Python standard-library local server.

## Quick start on Mac

1. Unzip the archive and open the extracted folder in Codex or VS Code.
2. For demo data, open `index.html` directly in your browser.
3. For real data, open a terminal in that folder and run:

   ```sh
   python3 server.py
   ```

4. Paste your OddsLink API key at the hidden terminal prompt. It is not written to disk, sent to the browser, or included in the project.
5. Open http://127.0.0.1:8000/ in your browser.
6. Choose a league, then click Retrieve live odds.

Each live scan calls OddsLink once for the selected league and three market families. Requests may consume API quota. The live route follows the documented OddsLink API shape. It is not tested with your actual key.

## Features

- Odds table with search and market filtering, and CSV export.
- Raw JSON response viewer and JSON export.
- Import JSON previously exported from OddsLink (decimal price format).
- Illustrative demo data to explore without API calls.
- Read-only potential arbitrage comparison and hypothetical equal-payout simulator.

The arbitrage scan matches fixture, full-game market and compatible line, excludes three-way moneylines and integer lines, and uses best prices across different sources. It does not verify bookmaker settlement rules, exchange fees, depth, stale quote timing, acceptance or bet limits. Gross return is theoretical; no bets are placed.

## Folder layout

- index.html — page markup
- css/style.css — styles
- js/app.js — UI, normalization and calculations
- assets/demo-data.js — fictional sample fixtures
- server.py — local-only API proxy (Python 3, no third-party packages)
- README.md — instructions

Never publish your API key, commit it to Git, or paste it into the JS source. The server binds to loopback only. Stop it with Ctrl+C.
