import { TestBed } from '@angular/core/testing';
import { AccountService } from './account.service';

describe('AccountService', () => {
  const profile = { name: 'Fiore Test', email: 'fiore@example.invalid' };
  const password = 'password sintetica di prova';
  const request = vi.fn<typeof fetch>();

  async function openAccount() {
    vi.stubGlobal('fetch', request);
    const account = TestBed.inject(AccountService);
    expect(account.ready()).toBe(false);
    TestBed.tick();
    await vi.waitFor(() => expect(account.ready()).toBe(true));
    return account;
  }

  afterEach(() => {
    request.mockReset();
    vi.unstubAllGlobals();
    localStorage.removeItem('flowerbro.demo-account.v1');
  });

  it('replaces legacy browser data with the current server profile', async () => {
    localStorage.setItem('flowerbro.demo-account.v1', 'old profile');
    request.mockResolvedValueOnce(Response.json({ profile: { ...profile, extra: 'ignored' } }));

    const account = await openAccount();
    expect(request).toHaveBeenCalledWith(
      '/api/account',
      expect.objectContaining({
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
      }),
    );
    expect(localStorage.getItem('flowerbro.demo-account.v1')).toBeNull();
    expect(account.profile()).toEqual(profile);
  });

  it('allows sign-in after the initial session request fails', async () => {
    request
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json({ profile }));
    const account = await openAccount();
    expect(account.profile()).toBeNull();

    expect(await account.signIn(profile.email, password)).toBeNull();
    expect(request).toHaveBeenLastCalledWith(
      '/api/account/login',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        body: JSON.stringify({ email: profile.email, password }),
      }),
    );
    expect(account.profile()).toEqual(profile);
  });
});
