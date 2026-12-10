import { inject, Injectable } from '@angular/core';
import { zipSync } from 'fflate';
import type { Artifact, ListArtifactsInTestPathData, PagedArtifact } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';
import type { ResultDetails } from './result-details';

const endpoint = '/api/testruns/{applicationId}/{stageId}/{testRunId}/browsers/{testSetResultId}/paths/{pathResultId}/artifacts' satisfies ListArtifactsInTestPathData['url'];

@Injectable({providedIn: 'root'})
export class ResultFiles {
  private readonly api = inject(ApiTransport);

  async archive(details: ResultDetails, application: number, stage: number, run: number): Promise<Blob> {
    if (![application, stage, run].every(validId)) throw new Error('Invalid result context.');
    const files: Record<string, Uint8Array> = {};
    for (const set of details.sets) {
      if (!validId(set.data.id)) throw new Error('Missing test set ID.');
      for (const path of set.paths) {
        if (!validId(path.data.id)) throw new Error('Missing test path ID.');
        const base = `browser-${set.data.id}/path-${path.data.id}`;
        for (const action of path.actions) {
          if (action.screenshotFailed) throw new Error('A screenshot could not be loaded.');
          if (action.screenshot) {
            if (!validId(action.data.id)) throw new Error('Missing action result ID.');
            const extension = screenshotExtension(action.screenshot.type);
            files[`${base}/screenshots/action-${action.data.id}.${extension}`] = new Uint8Array(await action.screenshot.arrayBuffer());
          }
        }
        const collection = endpoint.replace('{applicationId}', String(application)).replace('{stageId}', String(stage))
          .replace('{testRunId}', String(run)).replace('{testSetResultId}', String(set.data.id))
          .replace('{pathResultId}', String(path.data.id));
        const collectionLink = path.data._links?.['downloadedFiles']?.href;
        const artifacts = await this.artifacts(collectionLink ?? collection, !!collectionLink);
        for (const artifact of artifacts) {
          if (!validId(artifact.id)) throw new Error('Missing artifact ID.');
          const href = artifact._links?.['download']?.href ?? artifact._links?.['self']?.href;
          const target = href ? {href} : {path: `${collection}/${artifact.id}`};
          const blob = (await this.api.request<Blob>({...target, response: 'blob', artifact: true})).data;
          files[`${base}/artifacts/${artifact.id}-${safeName(artifact.filename)}`] = new Uint8Array(await blob.arrayBuffer());
        }
      }
    }
    if (!Object.keys(files).length) throw new Error('This test run has no saved files.');
    const bytes = zipSync(files);
    return new Blob([new Uint8Array(bytes)], {type: 'application/zip'});
  }

  private async artifacts(href: string, advertised: boolean): Promise<Artifact[]> {
    const items: Artifact[] = [];
    for (let page = 0; ; page++) {
      const url = new URL(href, 'http://placeholder.invalid');
      url.searchParams.set('page', String(page)); url.searchParams.set('size', '100');
      const target = url.origin === 'http://placeholder.invalid' ? url.pathname + url.search : url.href;
      const {data} = await this.api.request<PagedArtifact>(advertised ? {href: target} : {path: target});
      if (!Array.isArray(data.items) || data.page !== page || !Number.isSafeInteger(data.totalPages) || data.totalPages! < 0 ||
          data.totalPages === 0 && data.items.length > 0 || (page > 0 && page >= data.totalPages!)) throw new Error('Invalid artifact page.');
      items.push(...data.items);
      if (page + 1 >= data.totalPages!) return items;
    }
  }
}

function validId(id: number | undefined): id is number { return Number.isSafeInteger(id) && id! > 0; }
function safeName(name?: string): string {
  const clean = (name ?? '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/^\.+/, '').trim();
  return clean || 'artifact';
}
function screenshotExtension(type: string): string {
  return ({'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/bmp': 'bmp'} as Record<string, string>)[type] ?? 'png';
}
