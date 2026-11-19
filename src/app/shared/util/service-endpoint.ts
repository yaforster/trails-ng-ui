import type { ListCapabilitiesData } from '../../generated/hateoas/types.gen';

export function serviceEndpoint(value: string, origin: string, path: ListCapabilitiesData['url']): string {
  if (!/^(?:https?:\/\/[^/]+|\/(?!\/))/.test(value) || /[\s\\?#]/.test(value)) throw Error('Invalid service location');
  const url = new URL(value, origin);
  if (url.username || url.password) throw Error('Credentials not permitted');
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/api$/, '') + path;
  return url.href;
}
