// Inspect the unauthenticated Clarity shell in a real headless browser.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const [browserBinary, applicationOrigin, evidenceRoot] = process.argv.slice(2);
const evidenceDirectory = await mkdtemp(join(evidenceRoot, 'clarity-desktop-'));
const browserProfile = await mkdtemp(join(tmpdir(), 'clarity-profile-'));
const browserProcess = spawn(browserBinary, [
  '--headless=new',
  '--disable-background-networking',
  '--no-first-run',
  '--remote-debugging-port=0',
  `--user-data-dir=${browserProfile}`,
  'about:blank',
], { stdio: 'ignore' });
let devToolsSocket;

try {
  const debuggingPort = await waitFor(async () => {
    const activePortFile = await readFile(join(browserProfile, 'DevToolsActivePort'), 'utf8').catch(() => '');
    return activePortFile.split('\n')[0];
  });
  const debuggingTargets = await (await fetch(`http://127.0.0.1:${debuggingPort}/json/list`)).json();
  const pageTarget = debuggingTargets.find(target => target.type === 'page');
  if (!pageTarget) {
    throw new Error('The headless browser did not expose a page target.');
  }

  devToolsSocket = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise(resolve => devToolsSocket.addEventListener('open', resolve, { once: true }));
  const pendingRequests = new Map();
  let nextRequestId = 0;

  devToolsSocket.onmessage = ({ data }) => {
    const response = JSON.parse(data);
    if (!response.id) {
      return;
    }

    const pendingRequest = pendingRequests.get(response.id);
    pendingRequests.delete(response.id);
    if (response.error) {
      pendingRequest.reject(Error(response.error.message));
      return;
    }
    pendingRequest.resolve(response.result);
  };

  async function sendDevToolsCommand(method, params = {}) {
    const requestId = ++nextRequestId;
    return new Promise((resolve, reject) => {
      pendingRequests.set(requestId, { resolve, reject });
      devToolsSocket.send(JSON.stringify({ id: requestId, method, params }));
    });
  }

  await sendDevToolsCommand('Page.enable');
  await sendDevToolsCommand('Emulation.setDeviceMetricsOverride', {
    width: 1600,
    height: 1050,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await sendDevToolsCommand('Page.navigate', { url: applicationOrigin });

  const shellRendered = await waitFor(() => evaluateInPage(
    'document.body.innerText.includes("Data management")',
  ));
  const loginRouteIsOpen = await evaluateInPage('location.pathname === "/login"');
  const loginLinkIsVisible = await evaluateInPage('Boolean(document.querySelector("a[href=\\"/login\\"]"))');
  const passwordInputIsVisible = await evaluateInPage('Boolean(document.querySelector("input[type=\\"password\\"]"))');
  assert.equal(shellRendered, true);
  assert.equal(loginRouteIsOpen, false);
  assert.equal(loginLinkIsVisible, false);
  assert.equal(passwordInputIsVisible, false);

  const screenshot = await sendDevToolsCommand('Page.captureScreenshot');
  await writeFile(join(evidenceDirectory, '01-service-shell.png'), Buffer.from(screenshot.data, 'base64'));
  const requestedResources = await evaluateInPage(
    'performance.getEntriesByType("resource").map(entry => entry.name)',
  );
  const identityProviderWasContacted = requestedResources.some(resourceUrl => /keycloak|openid-connect|\/token/i.test(resourceUrl));
  assert.equal(identityProviderWasContacted, false);
  await writeFile(join(evidenceDirectory, 'requests.json'), JSON.stringify(requestedResources, null, 2));
  console.log('Unauthenticated shell rendered without login UI or identity-provider requests. Evidence:', evidenceDirectory);

  async function evaluateInPage(expression) {
    const evaluation = await sendDevToolsCommand('Runtime.evaluate', { expression, returnByValue: true });
    if (evaluation.exceptionDetails) {
      const errorDescription = evaluation.exceptionDetails.exception?.description;
      throw Error(errorDescription || expression);
    }
    return evaluation.result.value;
  }
} finally {
  devToolsSocket?.close();
  browserProcess.kill();
}

async function waitFor(readValue) {
  for (let attempt = 0; attempt < 150; attempt++) {
    const value = await readValue();
    if (value) {
      return value;
    }
    await delay(100);
  }
  throw Error('Timed out waiting for the Clarity shell.');
}
