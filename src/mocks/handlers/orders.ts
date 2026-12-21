import { http } from 'msw';
import { db } from '../db';
import { badRequest, conflict, notFound, paramId, respond } from '../helpers';
import type { PatientOrder } from '../../types/models';

export const orderHandlers = [
  // Every fulfilment record for a patient's order (issue #485). Records are
  // derived from the order's item rows so a split order shows one group per
  // receiving facility. Zero records means the order is not routed yet.
  http.get(
    '*/pharmacy-orders/orders/:orderId/fulfillments',
    respond('json', ({ params, request }) => {
      const orderId = paramId(params, 'orderId');
      const order =
        db.orders.find((candidate) => candidate.id === orderId) ??
        db.patientOrders.find((candidate) => candidate.id === orderId);
      if (!order) return notFound('order');
      const orderType = new URL(request.url).searchParams.get('orderType');
      if (!orderType || orderType !== order.orderType) {
        return badRequest('orderType must match the order');
      }

      const groups = new Map<
        string,
        {
          facilityId: string;
          facilityName: string;
          routedAt: string;
          items: Array<{ orderItemId: string; name: string; status: string }>;
        }
      >();

      for (const item of order.items ?? []) {
        const facilityId =
          item.routedToFacilityId ??
          item.dispensedByFacilityId ??
          order.selectedFacility?.id ??
          order.facilityId ??
          null;
        if (!facilityId) continue;
        const facilityName =
          item.routedToFacilityName ??
          item.dispensedByFacilityName ??
          order.selectedFacility?.name ??
          order.facilityName ??
          facilityId;
        const group = groups.get(facilityId) ?? {
          facilityId,
          facilityName,
          routedAt: order.issuedAt,
          items: [],
        };
        group.items.push({ orderItemId: item.id, name: item.name, status: item.status });
        groups.set(facilityId, group);
      }

      if (groups.size === 0 && (order.selectedFacility || order.facilityId)) {
        const facilityId = order.selectedFacility?.id ?? order.facilityId!;
        groups.set(facilityId, {
          facilityId,
          facilityName: order.selectedFacility?.name ?? order.facilityName ?? facilityId,
          routedAt: order.issuedAt,
          items: [],
        });
      }

      const records = [...groups.values()].map((group) => ({
        id: `ful-${orderId}-${group.facilityId}`,
        ...group,
      }));
      return { records };
    }),
  ),

  // `patientProfileId` is the acting-profile scope (issue #295): the guardian
  // and a dependent have separate order lists. Omitted, it returns every
  // order, as before.
  http.get(
    '*/orders/mine',
    respond('list', ({ request }) => {
      const profileId = new URL(request.url).searchParams.get('patientProfileId');
      return profileId
        ? db.patientOrders.filter((order) => order.patientProfileId === profileId)
        : db.patientOrders;
    }),
  ),

  // Single-order detail for the patient order page (issue #61). Must stay
  // after `/orders/mine` above so `mine` isn't captured as an orderId.
  http.get(
    '*/orders/:orderId',
    respond('json', ({ params }) => {
      const order = db.patientOrders.find((o) => o.id === paramId(params, 'orderId'));
      return order ?? notFound('order');
    }),
  ),

  http.get(
    '*/orders/:orderId/qualified-facilities',
    respond('list', ({ params }) => {
      const orderId = paramId(params, 'orderId');
      const order = db.patientOrders.find((o) => o.id === orderId);
      if (!order) return notFound('order');
      return db.orderFacilities[orderId] ?? [];
    }),
  ),

  http.post(
    '*/pharmacy-orders/fulfillments',
    respond('json', async ({ request }) => {
      const body = (await request.json().catch(() => ({}))) as {
        orderType?: string;
        orderId?: string;
        facilityId?: string;
        orderItemIds?: string[];
      };
      const orderId = body.orderId ?? '';
      const order = db.patientOrders.find((o) => o.id === orderId);
      if (!order) return notFound('order');
      if (body.orderType !== 'prescription') return badRequest('orderType must be prescription');

      const facility = (db.orderFacilities[orderId] ?? []).find(
        (candidate) => candidate.id === body.facilityId,
      );
      if (!facility) return notFound('qualified facility');

      if (body.orderItemIds?.length) {
        const itemIds = new Set(order.items?.map((item) => item.id) ?? []);
        if (body.orderItemIds.some((itemId) => !itemIds.has(itemId))) {
          return badRequest('one or more items are not in this order');
        }
        if (order.items?.some((item) =>
          body.orderItemIds?.includes(item.id) &&
          item.status === 'dispensed_elsewhere'
        )) {
          return conflict('one or more items were already dispensed elsewhere');
        }
      }

      const updated: PatientOrder = {
        ...order,
        selectedFacility: {
          id: facility.id,
          name: facility.name,
          type: facility.type,
          isOpen: facility.isOpen,
        },
        items: order.items?.map((item) =>
          !body.orderItemIds || body.orderItemIds.includes(item.id)
            ? {
                ...item,
                routedToFacilityId: facility.id,
                routedToFacilityName: facility.name,
              }
            : item,
        ),
      };
      db.patientOrders = db.patientOrders.map((candidate) =>
        candidate.id === updated.id ? updated : candidate,
      );
      return updated;
    }),
  ),
];
