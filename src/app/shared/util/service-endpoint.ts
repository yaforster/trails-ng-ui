export function serviceEndpoint(value: string, origin: string, path: string): string {
  if (!/^(?:https?:\/\/[^/]+|\/(?!\/))/.test(value) || /[\s\\?#]/.test(value)) throw Error('Invalid service location');
  const url = new URL(value, origin);
  if (url.username || url.password) throw Error('Credentials not permitted');
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/api$/, '') + path;
  return url.href;
}

export function trustedServiceLink(service: string, href: string): string {
  const base = new URL(service);
  const target = new URL(href, base);
  if (target.origin !== base.origin) throw Error('Untrusted service link');
  return target.href;
}
