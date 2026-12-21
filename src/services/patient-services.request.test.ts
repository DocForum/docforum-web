// Request tests for the patient services (issue #522). Each exported function
// is called against a recording MSW handler, and the test pins what it sends:
// method, path, query string, body and Authorization header. These describe
// what the code sends today; they do not assert core's documented contract.
import { describe, expect, it } from 'vitest';
import { abortedSignal, recordRequests } from '../test/record-requests';
import { ApiError } from './api-client';
import { bookFollowUp, listMyFollowUps } from './follow-ups-service';
import {
  acceptWaitlistOffer,
  declineWaitlistOffer,
  joinWaitlist,
  leaveWaitlist,
  listMyWaitlist,
  updateWaitlistEntry,
} from './waitlist-service';
import { getCalendarFeed, rotateCalendarToken } from './calendar-service';
import {
  addHealthEntry,
  listHealthEntries,
  removeHealthEntry,
  updateHealthEntry,
} from './health-profile-service';
import { issueLabOrder, issuePrescription, listActivePrescriptions } from './prescriptions-service';
import { getLabResult, getLabResultFile, listMyLabResults } from './lab-results-service';
import type {
  IssueLabOrderInput,
  IssuePrescriptionInput,
  JoinWaitlistInput,
  UpdateWaitlistInput,
} from '../types/models';
import type { Schemas } from '@docforum/api-client';

const TOKEN = 'test-token';
const AUTH = `Bearer ${TOKEN}`;

/** One `4xx` per service: the response becomes an `ApiError` with its status
 * and code, and is not retried. */
async function expectApiError(call: () => Promise<unknown>, status = 404, code = 'NOT_FOUND') {
  const recorded = recordRequests({ status, response: { message: 'nope', code } });
  const error = await call().catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status, code });
  expect(recorded).toHaveLength(1);
}

