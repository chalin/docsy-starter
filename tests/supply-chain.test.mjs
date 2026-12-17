import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Narrow regression guards over the gates this repo commits: the locked
// install-script inventory, its allowScripts disposition, the hugo-extended
// name check, and the .npmrc assignment set. Docsy's
// tests/supply-chain-audit.test.mjs is the full form; port more of it only
// when a new invariant needs guarding.

const read = (rel) =>
  readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const readJSON = (rel) => JSON.parse(read(rel));

test('locked install-script packages match the reviewed inventory', () => {
  const { packages } = readJSON('package-lock.json');
  const withInstallScript = Object.entries(packages)
    .filter(([, pkg]) => pkg.hasInstallScript)
    .map(([key]) => key);
  assert.deepEqual(
    withInstallScript,
    // @parcel/watcher is lock-only: an optional dep of the pure-JS sass
    // fallback that sass-embedded ships for platforms without a prebuilt
    // binary (none we run), so it never installs; denied for defense in
    // depth should the tree ever change.
    ['node_modules/@parcel/watcher'],
    'locked install-script packages match the reviewed inventory',
  );
});

test('allowScripts covers exactly the locked install-script packages', () => {
  // The deny is unversioned: false for every version.
  assert.deepEqual(
    readJSON('package.json').allowScripts,
    { '@parcel/watcher': false },
    'allowScripts covers exactly the locked install-script packages',
  );
});

test('hugo-extended is outside the manifest and the lockfile', () => {
  // The inventory test only sees hasInstallScript. A lock entry can omit
  // that flag and still name the package.
  const manifest = readJSON('package.json');
  const manifestNames = [
    'dependencies',
    'devDependencies',
    'optionalDependencies',
    'peerDependencies',
  ].flatMap((key) => Object.keys(manifest[key] ?? {}));
  const lockNames = Object.keys(readJSON('package-lock.json').packages);
  const hits = [
    ...manifestNames.filter((name) => name === 'hugo-extended'),
    ...lockNames.filter(
      (key) =>
        key === 'node_modules/hugo-extended' ||
        key.endsWith('/node_modules/hugo-extended'),
    ),
  ];
  assert.deepEqual(
    hits,
    [],
    'hugo-extended is outside the manifest and the lockfile',
  );
});

test('.npmrc carries exactly the reviewed npm settings', () => {
  // npm takes a key's last assignment, so spot-checks can be reversed by a
  // later line: pin the full assignment set.
  const lines = read('.npmrc')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
  assert.deepEqual(
    lines,
    [
      'min-release-age=7',
      'strict-allow-scripts=true',
      'engine-strict=true',
      'ignore-scripts=true',
      'script-shell=bash',
    ],
    '.npmrc carries exactly the reviewed npm settings',
  );
});
