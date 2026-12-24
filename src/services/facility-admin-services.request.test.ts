// Request tests for the facility and admin services (issue #523). Each
// exported function is called against a recording MSW handler, and the test
// pins what it sends: method, path, query string, body and Authorization
// header. These describe what the code sends today.
import { describe, expect, it } from 'vitest';
import { abortedSignal, recordRequests } from '../test/record-requests';
import { ApiError } from './api-client';
import {
  createFacilityPrice,
  getFacilitySettings,
  listFacilityPrices,
  searchCatalogItems,
  updateFacilitySettings,
} from './facility-settings-service';
import {
  getFulfillmentQueue,
  inviteFacilityMember,
  listFacilityInvites,
  listFacilityMembers,
  removeFacilityMember,
  resendFacilityInvite,
  revokeFacilityInvite,
  updateFulfillmentRecord,
} from './facility-team-service';
import {
  createApiKey,
  createWebhookEndpoint,
  deleteWebhookEndpoint,
  listApiKeys,
  listWebhookDeliveries,
  listWebhookEndpoints,
  redeliverWebhook,
  revokeApiKey,
  sendTestDelivery,
} from './integrations-service';
import { getDoctorPracticeInsights, getFacilityPerformanceInsights } from './insights-service';
import {
  deactivateAdminUser,
  getAdminUser,
  listAdminInvites,
  listAdminUsers,
  reactivateAdminUser,
  revokeAdminInvite,
  sendAdminInvite,
} from './admin-users-service';
import { listAccessLogs, listAuditEvents } from './audit-service';
import type {
  AdminUserQuery,
  CreateApiKeyInput,
  CreateWebhookInput,
  DeactivateAdminUserInput,
  FacilityPriceInput,
  FacilitySettingsInput,
  FulfillmentStatusUpdate,
  SendAdminInviteInput,
} from '../types/models';
import type { Schemas } from '@docforum/api-client';

const TOKEN = 'test-token';
const AUTH = `Bearer ${TOKEN}`;

function get(path: string, query = '') {
  return { method: 'GET', path, query, authorization: AUTH, body: undefined };
}

function send(method: string, path: string, body?: unknown) {
  return { method, path, query: '', authorization: AUTH, body };
}

async function expectApiError(call: () => Promise<unknown>, status = 404, code = 'NOT_FOUND') {
  const recorded = recordRequests({ status, response: { message: 'nope', code } });
  const error = await call().catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status, code });
  expect(recorded).toHaveLength(1);
}

describe('facility-settings-service', () => {
  it('getFacilitySettings GETs the facility settings', async () => {
    const recorded = recordRequests();
    await getFacilitySettings('fac-1', TOKEN);
    expect(recorded).toEqual([get('/facilities/fac-1/settings')]);
  });

  it('updateFacilitySettings PATCHes the input', async () => {
    const recorded = recordRequests();
    const input = { displayName: 'Clinic' } as unknown as FacilitySettingsInput;
    await updateFacilitySettings('fac-1', input, TOKEN);
    expect(recorded).toEqual([send('PATCH', '/facilities/fac-1/settings', input)]);
  });

  it('searchCatalogItems sends the trimmed, encoded query', async () => {
    const recorded = recordRequests({ response: [] });
    await searchCatalogItems('  blood test  ', TOKEN);
    expect(recorded).toEqual([get('/catalog/items', 'query=blood%20test')]);
  });

  it('searchCatalogItems omits a blank query', async () => {
    const recorded = recordRequests({ response: [] });
    await searchCatalogItems('   ', TOKEN);
    expect(recorded).toEqual([get('/catalog/items')]);
  });

  it('listFacilityPrices GETs /facilities/me/prices, ignoring the facility id', async () => {
    const recorded = recordRequests({ response: [] });
    await listFacilityPrices('fac-1', TOKEN);
    expect(recorded).toEqual([get('/facilities/me/prices')]);
  });

  it('createFacilityPrice POSTs to /facilities/me/prices', async () => {
    const recorded = recordRequests();
    const input = { catalogItemId: 'ci-1', amount: '10.00' } as unknown as FacilityPriceInput;
    await createFacilityPrice('fac-1', input, TOKEN);
    expect(recorded).toEqual([send('POST', '/facilities/me/prices', input)]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => getFacilitySettings('fac-1', TOKEN), 403, 'FORBIDDEN');
  });
});

