// Serve one production build with replacement configuration files as local fixtures.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const [browserBinary, temporaryDirectory] = process.argv.slice(2);
const evidenceDirectory = await mkdtemp(join(temporaryDirectory, 'clarity-config-'));
const browserRoot = 'dist/trails-frontend-clarity/browser';
const runtimeConfigurationFile = join(evidenceDirectory, 'trails.conf');
const discoveryRequests = [];

function createFixtureServer() {
  return createServer(async (request, response) => {
    const requestPath = new URL(request.url, 'http://localhost').pathname;
    if (requestPath.endsWith('/capabilities')) {
      discoveryRequests.push({
        path: requestPath,
        authorization: request.headers.authorization,
        cookie: request.headers.cookie,
      });
      response.setHeader('Content-Type', 'application/json');
      let authenticationIsRequired = 'true';
      if (requestPath.startsWith('/first')) {
        authenticationIsRequired = 'false';
      }
      response.end(JSON.stringify([
        { name: 'AUTHENTICATION_REQUIRED', description: 'Access policy', value: authenticationIsRequired },
      ]));
      return;
    }

    const assetName = getAssetName(requestPath);
    let assetPath = join(browserRoot, assetName);
    if (requestPath === '/trails.conf') {
      assetPath = runtimeConfigurationFile;
    }

    try {
      const fileContents = await readFile(assetPath);
      response.setHeader('Content-Type', contentTypeFor(assetName));
      if (requestPath === '/live') {
        response.setHeader('Set-Cookie', 'test_cookie=present; Path=/');
      }
      response.end(fileContents);
    } catch {
      response.writeHead(404).end();
    }
  });
}

function getAssetName(requestPath) {
  if (requestPath === '/live') {
    return 'index.html';
  }
  if (requestPath === '/trails.conf') {
    return '';
  }
  return requestPath.slice(1);
}

function contentTypeFor(assetName) {
  const knownTypes = {
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.png': 'image/png',
  };
  return knownTypes[extname(assetName)] ?? 'text/plain';
}

async function openConfiguredPage(servicePrefix, expectedText, browserProfile) {
  await writeFile(runtimeConfigurationFile, `TRAILS_SERVICE_LOCATION=${servicePrefix}\n`);
  const firstDiscoveryIndex = discoveryRequests.length;
  const browserProcess = spawn(browserBinary, [
    '--headless=new',
    '--no-first-run',
    '--disable-background-networking',
    `--user-data-dir=${join(evidenceDirectory, browserProfile)}`,
    '--dump-dom',
    '--virtual-time-budget=6000',
    `http://127.0.0.1:${fixtureServer.address().port}/live`,
  ], { stdio: ['ignore', 'pipe', 'ignore'] });
  let documentHtml = '';
  browserProcess.stdout.on('data', chunk => { documentHtml += chunk; });
  const exitCode = await new Promise(resolve => browserProcess.on('close', resolve));

  assert.equal(exitCode, 0, 'The headless browser should finish successfully.');
  assert.ok(documentHtml.includes(expectedText), `${expectedText}\n${documentHtml.slice(0, 2000)}`);
  assert.ok(!documentHtml.includes('Sign in to Trails'));
  return {
    servicePrefix,
    expectedText,
    discoveryRequests: discoveryRequests.slice(firstDiscoveryIndex),
  };
}

const fixtureServer = createFixtureServer();
await new Promise(resolve => fixtureServer.listen(0, '127.0.0.1', resolve));

try {
  const malformedServicePrefix = `http:///127.0.0.1:${fixtureServer.address().port}/invalid`;
  const configuredPages = [
    { prefix: '/first', expected: 'Data management', profile: 'first-service' },
    { prefix: '/second/api/', expected: 'Data management', profile: 'second-service' },
    { prefix: '', expected: 'We could not complete that request', profile: 'missing-service' },
    { prefix: malformedServicePrefix, expected: 'We could not complete that request', profile: 'invalid-service' },
  ];
  for (const [index, configuredPage] of configuredPages.entries()) {
    const observedPage = await openConfiguredPage(
      configuredPage.prefix,
      configuredPage.expected,
      configuredPage.profile,
    );
    console.log(JSON.stringify({ load: index + 1, ...observedPage }));
  }

  assert.deepEqual(discoveryRequests, [
    { path: '/first/api/capabilities', authorization: undefined, cookie: undefined },
    { path: '/second/api/capabilities', authorization: undefined, cookie: undefined },
  ]);
  console.log('The configured app route does not depend on authentication metadata.');
  console.log('Discovery sends no cookies or authorization. Invalid service locations show the service error.');
} finally {
  fixtureServer.close();
}
