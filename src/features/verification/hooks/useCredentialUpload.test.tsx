import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IntlProvider } from 'react-intl';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { createTestQueryClient, renderHook, waitFor } from '../../../test/render';
import { TimeZoneProvider } from '../../../i18n/TimeZoneProvider';
import { useAuthStore } from '../../../store/auth-store';
import { ApiError } from '../../../services/api-client';
import * as verificationService from '../../../services/doctor-verification-service';
import { useCredentialUpload } from './useCredentialUpload';
import {
  credentialsKey,
  doctorProfileKey,
  specialtyClaimsKey,
} from './useVerification';
import type { UploadContext } from '../../../components/Upload';
import type { CredentialType, DoctorCredential } from '../../../types/models';

vi.mock('../../../services/doctor-verification-service');

type ProgressHandler = (loadedBytes: number, totalBytes: number) => void;

const UPLOADED: DoctorCredential = {
  id: 'dc-1',
  doctorProfileId: 'dp-1',
  type: 'medical_license',
  fileName: 'license.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 4096,
  status: 'pending',
  rejectionReason: null,
  submittedAt: '2026-01-05T00:00:00Z',
  updatedAt: '2026-01-05T00:00:00Z',
};

const IDLE_PROGRESS = { loadedBytes: 0, totalBytes: 0, percent: 0 };

/** The shared upload component owns the signal and the percent readout; the
 * hook only listens to it, so a plain context is enough here. */
function uploadContext(signal = new AbortController().signal): UploadContext {
  return { onProgress: () => undefined, signal };
}

/** Only `size`/`type` matter to the upload hook, so no test allocates a real scan. */
function fileWith(name: string, type: string, size: number): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

/** Holds the request open so the test controls progress, resolution, rejection and abort. */
function deferUpload() {
  let resolve!: (credential: DoctorCredential) => void;
  let reject!: (error: unknown) => void;
  const pending = new Promise<DoctorCredential>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  const captured: { onProgress?: ProgressHandler; signal?: AbortSignal; type?: CredentialType } = {};

  vi.mocked(verificationService.uploadCredential).mockImplementation(
    (_file, type, _accessToken, handlers) => {
      captured.type = type;
      captured.onProgress = handlers?.onProgress;
      captured.signal = handlers?.signal;
      return pending;
    },
  );

  return { resolve, reject, captured };
}

/** Mirrors the shared providers in src/test/render.tsx for hook tests. */
function setupHook() {
  const queryClient = createTestQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale="en" defaultLocale="en" messages={{}} onError={() => undefined}>
      <QueryClientProvider client={queryClient}>
        <TimeZoneProvider>
          <MemoryRouter>{children}</MemoryRouter>
        </TimeZoneProvider>
      </QueryClientProvider>
    </IntlProvider>
  );
  const utils = renderHook(() => useCredentialUpload(), { wrapper });
  return { ...utils, queryClient };
}

