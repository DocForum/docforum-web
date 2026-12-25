import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '../../../test/render';
import { IntegrationsView } from './IntegrationsView';
import { ApiKeysPanel, DEFAULT_MOCK_API_KEYS } from './ApiKeysPanel';
import { WebhooksPanel, DEFAULT_MOCK_WEBHOOKS } from './WebhooksPanel';
import { DEFAULT_MOCK_DELIVERIES } from './WebhookDeliveries';
import { useAuthStore } from '../../../store/auth-store';
import { ApiError } from '../../../services/api-client';
import * as integrationsService from '../../../services/integrations-service';
import * as facilityTeamService from '../../../services/facility-team-service';
import { DEFAULT_MOCK_MEMBERS } from '../../facility-team/components/FacilityTeamView';
import type { CreatedApiKey, CreatedWebhookEndpoint } from '../../../types/models';

vi.mock('../../../services/integrations-service');
vi.mock('../../../services/facility-team-service');

const createdKey: CreatedApiKey = {
  ...DEFAULT_MOCK_API_KEYS[0],
  id: 'key-new',
  name: 'New integration key',
  prefix: 'df_live_newkey12',
  secret: 'df_live_newkey12-super-secret-value',
};

function CacheProbe({ clientRef }: { clientRef: { current: QueryClient | null } }) {
  clientRef.current = useQueryClient();
  return null;
}

function cacheContains(client: QueryClient, value: string): boolean {
  const queries = client
    .getQueryCache()
    .getAll()
    .map((query) => JSON.stringify(query.state.data ?? null));
  const mutations = client
    .getMutationCache()
    .getAll()
    .map((mutation) => JSON.stringify(mutation.state.data ?? null));
  return [...queries, ...mutations].join(' ').includes(value);
}

