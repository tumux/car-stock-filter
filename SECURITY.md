# Security Policy

## Supported versions

Only the latest release (the version in `manifest.json` on `main`) receives fixes.

## Reporting a vulnerability

Please **do not** open a public issue. Use GitHub's private reporting instead:
[Report a vulnerability](https://github.com/tumux/car-stock-filter/security/advisories/new).

Include what you found, how to reproduce it and the extension version. You should get a reply
within 7 days.

## Scope

The extension runs only in your browser. It has no server, no accounts and sends no data anywhere
except plain GET/POST requests to the stock sites listed in `manifest.json`. Things worth reporting:

- Content from a stock site that can run script in the filter page (XSS) or in the extension.
- CSV export content that a spreadsheet would execute as a formula.
- Requests to any host other than the listed stock sites.
- Permissions broader than the extension needs.
