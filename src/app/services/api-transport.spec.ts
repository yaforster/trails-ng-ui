import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiFailure, ApiTransport, parseProblem } from './api-transport';
import { AuthSession } from './auth-session';
import { LiveAdapter } from './live-adapter';
import { trustedServiceLink } from '../shared/util/service-endpoint';

const backend = 'https://service.example/tenant';
const setup = (mode: 'protected'|'unrestricted') => {
  const authorization = vi.fn().mockResolvedValue(mode === 'protected' ? 'Bearer sensitive-token' : undefined);
  const logout = vi.fn();
  TestBed.configureTestingModule({providers:[
    {provide:LiveAdapter,useValue:{mode,configuration:{service:backend}}},
    {provide:AuthSession,useValue:{authorization,logout}},
  ]});
  return {transport:TestBed.inject(ApiTransport),authorization,logout};
};
const problem = (status: number, category: string, violations?: unknown) =>
  new Response(JSON.stringify({type:'about:blank',title:'Safe error',status,category,
    ...(violations ? {violations} : {})}),{status,headers:{'Content-Type':'application/problem+json'}});

afterEach(() => { vi.unstubAllGlobals(); TestBed.resetTestingModule(); });

describe.each(['protected','unrestricted'] as const)('%s SDK transport', mode => {
  it.each(['json','blob','multipart','events'] as const)(
    'never follows a 3xx for %s, regardless of Location origin', async kind => {
      for (const destination of ['https://service.example/again','https://attacker.example/steal']) {
        const send = vi.fn().mockResolvedValue(new Response(null,{status:302,
          headers:{Location:destination}}));
        vi.stubGlobal('fetch',send);
        const {transport} = setup(mode);
        await expect(transport.request({path:'/api/test',method:kind === 'multipart'?'PUT':'GET',
          body:kind === 'multipart'?new FormData():undefined,
          response:kind === 'blob'?'blob':'json'})).rejects.toMatchObject({kind:'redirect',status:302});
        expect(send).toHaveBeenCalledTimes(1);
        const options = send.mock.calls[0][1] as RequestInit;
        expect(options.redirect).toBe('manual');
        expect(new Headers(options.headers).get('Authorization')).toBe(
          mode === 'protected' ? 'Bearer sensitive-token' : null);
        TestBed.resetTestingModule();
      }
    });

  it('rejects a foreign advertised link before transmitting credentials', async () => {
    const send = vi.fn();
    vi.stubGlobal('fetch',send);
    const {transport,authorization} = setup(mode);
    await expect(transport.request({href:'https://attacker.example/steal'})).rejects.toMatchObject({kind:'origin'});
    expect(send).not.toHaveBeenCalled();
    expect(authorization).not.toHaveBeenCalled();
  });

  it('preserves successful 201 Location as metadata without requesting it', async () => {
    const send = vi.fn().mockResolvedValue(new Response('{"id":12}',{status:201,
      headers:{Location:'https://other.example/metadata','Content-Type':'application/json'}}));
    vi.stubGlobal('fetch',send);
    const {transport} = setup(mode);
    await expect(transport.request({path:'/api/applications',method:'PUT',
      body:JSON.stringify({label:'Safe'}),headers:{'Content-Type':'application/json'}})).resolves.toMatchObject({
        data:{id:12},status:201,location:'https://other.example/metadata',
      });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sends binary and multipart requests without leaking tokens into the URL', async () => {
    const send = vi.fn().mockResolvedValueOnce(new Response('bytes',{status:200,
      headers:{'Content-Type':'image/png','Content-Disposition':'attachment; filename="capture.png"'}}))
      .mockResolvedValueOnce(new Response(null,{status:204}));
    vi.stubGlobal('fetch',send);
    const {transport} = setup(mode);
    const file = new FormData();
    file.append('file',new Blob(['bytes']),'capture.png');
    const result = await transport.request<Blob>({path:'/api/artifact',response:'blob'});
    await transport.request({path:'/api/capture',method:'PUT',body:file});
    expect(await result.data.text()).toBe('bytes');
    expect(result.contentDisposition).toBe('attachment; filename="capture.png"');
    expect(send.mock.calls.map(([url])=>url)).toEqual([
      'https://service.example/tenant/api/artifact','https://service.example/tenant/api/capture',
    ]);
    const upload = send.mock.calls[1][1] as RequestInit;
    expect(upload.body).toBe(file);
    expect(new Headers(upload.headers).has('Content-Type')).toBe(false);
  });
});

it('accepts same configured-service-origin links even when browser origin differs', () => {
  expect(trustedServiceLink(backend,'https://service.example/api/thing')).toBe('https://service.example/api/thing');
  expect(() => trustedServiceLink(backend,'https://attacker.example/api/thing')).toThrow();
  expect(() => trustedServiceLink(backend,'//attacker.example/api/thing')).toThrow();
});

it.each([
  [400,'PROTOCOL'],[405,'PROTOCOL'],[415,'PROTOCOL'],[406,'PROTOCOL'],[429,'PROTOCOL'],
  [401,'ACCESS'],[403,'ACCESS'],[404,'NOT_FOUND'],[409,'CONFLICT'],[500,'SERVER'],
] as const)('classifies %i %s as non-actionable', (status,category) => {
  const failure = parseProblem({type:'about:blank',title:'Safe error',status,category},status);
  expect(failure).toMatchObject({kind:'http',status,category,violations:[]});
});