const createdEndpoint: CreatedWebhookEndpoint = {
  ...DEFAULT_MOCK_WEBHOOKS[0],
  id: 'wh-new',
  url: 'https://new.example.test/webhooks/docforum',
  secretPrefix: 'whsec_newsecret',
  signingSecret: 'whsec_newsecret-super-secret-value',
};

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({
    accessToken: 'test-token',
    user: {
      id: 'user-owner-1',
      email: 'frank.facility@example.test',
      role: 'facility',
      createdAt: '',
      updatedAt: '',
    },
  });

  vi.mocked(integrationsService.listApiKeys).mockResolvedValue(DEFAULT_MOCK_API_KEYS);
  vi.mocked(integrationsService.createApiKey).mockResolvedValue(createdKey);
  vi.mocked(facilityTeamService.listFacilityMembers).mockResolvedValue(DEFAULT_MOCK_MEMBERS);
  vi.mocked(facilityTeamService.listFacilityInvites).mockResolvedValue([]);
  vi.mocked(integrationsService.revokeApiKey).mockResolvedValue({
    success: true,
    keyId: DEFAULT_MOCK_API_KEYS[0].id,
  });
  vi.mocked(integrationsService.listWebhookEndpoints).mockResolvedValue(DEFAULT_MOCK_WEBHOOKS);
  vi.mocked(integrationsService.createWebhookEndpoint).mockResolvedValue(createdEndpoint);
  vi.mocked(integrationsService.deleteWebhookEndpoint).mockResolvedValue({
    success: true,
    endpointId: DEFAULT_MOCK_WEBHOOKS[0].id,
  });
  vi.mocked(integrationsService.listWebhookDeliveries).mockResolvedValue(DEFAULT_MOCK_DELIVERIES);
  vi.mocked(integrationsService.sendTestDelivery).mockResolvedValue({
    ...DEFAULT_MOCK_DELIVERIES[0],
    id: 'del-test',
  });
  vi.mocked(integrationsService.redeliverWebhook).mockResolvedValue({
    deliveryId: DEFAULT_MOCK_DELIVERIES[1].id,
    status: 'success',
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

describe('Integrations — API keys', () => {
  it('renders the key list with prefix, created and last-used columns', async () => {
    render(<ApiKeysPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^api keys$/i });

    expect(screen.getByText('Lab Information System')).toBeInTheDocument();
    expect(screen.getByText(/df_live_a1b2c3d4/)).toBeInTheDocument();
    expect(screen.getByText('Never')).toBeInTheDocument();
  });

  it('shows the secret exactly once on creation and drops it when the dialog closes', async () => {
    render(<ApiKeysPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^api keys$/i });
    await userEvent.click(screen.getByRole('button', { name: /create key/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/key name/i), 'New integration key');
    await userEvent.click(within(dialog).getByRole('button', { name: /^create key$/i }));

    // Secret is displayed after creation, with a one-time warning.
    expect(await screen.findByText(createdKey.secret)).toBeInTheDocument();
    expect(screen.getByText(/will never be shown again/i)).toBeInTheDocument();

    // Closing the dialog removes the secret from the DOM.
    await userEvent.click(
      screen.getByRole('button', { name: /i have saved the secret/i }),
    );

    await waitFor(() => {
      expect(screen.queryByText(createdKey.secret)).not.toBeInTheDocument();
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Nothing secretly persisted to storage.
    const stored = JSON.stringify({ ...localStorage, ...sessionStorage });
    expect(stored).not.toContain(createdKey.secret);
  });

  it('drops the key secret from React Query caches once the dialog closes', async () => {
    const clientRef: { current: QueryClient | null } = { current: null };

    render(
      <>
        <CacheProbe clientRef={clientRef} />
        <ApiKeysPanel facilityId="fac-main" />
      </>,
    );

    await screen.findByRole('heading', { name: /^api keys$/i });
    await userEvent.click(screen.getByRole('button', { name: /create key/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/key name/i), 'New integration key');
    await userEvent.click(within(dialog).getByRole('button', { name: /^create key$/i }));

    expect(await screen.findByText(createdKey.secret)).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: /i have saved the secret/i }),
    );

    await waitFor(() => {
      expect(cacheContains(clientRef.current!, createdKey.secret)).toBe(false);
    });
  });

  it('revokes a key after confirming in the dialog', async () => {
    render(<ApiKeysPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^api keys$/i });
    const rows = screen.getAllByRole('row');
    const firstKeyRow = rows.find((row) =>
      within(row).queryByText('Lab Information System'),
    )!;

    await userEvent.click(
      within(firstKeyRow).getByRole('button', { name: /^revoke$/i }),
    );

    // The shared Dialog replaces window.confirm (issue #241).
    const dialog = await screen.findByRole('dialog', { name: /revoke api key/i });
    expect(dialog).toHaveAccessibleDescription(/Lab Information System/);
    expect(integrationsService.revokeApiKey).not.toHaveBeenCalled();
    // A double-click must not send two revocations.
    await userEvent.dblClick(within(dialog).getByRole('button', { name: /^revoke key$/i }));
    await waitFor(() => {
      expect(integrationsService.revokeApiKey).toHaveBeenCalledWith(
        'fac-main',
        DEFAULT_MOCK_API_KEYS[0].id,
        'test-token',
      );
    });
    expect(integrationsService.revokeApiKey).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('moves focus to the next key and announces it when a revoked key leaves the list', async () => {
    let keys = DEFAULT_MOCK_API_KEYS;
    vi.mocked(integrationsService.listApiKeys).mockImplementation(async () => keys);
    vi.mocked(integrationsService.revokeApiKey).mockImplementation(async (_facilityId, keyId) => {
      keys = keys.map((key) =>
        key.id === keyId ? { ...key, revokedAt: '2026-10-20T10:00:00.000Z' } : key,
      );
      return { success: true, keyId };
    });

    render(<ApiKeysPanel facilityId="fac-main" />);
    await screen.findByRole('heading', { name: /^api keys$/i });

    const firstRow = document.querySelector<HTMLElement>('[data-row-id="key-1"]')!;
    await userEvent.click(within(firstRow).getByRole('button', { name: /^revoke$/i }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /^revoke key$/i }),
    );

    await waitFor(() => {
      expect(document.querySelector('[data-row-id="key-1"]')).toBeNull();
    });
    // Never <body>: focus lands on the row that took the revoked key's place.
    expect(
      (document.activeElement as HTMLElement | null)?.closest('[data-row-id]')?.getAttribute('data-row-id'),
    ).toBe('key-2');
    expect(
      await screen.findByText('API key Lab Information System was revoked.', {}, { timeout: 2000 }),
    ).toBeInTheDocument();
  });

  it('does not revoke when the dialog is cancelled, and returns focus to Revoke', async () => {

    render(<ApiKeysPanel facilityId="fac-main" />);
    await screen.findByRole('heading', { name: /^api keys$/i });

    const rows = screen.getAllByRole('row');
    const firstKeyRow = rows.find((row) =>
      within(row).queryByText('Lab Information System'),
    )!;
    const revokeButton = within(firstKeyRow).getByRole('button', { name: /^revoke$/i });
    await userEvent.click(revokeButton);
    const dialog = await screen.findByRole('dialog', { name: /revoke api key/i });
    await userEvent.click(within(dialog).getByRole('button', { name: /^cancel$/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(integrationsService.revokeApiKey).not.toHaveBeenCalled();
    expect(revokeButton).toHaveFocus();
  });

  it('does not show a created secret before creation', async () => {
    render(<ApiKeysPanel facilityId="fac-main" />);
    await screen.findByRole('heading', { name: /^api keys$/i });
    await userEvent.click(screen.getByRole('button', { name: /create key/i }));

    expect(screen.queryByText(createdKey.secret)).not.toBeInTheDocument();
    expect(screen.queryByText(/will never be shown again/i)).not.toBeInTheDocument();
  });
});

describe('Integrations — Webhooks', () => {
  it('renders endpoints with events and signed-secret prefix', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^webhooks$/i });
    expect(
      screen.getByText('https://lab.example.test/webhooks/docforum'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Secret: whsec_a1b2/)).toBeInTheDocument();
    expect(screen.getByText('order.created')).toBeInTheDocument();
  });

  it('shows the signing secret once, then drops it on close', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /add endpoint/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.type(
      within(dialog).getByLabelText(/endpoint url/i),
      'https://new.example.test/webhooks/docforum',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: /create endpoint/i }),
    );

    expect(await screen.findByText(createdEndpoint.signingSecret)).toBeInTheDocument();
    expect(screen.getByText(/will never be shown again/i)).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: /i have saved the secret/i }),
    );

    await waitFor(() => {
      expect(screen.queryByText(createdEndpoint.signingSecret)).not.toBeInTheDocument();
    });
  });

  it('rejects plain HTTP endpoints outside localhost before calling the API', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /add endpoint/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.type(
      within(dialog).getByLabelText(/endpoint url/i),
      'http://lab.example.test/webhooks/docforum',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: /create endpoint/i }),
    );

    expect(
      await within(dialog).findByText(/webhook endpoints must use HTTPS/i),
    ).toBeInTheDocument();
    expect(integrationsService.createWebhookEndpoint).not.toHaveBeenCalled();
  });

  it('rejects endpoints with embedded credentials', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /add endpoint/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.type(
      within(dialog).getByLabelText(/endpoint url/i),
      'https://user:pass@lab.example.test/webhooks/docforum',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: /create endpoint/i }),
    );

    expect(
      await within(dialog).findByText(/remove the username and password/i),
    ).toBeInTheDocument();
    expect(integrationsService.createWebhookEndpoint).not.toHaveBeenCalled();
  });

  it('requires at least one subscribed event', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /add endpoint/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.type(
      within(dialog).getByLabelText(/endpoint url/i),
      'https://new.example.test/webhooks/docforum',
    );
    for (const event of ['order.created', 'order.assigned', 'order.fulfilled']) {
      await userEvent.click(
        within(dialog).getByRole('checkbox', { name: event }),
      );
    }
    await userEvent.click(
      within(dialog).getByRole('button', { name: /create endpoint/i }),
    );

    expect(
      await within(dialog).findByText('Select at least one event.'),
    ).toBeInTheDocument();
    expect(integrationsService.createWebhookEndpoint).not.toHaveBeenCalled();
  });

  it('drops the signing secret from React Query caches once the dialog closes', async () => {
    const clientRef: { current: QueryClient | null } = { current: null };

    render(
      <>
        <CacheProbe clientRef={clientRef} />
        <WebhooksPanel facilityId="fac-main" />
      </>,
    );

    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /add endpoint/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.type(
      within(dialog).getByLabelText(/endpoint url/i),
      'https://new.example.test/webhooks/docforum',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: /create endpoint/i }),
    );

    expect(await screen.findByText(createdEndpoint.signingSecret)).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: /i have saved the secret/i }),
    );

    await waitFor(() => {
      expect(cacheContains(clientRef.current!, createdEndpoint.signingSecret)).toBe(false);
    });
  });

  it('sends a test event and opens delivery history', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /send test/i }));

    await waitFor(() => {
      expect(integrationsService.sendTestDelivery).toHaveBeenCalledWith(
        'fac-main',
        DEFAULT_MOCK_WEBHOOKS[0].id,
        'test-token',
      );
    });
    expect(await screen.findByText(/recent deliveries/i)).toBeInTheDocument();
  });

  it('redelivers a failed delivery', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);

    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(
      screen.getByRole('button', { name: /recent deliveries/i }),
    );

    await screen.findByText('Recent deliveries');
    await userEvent.click(screen.getByRole('button', { name: /^redeliver$/i }));

    await waitFor(() => {
      expect(integrationsService.redeliverWebhook).toHaveBeenCalledWith(
        'fac-main',
        DEFAULT_MOCK_WEBHOOKS[0].id,
        DEFAULT_MOCK_DELIVERIES[1].id,
        'test-token',
      );
    });
  });

  it('deletes an endpoint after confirming in the dialog', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);
    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));

    const dialog = await screen.findByRole('dialog', { name: /delete webhook endpoint/i });
    expect(dialog).toHaveAccessibleDescription(/lab\.example\.test/);
    expect(integrationsService.deleteWebhookEndpoint).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: /^delete endpoint$/i }));
    await waitFor(() => {
      expect(integrationsService.deleteWebhookEndpoint).toHaveBeenCalledWith(
        'fac-main',
        DEFAULT_MOCK_WEBHOOKS[0].id,
        'test-token',
      );
    });
  });

  it('does not delete when the dialog is cancelled', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);
    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    const dialog = await screen.findByRole('dialog', { name: /delete webhook endpoint/i });
    await userEvent.click(within(dialog).getByRole('button', { name: /^cancel$/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(integrationsService.deleteWebhookEndpoint).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /^delete$/i })).toHaveFocus();
  });

  it('returns focus to the heading, and announces it, when the last endpoint is deleted', async () => {
    let endpoints = DEFAULT_MOCK_WEBHOOKS;
    vi.mocked(integrationsService.listWebhookEndpoints).mockImplementation(async () => endpoints);
    vi.mocked(integrationsService.deleteWebhookEndpoint).mockImplementation(
      async (_facilityId, endpointId) => {
        endpoints = endpoints.filter((endpoint) => endpoint.id !== endpointId);
        return { success: true, endpointId };
      },
    );

    render(<WebhooksPanel facilityId="fac-main" />);
    const heading = await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /^delete endpoint$/i }),
    );

    await waitFor(() => {
      expect(document.querySelector('[data-row-id]')).toBeNull();
    });
    // The list is empty: focus goes to its heading rather than <body>.
    expect(document.activeElement).toBe(heading);
    expect(
      await screen.findByText(
        'Webhook endpoint https://lab.example.test/webhooks/docforum was deleted.',
        {},
        { timeout: 2000 },
      ),
    ).toBeInTheDocument();
  });
});

