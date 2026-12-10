import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { ExecutionEvents } from './execution-events';
import { LiveAdapter } from './live-adapter';
import { ApiErrorRouter } from './global-exception-handler';

const id = '8b8d777b-1234-4321-aaaa-987654321000';
const href = `https://service.example/api/test/events/${id}`;
const event = (name:string,payload:unknown) => `event:${name}\ndata:${JSON.stringify(payload)}\n\n`;
const stream = (text:string) => new Response(new ReadableStream<Uint8Array>({
  start(controller) { controller.enqueue(new TextEncoder().encode(text)); controller.close(); },
}),{headers:{'Content-Type':'text/event-stream'}});
const chunkedStream = (parts: Uint8Array[]) => new Response(new ReadableStream<Uint8Array>({
  start(controller) { for (const part of parts) controller.enqueue(part); controller.close(); },
}),{headers:{'Content-Type':'text/event-stream'}});
const setup = () => {
  TestBed.configureTestingModule({providers:[
    {provide:LiveAdapter,useValue:{available:true,configuration:{service:'https://service.example/tenant'},ensureAvailable:async()=>true}},
    {provide:ApiErrorRouter,useValue:{handleBackendResponse:vi.fn().mockResolvedValue(undefined)}},
  ]});
  return TestBed.inject(ExecutionEvents);
};
afterEach(() => { vi.unstubAllGlobals(); TestBed.resetTestingModule(); });

it('emits a completed lifecycle when assertions fail but execution completes', async () => {
  const send = vi.fn().mockResolvedValue(stream(
    event('test.started',{executionId:id,status:'RUNNING'})+
    event('test.completed',{executionId:id,status:'COMPLETED',outcome:'TEST_COMPLETED',
      testRunId:42,resultIndicator:'FAILURE'})));
  vi.stubGlobal('fetch',send);
  const events = setup();
  const received = [];
  for await (const item of events.follow(id,href,new AbortController().signal)) received.push(item);
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  const requestHeaders = new Headers(requestOptions.headers);
  expect({ received, sendCount: send.mock.calls.length, redirect: requestOptions.redirect,
    credentials: requestOptions.credentials, authorization: requestHeaders.get('Authorization') })
    .toEqual({ received: [{kind:'started',executionId:id},
      {kind:'completed',executionId:id,outcome:'TEST_COMPLETED',testRunId:42}],
    sendCount: 1, redirect: 'manual', credentials: 'omit', authorization: null });
});

it('sanitizes technical event internals and does not invent a persisted link', async () => {
  const malicious = {executionId:id,status:'FAILED',outcome:'TECHNICAL_FAILURE',
    error:{code:'TECHNICAL_FAILURE',message:'private exception',stacktrace:'private trace',
      problematicElement:'secret-bearing value'}};
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(stream(event('test.failed',malicious))));
  const events = setup();
  const received = [];
  for await (const item of events.follow(id,href,new AbortController().signal)) received.push(item);
  expect(received).toEqual([{kind:'failed',executionId:id,outcome:'TECHNICAL_FAILURE',
    error:{code:'TECHNICAL_FAILURE',message:'Test execution could not be completed.'}}]);
});

it('keeps a persisted result link only when it is on the configured service origin', async () => {
  const payload = {executionId:id,status:'FAILED',outcome:'TECHNICAL_FAILURE',
    error:{code:'TECHNICAL_FAILURE',message:'private exception'},
    links:{result:{href:'https://service.example/api/testruns/1/2/42'}}};
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(stream(event('test.failed',payload))));
  const events = setup();
  const received = [];
  for await (const item of events.follow(id,href,new AbortController().signal)) received.push(item);
  expect(received[0]).toMatchObject({kind:'failed',result:'https://service.example/api/testruns/1/2/42',
    links:{result:'https://service.example/api/testruns/1/2/42'}});
});

it('rejects a persisted result link pointing at another origin', async () => {
  const payload = {executionId:id,status:'FAILED',outcome:'TECHNICAL_FAILURE',
    error:{code:'TECHNICAL_FAILURE',message:'private exception'},
    links:{result:{href:'https://attacker.example/steal'}}};
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(stream(event('test.failed',payload))));
  const events = setup();
  await expect(async () => {
    for await (const item of events.follow(id,href,new AbortController().signal)) { throw Error(`Unexpected ${item.kind}`); }
  }).rejects.toMatchObject({kind:'origin'});
});