describe('useCredentialUpload', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: 'test-token', user: null });
    vi.mocked(verificationService.uploadCredential).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports real byte progress while the upload is in flight', async () => {
    const { captured } = deferUpload();
    const { result } = setupHook();
    const file = fileWith('license.pdf', 'application/pdf', 4096);

    act(() => {
      void result.current.upload({ file, type: 'medical_license' }, uploadContext());
    });

    await waitFor(() => expect(captured.onProgress).toBeTypeOf('function'));
    expect(result.current.isPending).toBe(true);
    expect(result.current.isCancelled()).toBe(false);
    expect(result.current.progress).toEqual({ loadedBytes: 0, totalBytes: 4096, percent: 0 });
    expect(verificationService.uploadCredential).toHaveBeenCalledWith(
      file,
      'medical_license',
      'test-token',
      expect.objectContaining({ signal: captured.signal }),
    );

    vi.useFakeTimers();
    try {
      act(() => {
        captured.onProgress?.(1024, 4096);
      });
      expect(result.current.progress).toEqual({ loadedBytes: 1024, totalBytes: 4096, percent: 25 });

      act(() => {
        captured.onProgress?.(4096, 4096);
      });
      expect(result.current.progress).toEqual({ loadedBytes: 4096, totalBytes: 4096, percent: 100 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('invalidates the verification application after a successful upload', async () => {
    const { resolve, captured } = deferUpload();
    const { result, queryClient } = setupHook();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const file = fileWith('license.pdf', 'application/pdf', 4096);
    let uploaded!: Promise<DoctorCredential>;

    act(() => {
      uploaded = result.current.upload({ file, type: 'medical_license' }, uploadContext());
    });
    await waitFor(() => expect(captured.onProgress).toBeTypeOf('function'));
    expect(invalidate).not.toHaveBeenCalled();

    await act(async () => {
      resolve(UPLOADED);
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.isPending).toBe(false));

    await expect(uploaded).resolves.toEqual(UPLOADED);
    expect(result.current.error).toBeNull();
    expect(result.current.isCancelled()).toBe(false);
    expect(result.current.progress).toEqual(IDLE_PROGRESS);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: credentialsKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: specialtyClaimsKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: doctorProfileKey });
  });

  it('surfaces a server rejection without invalidating the application', async () => {
    const { reject, captured } = deferUpload();
    const { result, queryClient } = setupHook();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const file = fileWith('license.pdf', 'application/pdf', 4096);
    const error = new ApiError('That license is already on file.', 409);
    let uploaded!: Promise<DoctorCredential>;

    act(() => {
      uploaded = result.current.upload({ file, type: 'medical_license' }, uploadContext());
    });
    await waitFor(() => expect(captured.onProgress).toBeTypeOf('function'));

    await act(async () => {
      reject(error);
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.error).toBe(error));

    expect(result.current.isPending).toBe(false);
    expect(result.current.isCancelled()).toBe(false);
    expect(result.current.progress).toEqual(IDLE_PROGRESS);
    expect(invalidate).not.toHaveBeenCalled();
    await expect(uploaded).rejects.toBe(error);
  });

  it('treats a doctor-requested cancel as cancellation, not an error, and does not invalidate', async () => {
    const { reject, captured } = deferUpload();
    const { result, queryClient } = setupHook();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const file = fileWith('license.pdf', 'application/pdf', 4096);
    let uploaded!: Promise<DoctorCredential>;

    act(() => {
      uploaded = result.current.upload({ file, type: 'medical_license' }, uploadContext());
    });
    await waitFor(() => expect(captured.onProgress).toBeTypeOf('function'));
    expect(captured.signal?.aborted).toBe(false);
    expect(result.current.isCancelled()).toBe(false);

    act(() => {
      result.current.abort();
    });

    expect(captured.signal?.aborted).toBe(true);
    expect(result.current.isCancelled()).toBe(true);
    expect(result.current.error).toBeNull();
    expect(result.current.progress).toEqual(IDLE_PROGRESS);

    await act(async () => {
      reject(new ApiError('Upload cancelled.', 0, undefined, { cancelled: true }));
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.isPending).toBe(false));

    expect(result.current.isCancelled()).toBe(true);
    expect(result.current.error).toBeNull();
    expect(result.current.progress).toEqual(IDLE_PROGRESS);
    expect(invalidate).not.toHaveBeenCalled();
    await expect(uploaded).rejects.toBeInstanceOf(ApiError);
  });

  it('aborts the in-flight request when the hook unmounts', async () => {
    const { captured } = deferUpload();
    const { result, unmount } = setupHook();
    const file = fileWith('license.pdf', 'application/pdf', 4096);

    act(() => {
      void result.current.upload({ file, type: 'medical_license' }, uploadContext());
    });
    await waitFor(() => expect(captured.onProgress).toBeTypeOf('function'));
    expect(captured.signal?.aborted).toBe(false);

    unmount();

    expect(captured.signal?.aborted).toBe(true);
  });
});
