import { inject, Injectable } from '@angular/core';
import { ApiFailure, ApiTransport } from './api-transport';
import { LiveAdapter } from './live-adapter';
import { trustedServiceLink } from '../shared/util/service-endpoint';
import { ApiErrorRouter } from './global-exception-handler';

export type ExecutionEvent =
  | {kind:'started'; executionId:string; links?: Readonly<Record<string,string>>}
  | {kind:'completed'; executionId:string; outcome:'TEST_COMPLETED'; testRunId:number;
    result?:string; links?: Readonly<Record<string,string>>}
  | {kind:'failed'; executionId:string; outcome:'TECHNICAL_FAILURE';
    error:{code:'TECHNICAL_FAILURE';message:string}; result?:string;
    links?: Readonly<Record<string,string>>};

function eventPayload(raw: string, executionId: string, service: string): ExecutionEvent | undefined {
  const dataLines = raw.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart());
  if (!dataLines.length) return undefined;
  let data: unknown;
  try { data = JSON.parse(dataLines.join('\n')); } catch { throw new ApiFailure('malformed'); }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new ApiFailure('malformed');
  const value = data as Record<string, unknown>;
  if (value['executionId'] !== executionId) throw new ApiFailure('malformed');
  const name = raw.split('\n').find(line => line.startsWith('event:'))?.slice(6).trim();
  let links: Record<string,string> | undefined;
  if (value['links'] !== undefined) {
    if (!value['links'] || typeof value['links'] !== 'object' || Array.isArray(value['links']))
      throw new ApiFailure('malformed');
    links = {};
    for (const [relation,advertised] of Object.entries(value['links'])) {
      if (!/^[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(relation) || !advertised ||
          typeof advertised !== 'object' || typeof (advertised as Record<string,unknown>)['href'] !== 'string')
        throw new ApiFailure('malformed');
      try { links[relation] = trustedServiceLink(service,
        (advertised as Record<string,string>)['href']); }
      catch { throw new ApiFailure('origin'); }
    }
  }
  const references = links ? {links} : {};
  const result = links?.['result'];
  if (name === 'test.started' && value['status'] === 'RUNNING')
    return {kind:'started',executionId,...references};
  if ((name === 'test.completed' || name === 'test.terminal') &&
      value['status'] === 'COMPLETED' && value['outcome'] === 'TEST_COMPLETED' &&
      Number.isSafeInteger(value['testRunId']) && (value['testRunId'] as number) > 0) {
    return {kind:'completed',executionId,outcome:'TEST_COMPLETED',testRunId:value['testRunId'] as number,
      ...(result ? {result} : {}),...references};
  }
  if ((name === 'test.failed' || name === 'test.terminal') &&
      value['status'] === 'FAILED' && value['outcome'] === 'TECHNICAL_FAILURE' &&
      value['error'] && typeof value['error'] === 'object' &&
      (value['error'] as Record<string,unknown>)['code'] === 'TECHNICAL_FAILURE') {
    return {kind:'failed',executionId,outcome:'TECHNICAL_FAILURE',
      error:{code:'TECHNICAL_FAILURE',message:'Test execution could not be completed.'},
      ...(result ? {result} : {}),...references};
  }
  throw new ApiFailure('malformed');
}

@Injectable({providedIn:'root'})
export class ExecutionEvents {
  private readonly transport = inject(ApiTransport);
  private readonly live = inject(LiveAdapter);
  private readonly errorRouter = inject(ApiErrorRouter);

  async *follow(executionId: string, href: string, signal: AbortSignal): AsyncGenerator<ExecutionEvent> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(executionId))
      throw new ApiFailure('malformed');
    const service = this.live.configuration?.service;
    if (!service) throw new ApiFailure('blocked');
    let started = false;
    for (let attempt = 0; attempt < 3 && !signal.aborted; attempt++) {
      try {
        const response = await this.transport.stream(href, signal);
        const reader = response.body!.getReader();
        const decoder = new TextDecoder();
        let pending = '';
        try {
          while (!signal.aborted) {
            const {done,value} = await reader.read();
            if (done) break;
            // Keep raw line endings until a complete frame is assembled. Normalizing
            // a chunk ending in CR would turn the LF of a split CRLF into an empty line.
            pending += decoder.decode(value,{stream:true});
            if (pending.length > 1_048_576) throw new ApiFailure('malformed');
            let boundary: RegExpExecArray | null;
            while ((boundary = /(?:\r\n|\r(?!\n)|(?<!\r)\n){2}/.exec(
              pending.endsWith('\r') ? pending.slice(0,-1) : pending)) !== null) {
              const frame = pending.slice(0,boundary.index).replace(/\r\n?/g,'\n');
              pending = pending.slice(boundary.index + boundary[0].length);
              const event = eventPayload(frame,executionId,service);
              if (!event || event.kind === 'started' && started) continue;
              if (event.kind === 'started') started = true;
              if (event.kind === 'failed') await this.errorRouter.handle(new ApiFailure('technical'));
              yield event;
              if (event.kind !== 'started') return;
            }
          }
        } finally {
          await reader.cancel().catch(() => undefined);
        }
      } catch (error) {
        if (signal.aborted) return;
        if (!(error instanceof ApiFailure) || error.kind === 'network') continue;
        await this.errorRouter.handle(error);
        throw error;
      }
    }
    if (!signal.aborted) {
      const error = new ApiFailure('network');
      await this.errorRouter.handle(error);
      throw error;
    }
  }
}
