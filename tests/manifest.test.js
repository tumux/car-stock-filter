// Keeps the metadata files in agreement: one version, and every host the
// extension recognises is also granted and matched in manifest.json.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
// hosts.js is a browser script that assigns to `self`.
const HOSTS = new Function('self', fs.readFileSync(path.join(root, 'hosts.js'), 'utf8') + '; return self.VWSF_HOSTS;')({});

test('manifest.json and package.json have the same version', () => {
  assert.strictEqual(manifest.version, pkg.version);
});

test('every host in hosts.js has a content-script match', () => {
  const matches = manifest.content_scripts.flatMap((c) => c.matches);
  for (const host of Object.keys(HOSTS)) {
    assert.ok(matches.some((m) => new URL(m.replace('*', 'x')).host === host), host);
  }
});

test('every scraped host is in host_permissions', () => {
  const granted = manifest.host_permissions.map((p) => new URL(p.replace('*', 'x')).host);
  // www.bmw.lt only hosts the button; its data comes from the quadratura store.
  for (const host of Object.keys(HOSTS).filter((h) => h !== 'www.bmw.lt')) {
    assert.ok(granted.includes(host), host);
  }
});
