import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../../../test/render';
import { CredentialUploadForm } from './CredentialUploadForm';
import { useAuthStore } from '../../../store/auth-store';
import * as verificationService from '../../../services/doctor-verification-service';
import { MAX_CREDENTIAL_BYTES } from '../requirements';
import type { DoctorCredential } from '../../../types/models';

vi.mock('../../../services/doctor-verification-service');

const PDF_BYTES = new TextEncoder().encode('%PDF-1.4 credential scan');
const UPLOADED: DoctorCredential = {
  id: 'dc-1', doctorProfileId: 'dp-1', type: 'medical_license', fileName: 'license.pdf',
  mimeType: 'application/pdf', sizeBytes: 2048, status: 'pending', rejectionReason: null,
  submittedAt: '2026-01-05T00:00:00Z', updatedAt: '2026-01-05T00:00:00Z',
};

function fileWith(name: string, type: string, size = 2048): File {
  const signature = type === 'application/pdf' ? PDF_BYTES : new TextEncoder().encode('not a supported document');
  const file = new File([signature], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function selectCredentialFile(): HTMLInputElement {
  return screen.getByTestId('upload-dropzone').querySelector('input[type="file"]') as HTMLInputElement;
}

describe('CredentialUploadForm', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: 'test-token', user: null });
    vi.mocked(verificationService.uploadCredential).mockReset();
  });

  it('keeps the document type selection and starts disabled until a type is chosen', async () => {
    render(<CredentialUploadForm />);
    expect(selectCredentialFile()).toBeDisabled();
    expect(screen.getByLabelText(/document type/i)).toHaveDisplayValue('Choose a document type');
    expect(screen.getByRole('option', { name: /medical license \(required\)/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /other supporting document \(optional\)/i })).toBeInTheDocument();
    expect(screen.getByText(/current review policy/i)).toBeInTheDocument();
    await userEvent.setup().selectOptions(screen.getByLabelText(/document type/i), 'medical_license');
    expect(selectCredentialFile()).toBeEnabled();
  });

  it('rejects an oversized scan before upload', async () => {
    const user = userEvent.setup();
    render(<CredentialUploadForm />);
    await user.selectOptions(screen.getByLabelText(/document type/i), 'medical_license');
    await user.upload(selectCredentialFile(), fileWith('large.pdf', 'application/pdf', MAX_CREDENTIAL_BYTES + 1));
    expect(await screen.findByRole('alert')).toHaveTextContent(/too large/i);
    expect(verificationService.uploadCredential).not.toHaveBeenCalled();
  });

  it('rejects unsupported file formats before upload', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<CredentialUploadForm />);
    await user.selectOptions(screen.getByLabelText(/document type/i), 'medical_license');
    await user.upload(selectCredentialFile(), fileWith('license.docx', 'application/msword'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not accepted|not supported/i);
    expect(verificationService.uploadCredential).not.toHaveBeenCalled();
  });

  it('passes the selected type and abort signal to the service, then reports success', async () => {
    let resolve!: (credential: DoctorCredential) => void;
    let progress: ((loaded: number, total: number) => void) | undefined;
    let signal: AbortSignal | undefined;
    vi.mocked(verificationService.uploadCredential).mockImplementation((_file, type, _token, handlers) => {
      expect(type).toBe('medical_license');
      progress = handlers?.onProgress;
      signal = handlers?.signal;
      return new Promise((done) => { resolve = done; });
    });
    const user = userEvent.setup();
    const onUploaded = vi.fn();
    render(<CredentialUploadForm onUploaded={onUploaded} />);
    await user.selectOptions(screen.getByLabelText(/document type/i), 'medical_license');
    await user.upload(selectCredentialFile(), fileWith('license.pdf', 'application/pdf'));
    await waitFor(() => expect(progress).toBeTypeOf('function'));
    act(() => progress?.(1024, 2048));
    expect(screen.getByLabelText(/upload progress for license.pdf/i)).toHaveValue(50);
    act(() => resolve(UPLOADED));
    expect(await screen.findByText('Uploaded')).toBeInTheDocument();
    expect(signal?.aborted).toBe(false);
    expect(onUploaded).toHaveBeenCalledOnce();
  });

  it('cancels an in-flight upload without creating a credential row', async () => {
    let signal: AbortSignal | undefined;
    vi.mocked(verificationService.uploadCredential).mockImplementation((_file, _type, _token, handlers) => {
      signal = handlers?.signal;
      return new Promise((_resolve, reject) => signal?.addEventListener('abort', () => reject(new DOMException('cancelled', 'AbortError'))));
    });
    const user = userEvent.setup();
    render(<CredentialUploadForm />);
    await user.selectOptions(screen.getByLabelText(/document type/i), 'medical_license');
    await user.upload(selectCredentialFile(), fileWith('license.pdf', 'application/pdf'));
    await user.click(await screen.findByRole('button', { name: /cancel/i }));
    expect(signal?.aborted).toBe(true);
    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
    expect(verificationService.uploadCredential).toHaveBeenCalledTimes(1);
  });
});
