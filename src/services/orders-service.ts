// Order calls to docforum-core — assumed contract against issues #5 and #71.
// Issue #5: orders list + facility selection (docforum-core/issues/9–16).
// Issue #71: verifiable order tokens, PRD §8.1.6.
// Issue #35: patient confirm receipt / report problem.
// Endpoints and response shapes are provisional; see
// ARCHITECTURE_ESSENTIALS.md "Known assumptions".
import { apiFetch } from './api-client';
import type {
  ConfirmReceiptInput,
  ConfirmReceiptResponse,
  FacilityWithDistance,
  Order,
  OrderFulfillmentProgress,
  OrderFulfillmentRecords,
  PatientOrder,
  QualifiedOrderFacility,
  ReportProblemInput,
  ReportProblemResponse,
  RouteRemainingItemsInput,
  SelectOrderFacilityInput,
} from '../types/models';

/** `patientProfileId` scopes the list to the profile the patient is acting
 * for (issue #295) — without it a guardian sees their dependents' orders mixed
 * into their own. It is an assumed query parameter until docforum-core adds
 * an explicit acting-profile contract. */
export function listMyOrders(
  accessToken: string,
  signal?: AbortSignal,
  patientProfileId?: string,
): Promise<PatientOrder[]> {
  const query = patientProfileId ? `?patientProfileId=${encodeURIComponent(patientProfileId)}` : '';
  return apiFetch<PatientOrder[]>(`/orders/mine${query}`, { accessToken, signal });
}

/**
 * One order for the patient order detail page (issue #61). The detail
 * endpoint is assumed alongside #5's list contract — same `404`-for-
 * not-found/not-yours shape as `GET /orders/:orderId/qualified-facilities`
 * below. See ARCHITECTURE_ESSENTIALS.md "Known assumptions — Patient order
 * detail & payment panel (issue #61)".
 */
export function getPatientOrder(orderId: string, accessToken: string): Promise<PatientOrder> {
  return apiFetch<PatientOrder>(`/orders/${encodeURIComponent(orderId)}`, { accessToken });
}

/** Fetch the full order detail, including the signed token and status.
 * The token is null when the order is superseded or expired — the
 * caller must not render a QR code in those states. */
export function getOrder(id: string, accessToken: string): Promise<Order> {
  return apiFetch<Order>(`/orders/${encodeURIComponent(id)}`, { accessToken });
}

export function listQualifiedFacilities(
  orderId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<QualifiedOrderFacility[]> {
  return apiFetch<QualifiedOrderFacility[]>(`/orders/${orderId}/qualified-facilities`, {
    accessToken,
    signal,
  });
}

export function selectFulfillingFacility(
  orderId: string,
  input: SelectOrderFacilityInput,
  accessToken: string,
): Promise<PatientOrder> {
  return apiFetch<unknown>('/pharmacy-orders/fulfillments', {
    method: 'POST',
    body: { orderType: 'prescription', orderId, facilityId: input.facilityId },
    accessToken,
  }).then(() => getPatientOrder(orderId, accessToken));
}

/** Patient confirms receipt of a fulfilled order (issue #35). */
export function confirmReceipt(
  input: ConfirmReceiptInput,
  accessToken: string,
): Promise<ConfirmReceiptResponse> {
  return apiFetch<ConfirmReceiptResponse>('/orders/confirm-receipt', {
    method: 'POST',
    body: input,
    accessToken,
  });
}

/** Patient reports a problem with a fulfilled order (issue #35). */
export function reportProblem(
  input: ReportProblemInput,
  accessToken: string,
): Promise<ReportProblemResponse> {
  return apiFetch<ReportProblemResponse>('/orders/report-problem', {
    method: 'POST',
    body: input,
    accessToken,
  });
}

/**
 * Every fulfilment record for a patient's order (#485), so a split order shows
 * which facility each item went to. ASSUMED extra fields beyond `{ records }`;
 * see docs.d/485-order-fulfilments.md. Owned by the patient session (no
 * patientProfileId is sent, so the section is hidden for dependents).
 */
export function listOrderFulfillments(
  orderId: string,
  orderType: PatientOrder['orderType'],
  accessToken: string,
  signal?: AbortSignal,
): Promise<OrderFulfillmentRecords> {
  const query = new URLSearchParams({ orderType });
  return apiFetch<OrderFulfillmentRecords>(
    `/pharmacy-orders/orders/${encodeURIComponent(orderId)}/fulfillments?${query.toString()}`,
    { accessToken, signal },
  );
}

/**
 * Item-level fulfilment progress for one order version (#262). `orderType`
 * is the order's own `prescription` / `lab_order` value; see
 * docs.d/262-order-fulfilment-progress.md for the assumed parameter values.
 */
export function getOrderFulfillmentProgress(
  orderId: string,
  orderType: PatientOrder['orderType'],
  accessToken: string,
  signal?: AbortSignal,
): Promise<OrderFulfillmentProgress> {
  const query = new URLSearchParams({ orderType });
  return apiFetch<OrderFulfillmentProgress>(
    `/pharmacy-orders/orders/${encodeURIComponent(orderId)}/fulfillment-status?${query.toString()}`,
    { accessToken, signal },
  );
}

/**
 * Facilities qualified to dispense the given outstanding items only
 * (issue #54). `itemIds` are the remaining items, not the whole order.
 */
export function getEligibleFacilitiesForRemainingItems(
  orderId: string,
  itemIds: string[],
  accessToken: string,
): Promise<FacilityWithDistance[]> {
  const query = new URLSearchParams({ itemIds: itemIds.join(',') });
  return apiFetch<FacilityWithDistance[]>(
    `/orders/${orderId}/remaining-items/facilities?${query.toString()}`,
    { accessToken },
  );
}

/** Routes the remaining quantities to a second facility (issue #54). */
export function routeRemainingItems(
  orderId: string,
  input: RouteRemainingItemsInput,
  accessToken: string,
): Promise<PatientOrder> {
  return apiFetch<unknown>('/pharmacy-orders/fulfillments', {
    method: 'POST',
    body: { orderType: 'prescription', orderId, facilityId: input.facilityId, orderItemIds: input.itemIds },
    accessToken,
  }).then(() => getPatientOrder(orderId, accessToken));
}
