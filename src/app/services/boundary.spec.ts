import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PreviewFacade } from './preview-facade';
import { PreviewAdapter } from './preview-adapter';
import { LiveAdapter } from './live-adapter';
import { discoveryRequest } from '../shared/mapper/capabilities';
import { serviceEndpoint } from '../shared/util/service-endpoint';
import { CapabilityName, type Capability } from '../generated/hateoas/types.gen';

const flag = (value: string): Capability => ({ name: CapabilityName.AUTHENTICATION_REQUIRED, description:'Access policy', value });
afterEach(() => vi.unstubAllGlobals());
describe('anonymous discovery', () => {
  it.each(['/tenant','/tenant/','/tenant/api','/tenant/api/'])('preserves service prefix %s', prefix => {
    expect(serviceEndpoint(prefix,'https://example.invalid',discoveryRequest().url)).toBe('https://example.invalid/tenant/api/capabilities');
  });
  it.each(['','not/a/prefix','https://user:secret@example.invalid','//elsewhere','/a?token=x'])('rejects invalid prefix %s', prefix => {
    expect(() => serviceEndpoint(prefix,'https://example.invalid',discoveryRequest().url)).toThrow();
  });
  it.each([
    [[flag('true')], 'protected'], [[flag('false')], 'unrestricted'], [[], 'blocked'],
    [[flag('False')], 'blocked'], [[flag('false'),flag('true')], 'blocked'], [[null], 'blocked'],
    [[{name:'AUTHENTICATION_REQUIRED',value:false}], 'blocked']
  ] as const)('maps %j to %s', async (payload, expected) => {
    const transport = vi.fn().mockResolvedValueOnce(new Response('TRAILS_SERVICE_LOCATION=/tenant/api'))
      .mockResolvedValueOnce(Response.json(payload));
    vi.stubGlobal('fetch', transport);
    expect(await new LiveAdapter().discover()).toBe(expected);
    expect(transport.mock.calls[1][0]).toBe(location.origin+'/tenant/api/capabilities');
    expect(transport.mock.calls[1][1].credentials).toBe('omit');
    expect(transport.mock.calls[1][1].headers).toBeUndefined();
  });
  it('blocks unavailable services', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error()));
    expect(await new LiveAdapter().discover()).toBe('blocked');
  });
  it.each(['https:///tenant/api','http:////tenant','https://','//tenant/api',''])('rejects %j before ANY discovery request',async prefix=>{
    const transport=vi.fn().mockResolvedValueOnce(new Response(`TRAILS_SERVICE_LOCATION=${prefix}`));
    vi.stubGlobal('fetch',transport);
    expect(await new LiveAdapter().discover()).toBe('blocked');
    expect(transport.mock.calls.map(([url])=>url)).toEqual(['trails.conf']);
  });
});
it('maps discovery to the SDK request without authentication or user data', () => {
  expect(discoveryRequest()).toEqual({url:'/api/capabilities'});
});
it('selects distinct graph, path and action fixtures by route ID without live discovery',()=>{
  const discover=vi.fn();
  TestBed.configureTestingModule({providers:[{provide:LiveAdapter,useValue:{discover}}]});
  const facade=TestBed.inject(PreviewFacade);
  expect(facade.previewGraph('13')?.nodes[0].name).toBe('Open form');
  expect(facade.previewGraph('21')?.nodes[0].name).toBe('Open basket');
  expect(facade.previewGraph('6')).toBeUndefined();
  expect(facade.previewGraph('missing')).toBeUndefined();
  expect(facade.previewDetail('7653')?.path).toMatchObject({id:8003,actions:[{id:76530},{id:76531,passed:true}]});
  expect(facade.previewDetail('7652')?.path).toMatchObject({id:8002,actions:[{id:76520},{id:76521,passed:false}]});
  expect(facade.previewDetail('missing')).toBeUndefined();
  expect(discover).not.toHaveBeenCalled();
});
it('preview commands never reach live discovery; discovery does not consult fixtures', async () => {
  const discover = vi.fn().mockResolvedValue('blocked');
  const plans = vi.fn(() => []);
  TestBed.configureTestingModule({providers:[
    {provide:LiveAdapter,useValue:{discover}}, {provide:PreviewAdapter,useValue:{get plans(){return plans();}}}
  ]});
  const facade = TestBed.inject(PreviewFacade);
  facade.previewPlans();
  expect(discover).not.toHaveBeenCalled();
  expect(await facade.discoverLive()).toBe('blocked');
  expect(plans).toHaveBeenCalledTimes(1);
});
