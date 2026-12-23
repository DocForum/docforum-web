import { useId, useState } from 'react';
import { Upload } from '../../../components/Upload';
import type { UploadContext } from '../../../components/Upload';
import { formatBytes } from '../../../components/upload-utils';
import { useCredentialUpload } from '../hooks/useCredentialUpload';
import { useT } from '../../../i18n/useT';
import {
  credentialAcceptAttribute,
  credentialTypeOptions,
  isCredentialType,
  MAX_CREDENTIAL_BYTES,
} from '../requirements';

interface Props {
  /** Called after the backend accepts a credential, so the page can refetch
   * whatever it renders from the query cache. */
  onUploaded?: () => void;
}

export function CredentialUploadForm({ onUploaded }: Props) {
  const t = useT();
  const { upload } = useCredentialUpload();
  const [type, setType] = useState('');
  const typeFieldId = useId();
  const uploadFile = async (file: File, context: UploadContext) => {
    if (!isCredentialType(type)) throw new Error(t('verification.upload.chooseType', 'Choose a document type'));
    return upload({ file, type }, context);
  };

  return (
    <div>
      <h3>{t('verification.upload.title', 'Upload a credential')}</h3>
      <p>
        {t(
          'verification.upload.hint',
          'PDF, JPEG, or PNG, up to {max}. The list below is the current review policy — it is not a rule the server stores per application.',
          { max: formatBytes(MAX_CREDENTIAL_BYTES) },
        )}
      </p>

      <div style={{ marginBlock: 'var(--space-3)' }}>
        <label htmlFor={typeFieldId}>
          {t('verification.upload.documentType', 'Document type')}
        </label>
        <select
          id={typeFieldId}
          value={type}
          onChange={(event) => setType(event.target.value)}
        >
          <option value="">{t('verification.upload.chooseType', 'Choose a document type')}</option>
          {credentialTypeOptions(t).map((option) => (
            <option key={option.value} value={option.value}>
              {option.required
                ? t('verification.upload.requiredOption', '{label} (required)', { label: option.label })
                : t('verification.upload.optionalOption', '{label} (optional)', { label: option.label })}
            </option>
          ))}
        </select>
      </div>

      <Upload
        uploadFile={uploadFile}
        accept={credentialAcceptAttribute()}
        maxSizeBytes={MAX_CREDENTIAL_BYTES}
        disabled={!isCredentialType(type)}
        label={t('verification.upload.documentFile', 'Document file')}
        hint={t('verification.upload.hint', 'PDF, JPEG, or PNG, up to {max}.', { max: formatBytes(MAX_CREDENTIAL_BYTES) })}
        onUploaded={() => {
          setType('');
          onUploaded?.();
        }}
      />
    </div>
  );
}