describe('Integrations — panel states', () => {
  it('shows a loading skeleton for API keys', () => {
    vi.mocked(integrationsService.listApiKeys).mockReturnValue(new Promise(() => {}));

    render(<ApiKeysPanel facilityId="fac-main" />);

    expect(screen.getByRole('status')).toHaveTextContent(/loading api keys/i);
  });

  it('shows the catalogue error and retries the API key request', async () => {
    vi.mocked(integrationsService.listApiKeys).mockRejectedValue(
      new ApiError('Internal detail that must not be rendered.', 503),
    );

    render(<ApiKeysPanel facilityId="fac-main" />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/temporarily unavailable/i);
    expect(alert).not.toHaveTextContent(/internal detail/i);

    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(integrationsService.listApiKeys).toHaveBeenCalledTimes(2));
  });

  it('gives the empty API key list a create action', async () => {
    vi.mocked(integrationsService.listApiKeys).mockResolvedValue([]);

    render(<ApiKeysPanel facilityId="fac-main" />);

    expect(await screen.findByRole('heading', { name: /no active api keys/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /create your first key/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shows a loading skeleton for webhook endpoints', () => {
    vi.mocked(integrationsService.listWebhookEndpoints).mockReturnValue(new Promise(() => {}));

    render(<WebhooksPanel facilityId="fac-main" />);

    expect(screen.getByRole('status')).toHaveTextContent(/loading webhook endpoints/i);
  });

  it('shows the catalogue error and retries the webhook request', async () => {
    vi.mocked(integrationsService.listWebhookEndpoints).mockRejectedValue(
      new ApiError('Internal detail that must not be rendered.', 503),
    );

    render(<WebhooksPanel facilityId="fac-main" />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/temporarily unavailable/i);

    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(integrationsService.listWebhookEndpoints).toHaveBeenCalledTimes(2));
  });

  it('gives the empty webhook list an add action', async () => {
    vi.mocked(integrationsService.listWebhookEndpoints).mockResolvedValue([]);

    render(<WebhooksPanel facilityId="fac-main" />);

    expect(await screen.findByRole('heading', { name: /no webhook endpoints configured/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /add your first endpoint/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('Integrations — access', () => {
  it('renders the page heading and docs link for facility users', async () => {
    render(<IntegrationsView facilityId="fac-main" />);

    expect(await screen.findByRole('heading', { name: /^integrations$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /integration docs/i })).toHaveAttribute(
      'href',
      'https://github.com/DocForum/docforum-core/blob/main/docs/api/README.md',
    );
    // Owner sees the management panels.
    expect(await screen.findByRole('heading', { name: /^api keys$/i })).toBeInTheDocument();
    expect(screen.queryByText(/available to facility owners only/i)).not.toBeInTheDocument();
  });

  it('shows an owner-only notice and hides panels for staff', async () => {
    vi.mocked(facilityTeamService.listFacilityMembers).mockResolvedValue([
      { ...DEFAULT_MOCK_MEMBERS[0], email: 'someone.else@example.test', isCurrentUser: false },
      { ...DEFAULT_MOCK_MEMBERS[1], email: 'frank.facility@example.test', role: 'staff', isCurrentUser: true },
    ]);

    render(<IntegrationsView facilityId="fac-main" />);

    expect(
      await screen.findByText(/available to facility owners only/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^api keys$/i })).not.toBeInTheDocument();
  });

  it('shows a notice for non-facility roles', async () => {
    useAuthStore.setState({
      accessToken: 'test-token',
      user: {
        id: 'user-patient',
        email: 'pat.placeholder@example.test',
        role: 'patient',
        createdAt: '',
        updatedAt: '',
      },
    });

    render(<IntegrationsView facilityId="fac-main" />);

    expect(
      await screen.findByText(/available to facility owners only/i),
    ).toBeInTheDocument();
  });
});

describe('Integrations — errors are announced and linked (#449)', () => {
  it('announces a failed key creation and links it to the name field', async () => {
    vi.mocked(integrationsService.createApiKey).mockRejectedValue(
      new ApiError('Internal detail that must not be rendered.', 500),
    );

    render(<ApiKeysPanel facilityId="fac-main" />);
    await screen.findByRole('heading', { name: /^api keys$/i });
    await userEvent.click(screen.getByRole('button', { name: /create key/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/key name/i), 'Broken key');
    await userEvent.click(within(dialog).getByRole('button', { name: /^create key$/i }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(/failed to create key/i);
    expect(alert).not.toHaveTextContent(/internal detail/i);

    const input = within(dialog).getByLabelText(/key name/i);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toBe(alert.id);

    // A second submit keeps a single announcement element.
    await userEvent.click(within(dialog).getByRole('button', { name: /^create key$/i }));
    await waitFor(() => {
      expect(within(dialog).getAllByRole('alert')).toHaveLength(1);
    });
  });

  it('announces the "no events" validation error and links it to the fieldset', async () => {
    render(<WebhooksPanel facilityId="fac-main" />);
    await screen.findByRole('heading', { name: /^webhooks$/i });
    await userEvent.click(screen.getByRole('button', { name: /add endpoint/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.type(
      within(dialog).getByLabelText(/endpoint url/i),
      'https://new.example.test/webhooks/docforum',
    );
    for (const event of ['order.created', 'order.assigned', 'order.fulfilled']) {
      await userEvent.click(within(dialog).getByRole('checkbox', { name: event }));
    }
    await userEvent.click(within(dialog).getByRole('button', { name: /create endpoint/i }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(/select at least one event/i);

    const fieldset = within(dialog).getByRole('group', { name: /events to subscribe/i });
    expect(fieldset).toHaveAttribute('aria-invalid', 'true');
    expect(fieldset.getAttribute('aria-describedby')).toBe(alert.id);
  });
});
