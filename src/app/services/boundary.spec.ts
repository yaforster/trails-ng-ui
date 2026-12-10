import { afterEach, expect, it, vi } from 'vitest';
import { LiveAdapter } from './live-adapter';
import { capabilitiesAreValid, discoveryRequest } from '../shared/mapper/capabilities';
import { serviceEndpoint } from '../shared/util/service-endpoint';

const capability = (value: string) => ({ name: 'AUTHENTICATION_REQUIRED', description: 'Access policy', value });
afterEach(() => vi.unstubAllGlobals());

it.each(['/tenant','/tenant/','/tenant/api','/tenant/api/'])('preserves service prefix %s', prefix => {
  expect(serviceEndpoint(prefix, 'https://example.invalid', discoveryRequest().url))
    .toBe('https://example.invalid/tenant/api/capabilities');
});

it.each(['','not/a/prefix','https://user:secret@example.invalid','//elsewhere','/a?token=x'])('rejects invalid prefix %s', prefix => {
  expect(() => serviceEndpoint(prefix, 'https://example.invalid', discoveryRequest().url)).toThrow();
});

it.each(['true', 'false', 'unexpected'])('accepts valid capabilities without branching on authentication value %s', async value => {
  const send = vi.fn()
    .mockResolvedValueOnce(new Response('TRAILS_SERVICE_LOCATION=/tenant/api\nTRAILS_KEYCLOAK_TOKEN_URL=ignored'))
    .mockResolvedValueOnce(Response.json([capability(value)]));
  vi.stubGlobal('fetch', send);
  const adapter = new LiveAdapter();

  const discovered = await adapter.discover();
  const sentWithoutCredentials = send.mock.calls.every(([, options]) => options.credentials === 'omit');
  const sentWithoutHeaders = send.mock.calls.every(([, options]) => options.headers === undefined);

  expect({ discovered, available: adapter.available, configuration: adapter.configuration,
    capabilitiesRequest: send.mock.calls[1][0], sentWithoutCredentials, sentWithoutHeaders })
    .toEqual({ discovered: true, available: true, configuration: { service: `${location.origin}/tenant/api` },
      capabilitiesRequest: `${location.origin}/tenant/api/capabilities`, sentWithoutCredentials: true,
      sentWithoutHeaders: true });
});

it('blocks missing configuration without requesting capabilities', async () => {
  const send = vi.fn().mockResolvedValueOnce(new Response('TRAILS_SERVICE_LOCATION='));
  vi.stubGlobal('fetch', send);
  const adapter = new LiveAdapter();
  const discovered = await adapter.discover();
  expect({ discovered, requestCount: send.mock.calls.length, configuration: adapter.configuration })
    .toEqual({ discovered: false, requestCount: 1, configuration: undefined });
});

it.each([
  { metadata: [] },
  { metadata: [{ name: 'AUTHENTICATION_REQUIRED', value: true }] },
])('rejects incomplete capability metadata $metadata', ({ metadata }) => {
  expect(capabilitiesAreValid(metadata)).toBe(false);
});

it('does not let a stale discovery overwrite the latest service location', async () => {
  let finishOldCapabilities!: (response: Response) => void;
  const oldCapabilities = new Promise<Response>(resolve => { finishOldCapabilities = resolve; });
  const send = vi.fn()
    .mockResolvedValueOnce(new Response('TRAILS_SERVICE_LOCATION=https://old.example'))
    .mockReturnValueOnce(oldCapabilities)
    .mockResolvedValueOnce(new Response('TRAILS_SERVICE_LOCATION=https://new.example'))
    .mockResolvedValueOnce(Response.json([capability('true')]));
  vi.stubGlobal('fetch', send);
  const adapter = new LiveAdapter();
  const olderDiscovery = adapter.discover();
  await vi.waitFor(() => {
    if (send.mock.calls.length < 2) {
      throw new Error('The older discovery has not reached capability loading yet.');
    }
  });
  const newestDiscovery = await adapter.discover();
  finishOldCapabilities(Response.json([capability('false')]));
  await olderDiscovery;

  expect({ newestDiscovery, service: adapter.configuration?.service, requestCount: send.mock.calls.length })
    .toEqual({ newestDiscovery: true, service: 'https://new.example/', requestCount: 4 });
});

it.each(['https:///tenant/api','http:////tenant','https://','//tenant/api',''])('rejects malformed service location %j before API discovery', async service => {
  const send = vi.fn().mockResolvedValueOnce(new Response(`TRAILS_SERVICE_LOCATION=${service}`));
  vi.stubGlobal('fetch', send);
  const discovered = await new LiveAdapter().discover();
  expect({ discovered, requestCount: send.mock.calls.length }).toEqual({ discovered: false, requestCount: 1 });
});

it('models capabilities discovery as an ordinary unauthenticated API request', () => {
  expect(discoveryRequest()).toEqual({ url: '/api/capabilities' });
});
