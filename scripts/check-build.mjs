import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const outputDirectory = resolve('dist/trails-ng-ui/browser');
const expectedBundles = ['main.js', 'polyfills.js', 'styles.css'];
const expectedBundleNames = new Set(expectedBundles);

async function verifyBuildArtifacts() {
  const files = await readdir(outputDirectory);
  const bundles = files.filter((file) => ['.js', '.css'].includes(extname(file)));
  assert.deepEqual(bundles.sort(), [...expectedBundleNames].sort(), 'Build must emit only the stable JS/CSS bundles.');

  const html = await readFile(join(outputDirectory, 'index.html'), 'utf8');
  assert.match(html, /<base href="\.\/">/, 'HTML must use a relative base URL for prefix deployment.');
  for (const bundle of expectedBundles) assert.ok(html.includes(bundle), `index.html must reference ${bundle}.`);

  const config = await readFile(join(outputDirectory, 'trails.conf'), 'utf8');
  assert.ok(config.includes('TRAILS_SERVICE_LOCATION='), 'Build output must include the runtime configuration file.');
  const serviceLocation = config.match(/^TRAILS_SERVICE_LOCATION=(.*)$/m)?.[1]?.trim();
  if (serviceLocation) {
    assert.match(serviceLocation, /^(?:https?:\/\/[^/]+|\/(?!\/))/, 'Configured service location must be a URL or path.');
  }
}

async function verifyPrefixDeployment() {
  const html = await readFile(join(outputDirectory, 'index.html'), 'utf8');
  const prefixUrl = new URL('/tenant/ui/', 'https://prefix.test');
  const deepLink = new URL('#/data', prefixUrl);
  assert.equal(deepLink.pathname, '/tenant/ui/', 'Hash navigation must retain the deployment prefix.');

  const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
  for (const reference of references) {
    if (reference === './' || /^(?:[a-z]+:|\/\/|#|data:)/i.test(reference)) continue;
    const assetUrl = new URL(reference, prefixUrl);
    assert.ok(assetUrl.pathname.startsWith('/tenant/ui/'), `Asset must stay beneath deployment prefix: ${reference}`);
    const assetPath = resolve(outputDirectory, decodeURIComponent(assetUrl.pathname.slice('/tenant/ui/'.length)));
    assert.ok((await stat(assetPath)).isFile(), `Prefix URL must resolve to a built asset: ${assetUrl.pathname}`);
  }

  const serverConfig = await readFile('docker/nginx/default.conf', 'utf8');
  assert.match(serverConfig, /try_files\s+\$uri\s+\$uri\/\s+=404;/, 'Nginx must serve directory indexes and return 404 for missing assets.');
  assert.doesNotMatch(serverConfig, /try_files[^;]*\/index\.html/, 'Nginx must not require SPA fallback routing.');
}

await verifyBuildArtifacts();
await verifyPrefixDeployment();
console.log('Build artifact and path-prefix checks passed.');
