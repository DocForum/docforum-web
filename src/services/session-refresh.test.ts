import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../store/auth-store';
import { makeUser } from '../test/factories';
import { refresh, type AuthSession } from './auth-service';
import { refreshSessionSingleFlight, resetRefreshSingleFlight } from './session-refresh';
import { signOut } from './sign-out';

vi.mock('./auth-service', () => ({ refresh: vi.fn() }));
vi.mock('./sign-out', () => ({ signOut: vi.fn() }));

function makeSession(accessToken: string): AuthSession {
  return { user: makeUser(), accessToken } as AuthSession;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.mocked(refresh).mockReset();
  vi.mocked(signOut).mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  resetRefreshSingleFlight();
});

describe('refreshSessionSingleFlight', () => {
  it('shares one refresh between concurrent callers and stores the session', async () => {
    const request = deferred<AuthSession>();
    vi.mocked(refresh).mockReturnValue(request.promise);
    const session = makeSession('token-1');

    const calls = [refreshSessionSingleFlight(), refreshSessionSingleFlight(), refreshSessionSingleFlight()];
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().accessToken).toBeNull();

    request.resolve(session);
    const results = await Promise.all(calls);

    for (const result of results) expect(result).toBe(session);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState()).toMatchObject({ user: session.user, accessToken: 'token-1' });
    expect(signOut).not.toHaveBeenCalled();
  });

  it('starts a new refresh once the previous one has settled', async () => {
    vi.mocked(refresh)
      .mockResolvedValueOnce(makeSession('token-1'))
      .mockResolvedValueOnce(makeSession('token-2'));

    await refreshSessionSingleFlight();
    await expect(refreshSessionSingleFlight()).resolves.toMatchObject({ accessToken: 'token-2' });

    expect(refresh).toHaveBeenCalledTimes(2);
    expect(useAuthStore.getState().accessToken).toBe('token-2');
  });

  it('signs out once and rejects every joined caller when the refresh fails', async () => {
    const request = deferred<AuthSession>();
    vi.mocked(refresh).mockReturnValue(request.promise);
    const error = new Error('refresh rejected');

    const calls = [refreshSessionSingleFlight(), refreshSessionSingleFlight(), refreshSessionSingleFlight()];
    const settled = Promise.allSettled(calls);
    request.reject(error);

    expect(await settled).toEqual(calls.map(() => ({ status: 'rejected', reason: error })));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledWith('session-expired');
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('keeps callers joined until the failure sign-out has finished', async () => {
    const cleanup = deferred<void>();
    vi.mocked(refresh).mockRejectedValue(new Error('refresh rejected'));
    vi.mocked(signOut).mockReturnValue(cleanup.promise);

    const first = refreshSessionSingleFlight();
    await vi.waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    const second = refreshSessionSingleFlight();
    const settled = Promise.allSettled([first, second]);
    cleanup.resolve();

    expect((await settled).map(({ status }) => status)).toEqual(['rejected', 'rejected']);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('can refresh again after a failure', async () => {
    vi.mocked(refresh)
      .mockRejectedValueOnce(new Error('refresh rejected'))
      .mockResolvedValueOnce(makeSession('token-2'));

    await expect(refreshSessionSingleFlight()).rejects.toThrow('refresh rejected');
    await expect(refreshSessionSingleFlight()).resolves.toMatchObject({ accessToken: 'token-2' });
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});

describe('resetRefreshSingleFlight', () => {
  it('drops the in-flight request so the next call starts its own', async () => {
    vi.mocked(refresh)
      .mockReturnValueOnce(new Promise<AuthSession>(() => {}))
      .mockResolvedValueOnce(makeSession('token-2'));

    void refreshSessionSingleFlight();
    resetRefreshSingleFlight();

    await expect(refreshSessionSingleFlight()).resolves.toMatchObject({ accessToken: 'token-2' });
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});