it('keeps every correctable field violation and rejects mismatched categories', () => {
  const violations = [{code:'REQUIRED',path:'/label',message:'Enter a label.'},
    {code:'DUPLICATE',path:'/action',message:'Choose another.'}];
  expect(parseProblem({type:'about:blank',title:'Conflict',status:409,
    category:'USER_INPUT',violations},409)).toMatchObject({kind:'http',violations});
  expect(parseProblem({type:'about:blank',title:'Safe',status:405,category:'SERVER'},405))
    .toMatchObject({kind:'malformed'});
  expect(parseProblem([{code:'REQUIRED',path:'/label',message:'secret'}],400))
    .toBeInstanceOf(ApiFailure);
});

it('accepts the SDK safe root-level validation path without inventing a field', () => {
  expect(parseProblem({type:'about:blank',title:'Bad Request',status:400,category:'USER_INPUT',
    violations:[{code:'REQUEST_INVALID',path:'/',message:'Correct the request and try again.'}]},400))
    .toMatchObject({kind:'http',violations:[{path:'/'}]});
});

it('distinguishes corrective 400 from noncorrectable 400, rejecting invented violations',()=>{
  const invalid = {type:'about:blank',title:'Bad Request',status:400,category:'PROTOCOL'};
  expect(parseProblem(invalid,400)).toMatchObject({kind:'http',category:'PROTOCOL',violations:[]});
  expect(parseProblem({...invalid,violations:[{code:'REQUEST_INVALID',path:'/',
    message:'Correct the request and try again.'}]},400)).toMatchObject({kind:'malformed'});
  expect(parseProblem({...invalid,category:'USER_INPUT'},400)).toMatchObject({kind:'malformed'});
});

it('logs out after a 401 and never includes the untrusted response body in failure text', async () => {
  const send = vi.fn().mockResolvedValue(problem(401,'ACCESS'));
  vi.stubGlobal('fetch',send);
  const {transport,logout} = setup('protected');
  const failed = await transport.request({path:'/api/test'}).catch(error => error as ApiFailure);
  if (!(failed instanceof ApiFailure)) throw Error('Expected API failure');
  expect(failed).toMatchObject({kind:'http',status:401,category:'ACCESS'});
  expect(failed.message).not.toContain('secret');
  expect(logout).toHaveBeenCalledOnce();
});

it.each(['blob','json'] as const)('rejects a successful HTML page masquerading as %s',async response => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('<script>secret</script>',{
    headers:{'Content-Type':'text/html'},
  })));
  const {transport} = setup('unrestricted');
  await expect(transport.request({path:'/api/test',response}))
    .rejects.toMatchObject({kind:'malformed',status:200});
});

it.each(['image/png','image/jpeg','image/gif','image/bmp','image/webp'] as const)(
  'accepts SDK-declared screenshot MIME %s without interpreting its bytes',async mime => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('image-bytes',{
      headers:{'Content-Type':mime},
    })));
    const {transport} = setup('unrestricted');
    const result = await transport.request<Blob>({path:'/api/applications/1/stages/2/elements/3/screenshot',
      response:'blob'});
    expect(result.contentType).toBe(mime);
    expect(await result.data.text()).toBe('image-bytes');
  });

it.each(['protected','unrestricted'] as const)('%s downloads persisted CSV as opaque bytes',async mode => {
  const send = vi.fn().mockResolvedValue(new Response('field,value\nid,7\n',{
    headers:{'Content-Type':'text/csv;charset=UTF-8',
      'Content-Disposition':'attachment; filename="report.csv"'},
  }));
  vi.stubGlobal('fetch',send);
  const {transport} = setup(mode);
  const result = await transport.request<Blob>({path:'/api/testruns/1/2/3/browsers/4/paths/5/artifacts/7',
    response:'blob',artifact:true});
  expect(await result.data.text()).toBe('field,value\nid,7\n');
  expect(result.contentType).toBe('text/csv;charset=UTF-8');
  expect(send).toHaveBeenCalledOnce();
});

it.each(['text/html','application/xhtml+xml','image/svg+xml','application/problem+json',
  'application/json'] as const)('never accepts %s as successful persisted binary',async mime => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('secret diagnostic',
    {headers:{'Content-Type':mime}})));
  const {transport} = setup('protected');
  const failure = await transport.request({path:'/api/artifact',response:'blob',artifact:true})
    .catch(error => error as ApiFailure);
  expect(failure).toMatchObject({kind:'malformed',status:200});
  expect((failure as ApiFailure).message).not.toContain('secret');
});

it('parses a 400 Problem rather than treating its JSON as a binary artifact',async () => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(problem(400,'PROTOCOL')));
  const {transport} = setup('protected');
  await expect(transport.request({path:'/api/artifact',response:'blob',artifact:true}))
    .rejects.toMatchObject({kind:'http',status:400,category:'PROTOCOL'});
});

it('rejects HTML bytes masquerading as a CSV artifact without exposing their contents',async () => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(
    '<!doctype html><script>private-provider-diagnostic</script>',{
      headers:{'Content-Type':'text/csv'},
    })));
  const {transport} = setup('unrestricted');
  const failure = await transport.request({path:'/api/artifact',response:'blob',artifact:true})
    .catch(error => error as ApiFailure);
  expect(failure).toMatchObject({kind:'malformed',status:200});
  expect((failure as ApiFailure).message).not.toContain('private-provider-diagnostic');
});
