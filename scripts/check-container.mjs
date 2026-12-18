import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { request } from 'node:http';
import { request as requestTls } from 'node:https';

const origin = process.argv[2];
assert.ok(origin, 'Usage: node scripts/check-container.mjs <container-origin>');
const basePath = process.argv[3] ?? '/';
const baseUrl = new URL(basePath.endsWith('/') ? basePath : `${basePath}/`, origin);

function assetPath(path) {
  return new URL(path, baseUrl).pathname;
}

function get(path, acceptGzip = false) {
  return new Promise((resolveResponse, reject) => {
      const url = new URL(path, origin);
    const client = url.protocol === 'https:' ? requestTls : request;
    const outgoing = client(url, { headers: acceptGzip ? { 'Accept-Encoding': 'gzip' } : {} }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolveResponse({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks),
      }));
    });
    outgoing.on('error', reject);
    outgoing.end();
  });
}

async function waitForContainer() {
  let lastError;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      return await get(assetPath(''));
    } catch (error) {
      lastError = error;
      await new Promise((resolveWait) => setTimeout(resolveWait, 500));
    }
  }
  throw lastError ?? new Error('Container did not become available.');
}

const rootResponse = await waitForContainer();
assert.equal(rootResponse.status, 200, 'Root URL must serve the application.');
const indexResponse = await get(assetPath('index.html'));
assert.equal(indexResponse.status, 200);
assert.match(indexResponse.headers['cache-control'] ?? '', /no-store/);
const indexHtml = indexResponse.body.toString('utf8');
assert.match(indexHtml, /<base href="\.\/">/);

for (const bundle of ['main.js', 'polyfills.js', 'styles.css']) {
  assert.ok(indexHtml.includes(bundle), `index.html must reference ${bundle}.`);
  const asset = await get(assetPath(bundle), true);
  assert.equal(asset.status, 200, `${bundle} must be served.`);
  assert.match(asset.headers['cache-control'] ?? '', /no-cache/);
  assert.match(asset.headers['content-type'] ?? '', bundle.endsWith('.css') ? /text\/css/ : /javascript/);
  assert.match(asset.headers.vary ?? '', /Accept-Encoding/i);
  const expected = await readFile(`dist/trails-ng-ui/browser/${bundle}`, 'utf8');
  const isCompressed = asset.headers['content-encoding'] === 'gzip';
  if (Buffer.byteLength(expected) >= 1024) assert.ok(isCompressed, `${bundle} must be gzip-compressed.`);
  const uncompressed = isCompressed ? gunzipSync(asset.body).toString('utf8') : asset.body.toString('utf8');
  assert.equal(uncompressed, expected, `${bundle} must decompress to the built artifact.`);
}

const runtimeConfig = await get(assetPath('trails.conf'));
assert.equal(runtimeConfig.status, 200);
assert.match(runtimeConfig.headers['cache-control'] ?? '', /no-store/);
assert.match(runtimeConfig.body.toString('utf8'), /^TRAILS_SERVICE_LOCATION=\S+/m);

const missingAsset = await get(assetPath('missing-asset.js'));
assert.equal(missingAsset.status, 404, 'Unknown assets must return 404 rather than the app shell.');
console.log('Container HTTP, gzip, cache, config, and 404 smoke checks passed.');
