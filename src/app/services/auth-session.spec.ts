import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthSession, AccessSessionError } from './auth-session';
import { LiveAdapter } from './live-adapter';

const login = {username:'tester',password:'private-password',clientId:'clarity',clientSecret:'private-secret'};
const token = (access: string, refresh = 'refresh-secret', expires = 120) =>
  Response.json({access_token:access,refresh_token:refresh,token_type:'Bearer',expires_in:expires});
const session = (mode: 'protected'|'unrestricted' = 'protected') => {
  TestBed.configureTestingModule({providers:[{provide:LiveAdapter,useValue:{
    mode,configuration:{service:'https://api.example',tokenUrl:'https://idp.example/token'},
  }}]});
  return TestBed.inject(AuthSession);
};

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); TestBed.resetTestingModule(); });

describe('memory-only provider session', () => {
  it('uses password grant with client context, then attaches bearer only in protected mode', async () => {
    const send = vi.fn().mockResolvedValue(token('access-secret'));
    vi.stubGlobal('fetch', send);
    const auth = session();
    await auth.signIn(login);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0]).toBe('https://idp.example/token');
    expect(send.mock.calls[0][1]).toMatchObject({method:'POST',redirect:'manual',credentials:'omit'});
    expect([...send.mock.calls[0][1].body.entries()]).toEqual([
      ['grant_type','password'],['username','tester'],['password','private-password'],
      ['client_id','clarity'],['client_secret','private-secret'],
    ]);
    expect(await auth.authorization()).toBe('Bearer access-secret');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    auth.logout();
    await expect(auth.authorization()).rejects.toBeInstanceOf(AccessSessionError);
  });

  it('deduplicates concurrent pre-expiry refreshes', async () => {
    let release!: (value: Response) => void;
    const refresh = new Promise<Response>(resolve => { release = resolve; });
    const send = vi.fn().mockResolvedValueOnce(token('first', 'old-refresh', 31))
      .mockReturnValueOnce(refresh);
    vi.stubGlobal('fetch', send);
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
    const auth = session();
    await auth.signIn(login);
    now.mockReturnValue(3000);
    const first = auth.authorization();
    const second = auth.authorization();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][1].body.get('grant_type')).toBe('refresh_token');
    expect(send.mock.calls[1][1].body.get('refresh_token')).toBe('old-refresh');
    release(token('second'));
    expect(await Promise.all([first, second])).toEqual(['Bearer second','Bearer second']);
  });

  it('logs out on refresh rejection and refuses further requests', async () => {
    const send = vi.fn().mockResolvedValueOnce(token('first','old-refresh',31))
      .mockResolvedValueOnce(Response.json({error:'secret-provider-error'}, {status:401}));
    vi.stubGlobal('fetch', send);
    const now = vi.spyOn(Date,'now').mockReturnValue(1000);
    const auth = session();
    await auth.signIn(login);
    now.mockReturnValue(3000);
    await expect(auth.authorization()).rejects.toBeInstanceOf(AccessSessionError);
    expect(auth.signedIn()).toBe(false);
    await expect(auth.authorization()).rejects.toBeInstanceOf(AccessSessionError);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('cannot reinstate a session after logout during an in-flight refresh', async () => {
    let release!: (value: Response) => void;
    const pending = new Promise<Response>(resolve => { release = resolve; });
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(token('first','old-refresh',31))
      .mockReturnValueOnce(pending));
    const now = vi.spyOn(Date,'now').mockReturnValue(1000);
    const auth = session();
    await auth.signIn(login);
    now.mockReturnValue(3000);
    const authorization = auth.authorization();
    auth.logout();
    release(token('stale-secret'));
    await expect(authorization).rejects.toBeInstanceOf(AccessSessionError);
    await expect(auth.authorization()).rejects.toBeInstanceOf(AccessSessionError);
    expect(auth.signedIn()).toBe(false);
  });

  it('ignores any stale provider state in unrestricted mode', async () => {
    const send = vi.fn();
    vi.stubGlobal('fetch', send);
    const auth = session('unrestricted');
    expect(await auth.authorization()).toBeUndefined();
    await expect(auth.signIn(login)).rejects.toBeInstanceOf(AccessSessionError);
    expect(send).not.toHaveBeenCalled();
  });
});
