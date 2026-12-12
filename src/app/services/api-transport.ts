import { inject, Injectable } from '@angular/core';
import { LiveAdapter } from './live-adapter';
import { ApiErrorRouter } from './global-exception-handler';
import { serviceEndpoint, trustedServiceLink } from '../shared/util/service-endpoint';

export type ProblemCategory = 'USER_INPUT' | 'ACCESS' | 'NOT_FOUND' | 'CONFLICT' | 'PROTOCOL' | 'SERVER';
export interface FieldViolation { code: string; path: string; message: string }

export class ApiFailure extends Error {
  constructor(readonly kind: 'http'|'redirect'|'network'|'malformed'|'blocked'|'origin'|'technical',
              readonly status?: number, readonly category?: ProblemCategory,
              readonly violations: readonly FieldViolation[] = []) {
    super('The request could not be completed.');
  }
}

export interface ApiResult<T> {
  data: T;
  status: number;
  location?: string;
  contentType: string | null;
  contentDisposition?: string;
}

const categories: ProblemCategory[] = ['USER_INPUT','ACCESS','NOT_FOUND','CONFLICT','PROTOCOL','SERVER'];
const validViolation = (value: unknown): value is FieldViolation => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row['code'] === 'string' && /^[A-Z][A-Z0-9_]{0,99}$/.test(row['code']) &&
    typeof row['path'] === 'string' && /^(?:\/|(?:\/[A-Za-z0-9_-]+)+)$/.test(row['path']) &&
    typeof row['message'] === 'string' && row['message'].length > 0 && row['message'].length <= 200 &&
    !/[\r\n<>]/.test(row['message']);
};

export function parseProblem(value: unknown, status: number): ApiFailure {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return new ApiFailure('malformed', status);
  const row = value as Record<string, unknown>;
  if (typeof row['type'] !== 'string' || !/^(?:about:blank|https?:\/\/[^ \s]+)$/.test(row['type']) ||
      typeof row['title'] !== 'string' || !row['title'] || row['status'] !== status ||
      !categories.includes(row['category'] as ProblemCategory)) return new ApiFailure('malformed', status);
  const category = row['category'] as ProblemCategory;
  const correctable = (status === 400 || status === 409) && category === 'USER_INPUT';
  const expected = status === 400 ? category === 'USER_INPUT' || category === 'PROTOCOL' :
    status === 401 || status === 403 ? category === 'ACCESS' :
    status === 404 ? category === 'NOT_FOUND' :
    status === 409 ? category === 'CONFLICT' || category === 'USER_INPUT' :
    status >= 500 ? category === 'SERVER' : status >= 400 && status < 500 && category === 'PROTOCOL';
  if (!expected || (correctable !== (category === 'USER_INPUT'))) return new ApiFailure('malformed', status);
  if (category === 'USER_INPUT') {
    if (!Array.isArray(row['violations']) || row['violations'].length === 0 ||
        !row['violations'].every(validViolation)) return new ApiFailure('malformed', status);
    return new ApiFailure('http', status, category, row['violations'] as FieldViolation[]);
  }
  if (row['violations'] !== undefined) return new ApiFailure('malformed', status);
  return new ApiFailure('http', status, category);
}

export type PayloadType = 'json'|'blob';
export interface ServiceRequest {
  path?: string;
  href?: string;
  method?: string;
  body?: BodyInit;
  headers?: HeadersInit;
  signal?: AbortSignal;
  response?: PayloadType;
  artifact?: boolean;
  nonFatalStatuses?: readonly number[];
}

function blobContentTypeAllowed(contentType: string | null, artifact: boolean): boolean {
  if (!contentType || /[\r\n]/.test(contentType)) return false;
  const mime = contentType.split(';',1)[0].trim().toLowerCase();
  if (!/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(mime)) return false;
  if (!artifact) return ['image/png','image/jpeg','image/gif','image/bmp','image/webp',
    'application/pdf','application/octet-stream'].includes(mime);
  // Persisted downloads may be CSV or another safe MIME. Never interpret active
  // document types or a disguised Problem/JSON response as an artifact.
  return !['text/html','application/xhtml+xml','image/svg+xml',
    'application/json','application/problem+json','application/xml','text/xml','text/javascript',
    'application/javascript'].includes(mime) && !mime.endsWith('+json') && !mime.endsWith('+xml');
}

@Injectable({providedIn: 'root'})
export class ApiTransport {
  private readonly live = inject(LiveAdapter);
  private readonly errors = inject(ApiErrorRouter);

  async request<T>(request: ServiceRequest): Promise<ApiResult<T>> {
    const response = await this.send(request);
    const contentType = response.headers.get('Content-Type');
    if (response.status !== 204 && (
      request.response === 'blob'
        ? !blobContentTypeAllowed(contentType,request.artifact === true)
        : !contentType || !/^application\/(?:json|[a-z0-9.+-]+\+json)(?:;|$)/i.test(contentType)
    )) throw new ApiFailure('malformed',response.status);
    try {
      const data = request.response === 'blob' ? await response.blob() :
        response.status === 204 ? undefined : await response.json();
      if (data instanceof Blob && /^(?:\uFEFF|\s)*(?:<!doctype\s+html|<html(?:\s|>)|<script(?:\s|>)|<svg(?:\s|>))/i
        .test(await data.slice(0,512).text())) throw new ApiFailure('malformed',response.status);
      return {data: data as T, status: response.status, location: response.headers.get('Location') ?? undefined,
        contentType, contentDisposition:response.headers.get('Content-Disposition') ?? undefined};
    } catch { throw new ApiFailure('malformed', response.status); }
  }

  async stream(href: string, signal: AbortSignal): Promise<Response> {
    const response = await this.send({href,headers:{Accept:'text/event-stream'},signal});
    if (!response.headers.get('Content-Type')?.toLowerCase().startsWith('text/event-stream') || !response.body)
      throw new ApiFailure('malformed', response.status);
    return response;
  }

  private async send(request: ServiceRequest): Promise<Response> {
    if (!await this.live.ensureAvailable()) {
      const status = this.live.discoveryFailureStatus;
      if (status !== undefined) await this.errors.handleBackendResponse(status, 'capabilities');
      throw new ApiFailure('blocked');
    }
    const service = this.live.configuration?.service;
    if (!service || !this.live.available) throw new ApiFailure('blocked');
    let url: string;
    try {
      if ((request.href === undefined) === (request.path === undefined)) throw Error();
      url = request.href === undefined
        ? trustedServiceLink(service, serviceEndpoint(service, location.origin, request.path!))
        : trustedServiceLink(service, request.href);
    } catch { throw new ApiFailure('origin'); }
    const headers = new Headers(request.headers);
    headers.delete('Authorization');
    let response: Response;
    try {
      response = await fetch(url, {
        method: request.method ?? 'GET', body: request.body, headers, signal: request.signal,
        redirect: 'manual', credentials: 'omit',
      });
    } catch { throw new ApiFailure('network'); }
    if (response.type === 'opaqueredirect' || response.status >= 300 && response.status < 400)
      throw new ApiFailure('redirect', response.status || undefined);
    if (!response.ok) {
      if (!request.nonFatalStatuses?.includes(response.status)) {
        await this.errors.handleBackendResponse(response.status, 'resource');
      }
      if (!response.headers.get('Content-Type')?.toLowerCase().startsWith('application/problem+json'))
        throw new ApiFailure('malformed', response.status);
      try { throw parseProblem(await response.json(), response.status); }
      catch (error) {
        if (error instanceof ApiFailure) throw error;
        throw new ApiFailure('malformed', response.status);
      }
    }
    return response;
  }
}