describe('facility-team-service', () => {
  it('listFacilityMembers GETs the encoded facility members', async () => {
    const recorded = recordRequests({ response: [] });
    await listFacilityMembers('fac 1', TOKEN);
    expect(recorded).toEqual([get('/facilities/fac%201/members')]);
  });

  it('listFacilityMembers forwards the abort signal', async () => {
    const recorded = recordRequests({ response: [] });
    await expect(listFacilityMembers('fac-1', TOKEN, abortedSignal())).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('listFacilityInvites GETs the facility invites', async () => {
    const recorded = recordRequests({ response: [] });
    await listFacilityInvites('fac-1', TOKEN);
    expect(recorded).toEqual([get('/facilities/fac-1/invites')]);
  });

  it('inviteFacilityMember POSTs the input', async () => {
    const recorded = recordRequests();
    const input = { email: 'member@example.test', role: 'pharmacist' } as unknown as Schemas['InviteMemberInput'];
    await inviteFacilityMember('fac-1', input, TOKEN);
    expect(recorded).toEqual([send('POST', '/facilities/fac-1/invites', input)]);
  });

  it('resendFacilityInvite POSTs to the invite resend route', async () => {
    const recorded = recordRequests();
    await resendFacilityInvite('fac-1', 'inv-1', TOKEN);
    expect(recorded).toEqual([send('POST', '/facilities/fac-1/invites/inv-1/resend')]);
  });

  it('revokeFacilityInvite DELETEs the invite', async () => {
    const recorded = recordRequests({ response: { success: true } });
    await revokeFacilityInvite('fac-1', 'inv-1', TOKEN);
    expect(recorded).toEqual([send('DELETE', '/facilities/fac-1/invites/inv-1')]);
  });

  it('removeFacilityMember DELETEs the member', async () => {
    const recorded = recordRequests();
    await removeFacilityMember('fac-1', 'mem-1', TOKEN);
    expect(recorded).toEqual([send('DELETE', '/facilities/fac-1/members/mem-1')]);
  });

  it('getFulfillmentQueue GETs the facility fulfillment queue', async () => {
    const recorded = recordRequests({ response: [] });
    await getFulfillmentQueue('fac-1', TOKEN);
    expect(recorded).toEqual([get('/facilities/fac-1/fulfillment-queue')]);
  });

  it('updateFulfillmentRecord PATCHes the status to the encoded record', async () => {
    const recorded = recordRequests();
    await updateFulfillmentRecord('rec/1', 'dispensed' as FulfillmentStatusUpdate, TOKEN);
    expect(recorded).toEqual([
      send('PATCH', '/pharmacy-orders/fulfillments/rec%2F1', { status: 'dispensed' }),
    ]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => removeFacilityMember('fac-1', 'mem-1', TOKEN), 409, 'LAST_OWNER');
  });
});

describe('integrations-service', () => {
  it('listApiKeys GETs the facility API keys', async () => {
    const recorded = recordRequests({ response: [] });
    await listApiKeys('fac-1', TOKEN);
    expect(recorded).toEqual([get('/facilities/fac-1/api-keys')]);
  });

  it('createApiKey POSTs the input', async () => {
    const recorded = recordRequests();
    const input = { name: 'Pharmacy POS' } as unknown as CreateApiKeyInput;
    await createApiKey('fac-1', input, TOKEN);
    expect(recorded).toEqual([send('POST', '/facilities/fac-1/api-keys', input)]);
  });

  it('revokeApiKey DELETEs the key', async () => {
    const recorded = recordRequests();
    await revokeApiKey('fac-1', 'key-1', TOKEN);
    expect(recorded).toEqual([send('DELETE', '/facilities/fac-1/api-keys/key-1')]);
  });

  it('listWebhookEndpoints GETs the facility webhooks', async () => {
    const recorded = recordRequests({ response: [] });
    await listWebhookEndpoints('fac-1', TOKEN);
    expect(recorded).toEqual([get('/facilities/fac-1/webhooks')]);
  });

  it('createWebhookEndpoint POSTs the input', async () => {
    const recorded = recordRequests();
    const input = { url: 'https://hooks.example.test/in', events: ['order.paid'] } as unknown as CreateWebhookInput;
    await createWebhookEndpoint('fac-1', input, TOKEN);
    expect(recorded).toEqual([send('POST', '/facilities/fac-1/webhooks', input)]);
  });

  it('deleteWebhookEndpoint DELETEs the endpoint', async () => {
    const recorded = recordRequests();
    await deleteWebhookEndpoint('fac-1', 'wh-1', TOKEN);
    expect(recorded).toEqual([send('DELETE', '/facilities/fac-1/webhooks/wh-1')]);
  });

  it('listWebhookDeliveries GETs the endpoint deliveries', async () => {
    const recorded = recordRequests({ response: [] });
    await listWebhookDeliveries('fac-1', 'wh-1', TOKEN);
    expect(recorded).toEqual([get('/facilities/fac-1/webhooks/wh-1/deliveries')]);
  });

  it('sendTestDelivery POSTs to the endpoint test route', async () => {
    const recorded = recordRequests();
    await sendTestDelivery('fac-1', 'wh-1', TOKEN);
    expect(recorded).toEqual([send('POST', '/facilities/fac-1/webhooks/wh-1/test')]);
  });

  it('redeliverWebhook POSTs to the delivery redeliver route', async () => {
    const recorded = recordRequests();
    await redeliverWebhook('fac-1', 'wh-1', 'del-1', TOKEN);
    expect(recorded).toEqual([
      send('POST', '/facilities/fac-1/webhooks/wh-1/deliveries/del-1/redeliver'),
    ]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => createApiKey('fac-1', {} as CreateApiKeyInput, TOKEN), 400, 'VALIDATION_ERROR');
  });
});

describe('insights-service', () => {
  it('getDoctorPracticeInsights GETs /doctor/insights with no query by default', async () => {
    const recorded = recordRequests();
    await getDoctorPracticeInsights(TOKEN);
    expect(recorded).toEqual([get('/doctor/insights')]);
  });

  it('getDoctorPracticeInsights sends the date range', async () => {
    const recorded = recordRequests();
    await getDoctorPracticeInsights(TOKEN, { startDate: '2026-01-01', endDate: '2026-01-31' });
    expect(new URLSearchParams(recorded[0].query)).toEqual(
      new URLSearchParams({ startDate: '2026-01-01', endDate: '2026-01-31' }),
    );
  });

  it('getDoctorPracticeInsights forwards the abort signal', async () => {
    const recorded = recordRequests();
    await expect(getDoctorPracticeInsights(TOKEN, undefined, abortedSignal())).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('getFacilityPerformanceInsights sends preset, startDate and endDate in order', async () => {
    const recorded = recordRequests();
    await getFacilityPerformanceInsights(TOKEN, 'fac-1', {
      preset: '30d',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
    });
    expect(recorded).toEqual([
      get('/facilities/fac-1/insights', 'preset=30d&startDate=2026-01-01&endDate=2026-01-31'),
    ]);
  });

  it('getFacilityPerformanceInsights omits an empty query', async () => {
    const recorded = recordRequests();
    await getFacilityPerformanceInsights(TOKEN, 'fac-1');
    expect(recorded).toEqual([get('/facilities/fac-1/insights')]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => getFacilityPerformanceInsights(TOKEN, 'fac-1'), 403, 'FORBIDDEN');
  });
});

describe('admin-users-service', () => {
  const allQuery: AdminUserQuery = { limit: 20 };

  it('listAdminUsers sends only the limit when nothing is filtered', async () => {
    const recorded = recordRequests({ response: { items: [], nextCursor: null } });
    await listAdminUsers(allQuery, TOKEN);
    expect(recorded).toEqual([get('/admin/users', 'limit=20')]);
  });

  it('listAdminUsers sends only parameters core accepts, with a lower-case prefix', async () => {
    const recorded = recordRequests({ response: { items: [], nextCursor: null } });
    await listAdminUsers(
      { ...allQuery, emailPrefix: '  Ada ', role: 'doctor', state: 'active', cursor: 'cur-1' },
      TOKEN,
    );
    expect(recorded).toEqual([
      get('/admin/users', 'emailPrefix=ada&role=doctor&state=active&limit=20&cursor=cur-1'),
    ]);
  });

  it('listAdminUsers forwards the abort signal', async () => {
    const recorded = recordRequests();
    await expect(listAdminUsers(allQuery, TOKEN, abortedSignal())).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('getAdminUser GETs the user', async () => {
    const recorded = recordRequests();
    await getAdminUser('usr-1', TOKEN);
    expect(recorded).toEqual([get('/admin/users/usr-1')]);
  });

  it('deactivateAdminUser POSTs the input to the deactivate route', async () => {
    const recorded = recordRequests();
    const input = { reason: 'Left the practice' } as unknown as DeactivateAdminUserInput;
    await deactivateAdminUser('usr-1', input, TOKEN);
    expect(recorded).toEqual([send('POST', '/admin/users/usr-1/deactivate', input)]);
  });

  it('reactivateAdminUser POSTs to the reactivate route', async () => {
    const recorded = recordRequests();
    await reactivateAdminUser('usr-1', TOKEN);
    expect(recorded).toEqual([send('POST', '/admin/users/usr-1/reactivate')]);
  });

  it('listAdminInvites sends the status, limit and cursor', async () => {
    const recorded = recordRequests({ response: { items: [], nextCursor: null } });
    await listAdminInvites({ status: 'pending', limit: 10 }, TOKEN);
    await listAdminInvites({ status: 'revoked', limit: 10, cursor: 'cur-1' }, TOKEN);
    expect(recorded).toEqual([
      get('/admin/invites', 'status=pending&limit=10'),
      get('/admin/invites', 'status=revoked&limit=10&cursor=cur-1'),
    ]);
  });

  it('sendAdminInvite POSTs the input', async () => {
    const recorded = recordRequests();
    const input = { email: 'admin@example.test' } as unknown as SendAdminInviteInput;
    await sendAdminInvite(input, TOKEN);
    expect(recorded).toEqual([send('POST', '/admin/invites', input)]);
  });

  it('revokeAdminInvite DELETEs the invite', async () => {
    const recorded = recordRequests({ response: { invite: {}, alreadyRevoked: false } });
    await revokeAdminInvite('inv-1', TOKEN);
    expect(recorded).toEqual([send('DELETE', '/admin/invites/inv-1')]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(
      () => deactivateAdminUser('usr-1', {} as DeactivateAdminUserInput, TOKEN),
      409,
      'LAST_ADMIN',
    );
  });
});

describe('audit-service', () => {
  it('listAuditEvents omits empty filters', async () => {
    const recorded = recordRequests({ response: { items: [], nextCursor: null } });
    await listAuditEvents({ entityType: '', actorUserId: '', from: '', to: '', cursor: null }, TOKEN);
    expect(recorded).toEqual([get('/admin/audit-events')]);
  });

  it('listAuditEvents sends every filter, in a fixed order', async () => {
    const recorded = recordRequests({ response: { items: [], nextCursor: null } });
    await listAuditEvents(
      {
        entityType: 'appointment',
        entityId: 'apt-1',
        actorUserId: 'usr-1',
        from: '2026-01-01',
        to: '2026-01-31',
        cursor: 'cur-1',
        limit: 50,
      },
      TOKEN,
    );
    expect(recorded).toEqual([
      get(
        '/admin/audit-events',
        'entityType=appointment&entityId=apt-1&actorUserId=usr-1&from=2026-01-01&to=2026-01-31&cursor=cur-1&limit=50',
      ),
    ]);
  });

  it('listAuditEvents drops entityId without entityType', async () => {
    const recorded = recordRequests({ response: { items: [], nextCursor: null } });
    await listAuditEvents({ entityId: 'apt-1' }, TOKEN);
    expect(recorded).toEqual([get('/admin/audit-events')]);
  });

  it('listAuditEvents forwards the abort signal', async () => {
    const recorded = recordRequests();
    await expect(listAuditEvents({}, TOKEN, abortedSignal())).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('listAccessLogs uses the same filters on /admin/access-logs', async () => {
    const recorded = recordRequests({ response: { items: [], nextCursor: null } });
    await listAccessLogs({ entityType: 'patient', entityId: 'pp-1', limit: 10 }, TOKEN);
    expect(recorded).toEqual([
      get('/admin/access-logs', 'entityType=patient&entityId=pp-1&limit=10'),
    ]);
  });

  it('listAccessLogs drops entityId without entityType', async () => {
    const recorded = recordRequests({ response: { items: [], nextCursor: null } });
    await listAccessLogs({ entityId: 'pp-1' }, TOKEN);
    expect(recorded).toEqual([get('/admin/access-logs')]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => listAuditEvents({}, TOKEN), 400, 'VALIDATION_ERROR');
  });
});