describe('follow-ups-service', () => {
  it('listMyFollowUps GETs /follow-ups/mine with no query by default', async () => {
    const recorded = recordRequests({ response: [] });
    await listMyFollowUps(TOKEN);
    expect(recorded).toEqual([
      { method: 'GET', path: '/follow-ups/mine', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('listMyFollowUps sends the status filter', async () => {
    const recorded = recordRequests({ response: [] });
    await listMyFollowUps(TOKEN, 'open');
    expect(recorded[0]).toMatchObject({ path: '/follow-ups/mine', query: 'status=open' });
  });

  it('listMyFollowUps forwards the abort signal', async () => {
    const recorded = recordRequests({ response: [] });
    await expect(listMyFollowUps(TOKEN, undefined, abortedSignal())).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('bookFollowUp POSTs the slot to the encoded follow-up id', async () => {
    const recorded = recordRequests();
    await bookFollowUp('fu 1/2', 'slot-1', TOKEN);
    expect(recorded).toEqual([
      {
        method: 'POST',
        path: '/follow-ups/fu%201%2F2/book',
        query: '',
        authorization: AUTH,
        body: { availabilitySlotId: 'slot-1' },
      },
    ]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => bookFollowUp('fu-1', 'slot-1', TOKEN), 409, 'SLOT_TAKEN');
  });
});

describe('waitlist-service', () => {
  it('listMyWaitlist GETs /patients/me/waitlist', async () => {
    const recorded = recordRequests({ response: { entries: [], serverNow: '2026-01-01T00:00:00Z' } });
    await listMyWaitlist(TOKEN);
    expect(recorded).toEqual([
      { method: 'GET', path: '/patients/me/waitlist', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('listMyWaitlist forwards the abort signal', async () => {
    const recorded = recordRequests();
    await expect(listMyWaitlist(TOKEN, abortedSignal())).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('joinWaitlist POSTs the input as the body', async () => {
    const recorded = recordRequests();
    const input = { doctorId: 'doc-1' } as unknown as JoinWaitlistInput;
    await joinWaitlist(input, TOKEN);
    expect(recorded).toEqual([
      { method: 'POST', path: '/patients/me/waitlist', query: '', authorization: AUTH, body: input },
    ]);
  });

  it('updateWaitlistEntry PATCHes the entry', async () => {
    const recorded = recordRequests();
    const input = { notes: 'mornings only' } as unknown as UpdateWaitlistInput;
    await updateWaitlistEntry('wl-1', input, TOKEN);
    expect(recorded).toEqual([
      { method: 'PATCH', path: '/patients/me/waitlist/wl-1', query: '', authorization: AUTH, body: input },
    ]);
  });

  it('leaveWaitlist DELETEs the entry', async () => {
    const recorded = recordRequests({ status: 204 });
    await leaveWaitlist('wl-1', TOKEN);
    expect(recorded).toEqual([
      { method: 'DELETE', path: '/patients/me/waitlist/wl-1', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('acceptWaitlistOffer POSTs to the offer accept route', async () => {
    const recorded = recordRequests();
    await acceptWaitlistOffer('off-1', TOKEN);
    expect(recorded).toEqual([
      { method: 'POST', path: '/waitlist/offers/off-1/accept', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('declineWaitlistOffer POSTs to the offer decline route', async () => {
    const recorded = recordRequests();
    await declineWaitlistOffer('off-1', TOKEN);
    expect(recorded).toEqual([
      { method: 'POST', path: '/waitlist/offers/off-1/decline', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => acceptWaitlistOffer('off-1', TOKEN), 409, 'OFFER_EXPIRED');
  });
});

describe('calendar-service', () => {
  it('getCalendarFeed GETs /doctor/calendar/feed', async () => {
    const recorded = recordRequests();
    await getCalendarFeed(TOKEN);
    expect(recorded).toEqual([
      { method: 'GET', path: '/doctor/calendar/feed', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('getCalendarFeed forwards the abort signal', async () => {
    const recorded = recordRequests();
    await expect(getCalendarFeed(TOKEN, abortedSignal())).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('rotateCalendarToken POSTs to /doctor/calendar/rotate', async () => {
    const recorded = recordRequests();
    await rotateCalendarToken(TOKEN);
    expect(recorded).toEqual([
      { method: 'POST', path: '/doctor/calendar/rotate', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => rotateCalendarToken(TOKEN), 403, 'FORBIDDEN');
  });
});

describe('health-profile-service', () => {
  it('listHealthEntries GETs the encoded profile and section', async () => {
    const recorded = recordRequests({ response: [] });
    await listHealthEntries('pp 1', 'allergies' as Schemas['HealthSectionKey'], TOKEN);
    expect(recorded).toEqual([
      { method: 'GET', path: '/patients/pp%201/health/allergies', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('listHealthEntries forwards the abort signal', async () => {
    const recorded = recordRequests({ response: [] });
    await expect(
      listHealthEntries('pp-1', 'allergies' as Schemas['HealthSectionKey'], TOKEN, abortedSignal()),
    ).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('addHealthEntry POSTs the input to the profile', async () => {
    const recorded = recordRequests();
    const input = { section: 'allergies', title: 'Peanuts' } as unknown as Schemas['HealthEntryInput'];
    await addHealthEntry('pp-1', input, TOKEN);
    expect(recorded).toEqual([
      { method: 'POST', path: '/patients/pp-1/health', query: '', authorization: AUTH, body: input },
    ]);
  });

  it('updateHealthEntry PATCHes the entry', async () => {
    const recorded = recordRequests();
    const input = { title: 'Tree nuts' } as unknown as Schemas['HealthEntryUpdate'];
    await updateHealthEntry('pp-1', 'he-1', input, TOKEN);
    expect(recorded).toEqual([
      { method: 'PATCH', path: '/patients/pp-1/health/he-1', query: '', authorization: AUTH, body: input },
    ]);
  });

  it('removeHealthEntry DELETEs the entry', async () => {
    const recorded = recordRequests({ status: 204 });
    await removeHealthEntry('pp-1', 'he-1', TOKEN);
    expect(recorded).toEqual([
      { method: 'DELETE', path: '/patients/pp-1/health/he-1', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => removeHealthEntry('pp-1', 'he-1', TOKEN));
  });
});

describe('prescriptions-service', () => {
  it('listActivePrescriptions GETs the profile with status=active', async () => {
    const recorded = recordRequests({ response: [] });
    await listActivePrescriptions('pp-1', TOKEN);
    expect(recorded).toEqual([
      {
        method: 'GET',
        path: '/patients/pp-1/prescriptions',
        query: 'status=active',
        authorization: AUTH,
        body: undefined,
      },
    ]);
  });

  it('issuePrescription POSTs the input to the encoded consultation', async () => {
    const recorded = recordRequests();
    const input = { items: [{ medication: 'Amoxicillin' }] } as unknown as IssuePrescriptionInput;
    await issuePrescription('con 1', input, TOKEN);
    expect(recorded).toEqual([
      {
        method: 'POST',
        path: '/orders/consultations/con%201/prescriptions',
        query: '',
        authorization: AUTH,
        body: input,
      },
    ]);
  });

  it('issueLabOrder POSTs the input to the encoded consultation', async () => {
    const recorded = recordRequests();
    const input = { tests: [{ code: 'CBC' }] } as unknown as IssueLabOrderInput;
    await issueLabOrder('con-1', input, TOKEN);
    expect(recorded).toEqual([
      {
        method: 'POST',
        path: '/orders/consultations/con-1/lab-orders',
        query: '',
        authorization: AUTH,
        body: input,
      },
    ]);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => listActivePrescriptions('pp-1', TOKEN), 403, 'FORBIDDEN');
  });
});

describe('lab-results-service', () => {
  it('listMyLabResults GETs /patients/me/lab-results', async () => {
    const recorded = recordRequests({ response: [] });
    await listMyLabResults(TOKEN);
    expect(recorded).toEqual([
      { method: 'GET', path: '/patients/me/lab-results', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('listMyLabResults forwards the abort signal', async () => {
    const recorded = recordRequests({ response: [] });
    await expect(listMyLabResults(TOKEN, abortedSignal())).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('getLabResult GETs the result', async () => {
    const recorded = recordRequests();
    await getLabResult('lr-1', TOKEN);
    expect(recorded).toEqual([
      { method: 'GET', path: '/lab-results/lr-1', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('getLabResultFile GETs the given content path with the token', async () => {
    const recorded = recordRequests();
    await getLabResultFile('/lab-results/lr-1/files/f-1', TOKEN);
    expect(recorded).toEqual([
      { method: 'GET', path: '/lab-results/lr-1/files/f-1', query: '', authorization: AUTH, body: undefined },
    ]);
  });

  it('getLabResultFile forwards the abort signal', async () => {
    const recorded = recordRequests();
    await expect(getLabResultFile('/lab-results/lr-1/files/f-1', TOKEN, abortedSignal())).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  it('maps a 4xx to an ApiError', async () => {
    await expectApiError(() => getLabResult('lr-1', TOKEN));
  });
});