it('rejects a redirect before streaming without following its Location', async () => {
  const send = vi.fn().mockResolvedValue(new Response(null,{status:302,
    headers:{Location:'https://attacker.example/steal'}}));
  vi.stubGlobal('fetch',send);
  const events = setup();
  let failure: { kind?: string; status?: number } = {};
  try {
    for await (const item of events.follow(id,href,new AbortController().signal)) {
      throw Error(`Unexpected ${item.kind}`);
    }
  } catch (error) {
    failure = error as { kind: string; status: number };
  }
  expect({ kind: failure.kind, status: failure.status, sendCount: send.mock.calls.length })
    .toEqual({ kind: 'redirect', status: 302, sendCount: 1 });
});

it('rejects an off-service stream link before requesting credentials', async () => {
  const send = vi.fn();
  vi.stubGlobal('fetch',send);
  const events = setup();
  let failure: { kind?: string } = {};
  try {
    for await (const item of events.follow(id,'https://attacker.example/stream',
      new AbortController().signal)) {
      throw Error(`Unexpected ${item.kind}`);
    }
  } catch (error) {
    failure = error as { kind: string };
  }
  expect({ kind: failure.kind, sendCount: send.mock.calls.length }).toEqual({ kind: 'origin', sendCount: 0 });
});

it('reconnects a prematurely closed stream and suppresses duplicate started events', async () => {
  const send = vi.fn().mockResolvedValueOnce(stream(event('test.started',{executionId:id,status:'RUNNING'})))
    .mockResolvedValueOnce(stream(event('test.started',{executionId:id,status:'RUNNING'})+
      event('test.failed',{executionId:id,status:'FAILED',outcome:'TECHNICAL_FAILURE',
        error:{code:'TECHNICAL_FAILURE',message:'Test execution could not be completed.'}})));
  vi.stubGlobal('fetch',send);
  const events = setup();
  const received = [];
  for await (const item of events.follow(id,href,new AbortController().signal)) received.push(item);
  expect({ eventKinds: received.map(item => item.kind), connectionCount: send.mock.calls.length })
    .toEqual({ eventKinds: ['started','failed'], connectionCount: 2 });
});

it('terminates cleanly when cancelled without reconnecting', async () => {
  const send = vi.fn();
  vi.stubGlobal('fetch',send);
  const events = setup();
  const controller = new AbortController();
  controller.abort();
  const received = [];
  for await (const item of events.follow(id,href,controller.signal)) received.push(item);
  expect({ received, connectionCount: send.mock.calls.length }).toEqual({ received: [], connectionCount: 0 });
});

it('does not complete a frame when a CRLF in the middle of data splits across reads',async () => {
  const payload = {executionId:id,status:'COMPLETED',outcome:'TEST_COMPLETED',testRunId:42};
  const wire = `event: test.completed\r\ndata: ${JSON.stringify(payload)}\r\n\r\n`;
  const bytes = new TextEncoder().encode(wire);
  const boundary = wire.indexOf('\r\n') + 1;
  const send = vi.fn().mockResolvedValue(chunkedStream([
    bytes.slice(0,boundary),bytes.slice(boundary,boundary + 1),
    bytes.slice(boundary + 1),
  ]));
  vi.stubGlobal('fetch',send);
  const received = [];
  for await (const item of setup().follow(id,href,new AbortController().signal)) received.push(item);
  expect({ received, connectionCount: send.mock.calls.length }).toEqual({
    received: [{kind:'completed',executionId:id,outcome:'TEST_COMPLETED',testRunId:42}], connectionCount: 1,
  });
});

it('decodes UTF-8 codepoints split across byte chunks without losing frame boundaries',async () => {
  const payload = {executionId:id,status:'RUNNING',message:'Überprüfung'};
  const wire = `${event('test.started',payload).replace(/\n/g,'\r\n')}` +
    event('test.terminal',{executionId:id,status:'COMPLETED',
      outcome:'TEST_COMPLETED',testRunId:42}).replace(/\n/g,'\r\n');
  const bytes = new TextEncoder().encode(wire);
  const split = bytes.indexOf(0xc3) + 1;
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(chunkedStream([
    bytes.slice(0,split),bytes.slice(split,split + 1),bytes.slice(split + 1),
  ])));
  const received = [];
  for await (const item of setup().follow(id,href,new AbortController().signal))
    received.push(item.kind);
  expect(received).toEqual(['started','completed']);
});
