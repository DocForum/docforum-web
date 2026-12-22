import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { axe } from 'jest-axe';
import { fireEvent, renderWithProviders, screen, server, waitFor } from '../../../test/render';
import { LabOrderForm, OrderErrorAlert, PrescriptionForm } from './OrderForms';
import { paths } from '../../../routes/paths';
import type {
  EligibleFacility,
  IssuedLabOrder,
  IssuedPrescription,
  PaymentIntent,
} from '../../../types/models';

const CONSULTATION_ID = 'con-order-forms-1';

const PHARMACIES: EligibleFacility[] = [
  {
    id: 'fac-pharmacy-1',
    userId: 'usr-pharmacy-1',
    name: 'Demo Pharmacy (fake)',
    type: 'pharmacy',
    distanceKm: 1.2,
    priceOnRequest: false,
    price: null,
  },
  {
    id: 'fac-pharmacy-2',
    userId: 'usr-pharmacy-2',
    name: 'Quote Pharmacy (fake)',
    type: 'pharmacy',
    distanceKm: 3.4,
    priceOnRequest: true,
    price: null,
  },
];

const LABS: EligibleFacility[] = [
  {
    id: 'fac-lab-1',
    userId: 'usr-lab-1',
    name: 'Demo Diagnostics Lab (fake)',
    type: 'lab',
    distanceKm: 2.0,
    priceOnRequest: false,
    price: null,
  },
  {
    id: 'fac-lab-2',
    userId: 'usr-lab-2',
    name: 'Quote Lab (fake)',
    type: 'lab',
    distanceKm: 5.0,
    priceOnRequest: true,
    price: null,
  },
];

function makePaymentIntent(
  orderType: 'prescription' | 'lab_order',
  orderId: string,
  facilityId: string,
  amountStroops: string,
): PaymentIntent {
  return {
    id: `pi-${orderId}`,
    orderType,
    orderId,
    status: 'created',
    patientProfileId: 'prf-patient-1',
    facilityId,
    amountStroops,
    escrowId: null,
    stellarTxHash: null,
    sorobanContractId: null,
    createdAt: '2026-11-20T09:05:00.000Z',
    updatedAt: '2026-11-20T09:05:00.000Z',
  };
}

function makeIssuedPrescription(
  overrides: Partial<IssuedPrescription> = {},
): IssuedPrescription {
  const id = overrides.id ?? 'rx-1';
  const facilityProfileId = overrides.facilityProfileId ?? PHARMACIES[0].id;
  const amountStroops = overrides.amountStroops ?? '25000000';
  return {
    id,
    consultationId: CONSULTATION_ID,
    patientProfileId: 'prf-patient-1',
    prescribingDoctorId: 'doc-1',
    facilityProfileId,
    amountStroops,
    status: 'issued',
    supersedesPrescriptionId: null,
    createdAt: '2026-11-20T09:05:00.000Z',
    items: [
      {
        id: `rxi-${id}-1`,
        prescriptionId: id,
        drugName: 'Amoxicillin (fake)',
        dosage: '500 mg',
        frequency: 'every 8 hours',
        duration: '5 days',
      },
    ],
    paymentIntent: makePaymentIntent('prescription', id, facilityProfileId, amountStroops),
    ...overrides,
  };
}

function makeIssuedLabOrder(overrides: Partial<IssuedLabOrder> = {}): IssuedLabOrder {
  const id = overrides.id ?? 'lab-1';
  const facilityProfileId = overrides.facilityProfileId ?? LABS[0].id;
  const amountStroops = overrides.amountStroops ?? '15000000';
  return {
    id,
    consultationId: CONSULTATION_ID,
    patientProfileId: 'prf-patient-1',
    orderingDoctorId: 'doc-1',
    facilityProfileId,
    amountStroops,
    testType: 'Full blood count',
    urgency: 'routine',
    notes: null,
    status: 'issued',
    supersedesLabOrderId: null,
    createdAt: '2026-11-20T09:06:00.000Z',
    expiresAt: null,
    paymentIntent: makePaymentIntent('lab_order', id, facilityProfileId, amountStroops),
    ...overrides,
  };
}

function serveFacilities(options: { pharmacies?: EligibleFacility[]; labs?: EligibleFacility[] } = {}) {
  const pharmacies = options.pharmacies ?? PHARMACIES;
  const labs = options.labs ?? LABS;
  server.use(
    http.get('*/facilities/eligible', ({ request }) => {
      const type = new URL(request.url).searchParams.get('type');
      if (type === 'pharmacy') return HttpResponse.json(pharmacies);
      if (type === 'lab') return HttpResponse.json(labs);
      return HttpResponse.json([]);
    }),
  );
}

async function renderPrescriptionForm(onIssued = vi.fn()) {
  const result = renderWithProviders(
    <PrescriptionForm consultationId={CONSULTATION_ID} onIssued={onIssued} />,
    { role: 'doctor' },
  );
  const pharmacySelect = screen.getByRole('combobox', { name: /dispensing pharmacy/i });
  await waitFor(() => expect(pharmacySelect).toBeEnabled());
  return { ...result, onIssued, pharmacySelect };
}

async function renderLabOrderForm(onIssued = vi.fn()) {
  const result = renderWithProviders(
    <LabOrderForm consultationId={CONSULTATION_ID} onIssued={onIssued} />,
    { role: 'doctor' },
  );
  const labSelect = screen.getByRole('combobox', { name: /fulfilling lab/i });
  await waitFor(() => expect(labSelect).toBeEnabled());
  return { ...result, onIssued, labSelect };
}

async function fillMedicationRow(
  user: ReturnType<typeof userEvent.setup>,
  index: number,
  values: { drugName: string; dosage: string; frequency: string; duration: string },
) {
  const names = screen.getAllByRole('textbox', { name: /^medication$/i });
  const doses = screen.getAllByRole('textbox', { name: /^dose$/i });
  const frequencies = screen.getAllByRole('textbox', { name: /^frequency$/i });
  const durations = screen.getAllByRole('textbox', { name: /^duration$/i });

  await user.type(names[index], values.drugName);
  await user.type(doses[index], values.dosage);
  await user.type(frequencies[index], values.frequency);
  await user.type(durations[index], values.duration);
}

describe('PrescriptionForm', () => {
  it('loads pharmacy options including price-on-request labels and supports empty/error states', async () => {
    serveFacilities();
    await renderPrescriptionForm();

    expect(screen.getByRole('option', { name: 'Demo Pharmacy (fake)' })).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Quote Pharmacy (fake) — price on request' }),
    ).toBeInTheDocument();
  });

  it('shows a loading option while eligible pharmacies are being fetched', async () => {
    let resolveFacilities!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      resolveFacilities = resolve;
    });
    server.use(http.get('*/facilities/eligible', () => pending));
    renderWithProviders(<PrescriptionForm consultationId={CONSULTATION_ID} onIssued={vi.fn()} />, {
      role: 'doctor',
    });

    const select = screen.getByRole('combobox', { name: /dispensing pharmacy/i });
    expect(select).toBeDisabled();
    expect(screen.getByRole('option', { name: /loading pharmacy options/i })).toBeInTheDocument();

    // Settle the deferred request so apiFetch's GET deduplication map is cleared.
    resolveFacilities(HttpResponse.json(PHARMACIES));
    await waitFor(() => expect(select).toBeEnabled());
  });

  it('shows empty and error hints when no pharmacies are available or loading fails', async () => {
    serveFacilities({ pharmacies: [] });
    const { unmount } = await renderPrescriptionForm();

    expect(
      screen.getByText(/no pharmacy facility is qualified for this order kind yet/i),
    ).toBeInTheDocument();
    unmount();

    server.use(
      http.get('*/facilities/eligible', () =>
        HttpResponse.json({ message: 'Upstream unavailable' }, { status: 503 }),
      ),
    );
    renderWithProviders(<PrescriptionForm consultationId={CONSULTATION_ID} onIssued={vi.fn()} />, {
      role: 'doctor',
    });

    // GET 503 goes through apiFetch retry backoff before settling.
    expect(
      await screen.findByRole('status', {}, { timeout: 5000 }),
    ).toHaveTextContent(/couldn’t load qualified pharmacy facilities/i);
  });

  it('adds and removes medication rows while keeping at least one row', async () => {
    serveFacilities();
    const user = userEvent.setup();
    await renderPrescriptionForm();

    expect(screen.getAllByRole('textbox', { name: /^medication$/i })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /remove medication 1/i })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /add another medication/i }));
    expect(screen.getAllByRole('textbox', { name: /^medication$/i })).toHaveLength(2);
    expect(screen.getByRole('button', { name: /remove medication 1/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /remove medication 2/i })).toBeEnabled();

    await fillMedicationRow(user, 0, {
      drugName: 'Amoxicillin (fake)',
      dosage: '500 mg',
      frequency: 'every 8 hours',
      duration: '5 days',
    });
    await fillMedicationRow(user, 1, {
      drugName: 'Ibuprofen (fake)',
      dosage: '400 mg',
      frequency: 'every 6 hours',
      duration: '3 days',
    });

    await user.click(screen.getByRole('button', { name: /remove medication 1/i }));

    const remaining = screen.getAllByRole('textbox', { name: /^medication$/i });
    expect(remaining).toHaveLength(1);
    expect(remaining[0]).toHaveValue('Ibuprofen (fake)');
    expect(screen.getByRole('button', { name: /remove medication 1/i })).toBeDisabled();
  });

  it('validates pharmacy selection, required medication fields, 200-character limit and pricing', async () => {
    serveFacilities();
    let postCalls = 0;
    server.use(
      http.post('*/orders/consultations/:consultationId/prescriptions', () => {
        postCalls += 1;
        return HttpResponse.json(makeIssuedPrescription(), { status: 201 });
      }),
    );

    const user = userEvent.setup();
    const { pharmacySelect } = await renderPrescriptionForm();

    // 1. Missing pharmacy
    await user.click(screen.getByRole('button', { name: /issue prescription/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /choose the pharmacy that should dispense this prescription/i,
    );

    // 2. Incomplete medication row
    await user.selectOptions(pharmacySelect, PHARMACIES[0].id);
    await user.type(screen.getByRole('textbox', { name: /^medication$/i }), 'Amoxicillin (fake)');
    await user.click(screen.getByRole('button', { name: /issue prescription/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Every medication needs a name, dose, frequency and duration.',
    );

    // 3. 200-character limit (HTML maxLength plus JS guard when bypassed)
    const medInput = screen.getByRole('textbox', { name: /^medication$/i });
    expect(medInput).toHaveAttribute('maxlength', '200');
    fireEvent.change(medInput, { target: { value: 'A'.repeat(201) } });
    await user.type(screen.getByRole('textbox', { name: /^dose$/i }), '500 mg');
    await user.type(screen.getByRole('textbox', { name: /^frequency$/i }), 'every 8 hours');
    await user.type(screen.getByRole('textbox', { name: /^duration$/i }), '5 days');
    await user.click(screen.getByRole('button', { name: /issue prescription/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Medication fields are at most 200 characters each.',
    );

    // 4. Invalid manual XLM amount
    fireEvent.change(medInput, { target: { value: 'Amoxicillin (fake)' } });
    await user.type(screen.getByRole('textbox', { name: /price \(xlm\)/i }), '1.12345678');
    await user.click(screen.getByRole('button', { name: /issue prescription/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /enter a positive amount in xlm with at most 7 decimal places/i,
    );

    // 5. Missing catalog item code
    await user.click(screen.getByRole('radio', { name: /facility price list/i }));
    await user.click(screen.getByRole('button', { name: /issue prescription/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /enter the facility’s catalog item code/i,
    );

    expect(postCalls).toBe(0);
  });

  it('sends only amountStroops (BigInt stroops) in manual mode, never catalogItemCode', async () => {
    serveFacilities();
    let capturedBody: Record<string, unknown> | null = null;
    const issued = makeIssuedPrescription({ amountStroops: '123456789' });
    server.use(
      http.post('*/orders/consultations/:consultationId/prescriptions', async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(issued, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    const { onIssued, pharmacySelect } = await renderPrescriptionForm();

    await user.selectOptions(pharmacySelect, PHARMACIES[0].id);
    await fillMedicationRow(user, 0, {
      drugName: '  Amoxicillin (fake)  ',
      dosage: ' 500 mg ',
      frequency: ' every 8 hours ',
      duration: ' 5 days ',
    });

    // Populate catalog mode first, then switch back to manual to verify exclusivity.
    await user.click(screen.getByRole('radio', { name: /facility price list/i }));
    await user.type(screen.getByRole('textbox', { name: /catalog item code/i }), 'amox-500-cap');
    await user.click(screen.getByRole('radio', { name: /manual price/i }));
    await user.type(screen.getByRole('textbox', { name: /price \(xlm\)/i }), '12.3456789');

    await user.click(screen.getByRole('button', { name: /issue prescription/i }));

    await waitFor(() => expect(onIssued).toHaveBeenCalledWith(issued));
    expect(capturedBody).toEqual({
      facilityProfileId: PHARMACIES[0].id,
      items: [
        {
          drugName: 'Amoxicillin (fake)',
          dosage: '500 mg',
          frequency: 'every 8 hours',
          duration: '5 days',
        },
      ],
      amountStroops: '123456789',
    });
    expect(capturedBody).not.toHaveProperty('catalogItemCode');
    expect(screen.getByRole('textbox', { name: /^medication$/i })).toHaveValue('');
    expect(screen.getByRole('textbox', { name: /price \(xlm\)/i })).toHaveValue('');
  });

  it('sends only catalogItemCode in catalog mode, never amountStroops', async () => {
    serveFacilities();
    let capturedBody: Record<string, unknown> | null = null;
    const issued = makeIssuedPrescription({ amountStroops: '15000000' });
    server.use(
      http.post('*/orders/consultations/:consultationId/prescriptions', async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(issued, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    const { onIssued, pharmacySelect } = await renderPrescriptionForm();

    await user.selectOptions(pharmacySelect, PHARMACIES[0].id);
    await fillMedicationRow(user, 0, {
      drugName: 'Amoxicillin (fake)',
      dosage: '500 mg',
      frequency: 'every 8 hours',
      duration: '5 days',
    });

    // Populate manual price first, then switch to catalog mode to verify exclusivity.
    await user.type(screen.getByRole('textbox', { name: /price \(xlm\)/i }), '9.99');
    await user.click(screen.getByRole('radio', { name: /facility price list/i }));
    await user.type(screen.getByRole('textbox', { name: /catalog item code/i }), ' amox-500-cap ');

    await user.click(screen.getByRole('button', { name: /issue prescription/i }));

    await waitFor(() => expect(onIssued).toHaveBeenCalledWith(issued));
    expect(capturedBody).toEqual({
      facilityProfileId: PHARMACIES[0].id,
      items: [
        {
          drugName: 'Amoxicillin (fake)',
          dosage: '500 mg',
          frequency: 'every 8 hours',
          duration: '5 days',
        },
      ],
      catalogItemCode: 'amox-500-cap',
    });
    expect(capturedBody).not.toHaveProperty('amountStroops');
    expect(screen.getByRole('textbox', { name: /catalog item code/i })).toHaveValue('');
  });

  it('renders 422 PRICE_ON_REQUEST errors from the server', async () => {
    serveFacilities();
    server.use(
      http.post('*/orders/consultations/:consultationId/prescriptions', () =>
        HttpResponse.json(
          { code: 'PRICE_ON_REQUEST', message: 'No published price for custom-item.' },
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    const { onIssued, pharmacySelect } = await renderPrescriptionForm();

    await user.selectOptions(pharmacySelect, PHARMACIES[1].id);
    await fillMedicationRow(user, 0, {
      drugName: 'Amoxicillin (fake)',
      dosage: '500 mg',
      frequency: 'every 8 hours',
      duration: '5 days',
    });
    await user.click(screen.getByRole('radio', { name: /facility price list/i }));
    await user.type(screen.getByRole('textbox', { name: /catalog item code/i }), 'custom-item');

    await user.click(screen.getByRole('button', { name: /issue prescription/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No published price for custom-item.',
    );
    expect(onIssued).not.toHaveBeenCalled();
  });

  it('renders generic 500 server errors without calling onIssued', async () => {
    serveFacilities();
    server.use(
      http.post('*/orders/consultations/:consultationId/prescriptions', () =>
        HttpResponse.json({ message: 'Internal server error' }, { status: 500 }),
      ),
    );

    const user = userEvent.setup();
    const { onIssued, pharmacySelect } = await renderPrescriptionForm();

    await user.selectOptions(pharmacySelect, PHARMACIES[0].id);
    await fillMedicationRow(user, 0, {
      drugName: 'Amoxicillin (fake)',
      dosage: '500 mg',
      frequency: 'every 8 hours',
      duration: '5 days',
    });
    await user.type(screen.getByRole('textbox', { name: /price \(xlm\)/i }), '2.5');

    await user.click(screen.getByRole('button', { name: /issue prescription/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error');
    expect(onIssued).not.toHaveBeenCalled();
  });

  it('renders the unverified-doctor gate with a link to verification on 403', async () => {
    serveFacilities();
    server.use(
      http.post('*/orders/consultations/:consultationId/prescriptions', () =>
        HttpResponse.json(
          { message: 'A verified doctor profile is required to issue orders.' },
          { status: 403 },
        ),
      ),
    );

    const user = userEvent.setup();
    const { onIssued, pharmacySelect } = await renderPrescriptionForm();

    await user.selectOptions(pharmacySelect, PHARMACIES[0].id);
    await fillMedicationRow(user, 0, {
      drugName: 'Amoxicillin (fake)',
      dosage: '500 mg',
      frequency: 'every 8 hours',
      duration: '5 days',
    });
    await user.type(screen.getByRole('textbox', { name: /price \(xlm\)/i }), '2.5');

    await user.click(screen.getByRole('button', { name: /issue prescription/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Orders need a verified doctor profile');
    expect(alert).toHaveTextContent(/isn’t verified to prescribe yet/i);
    expect(
      screen.getByRole('link', { name: /check verification status/i }),
    ).toHaveAttribute('href', paths.doctor.verification);
    expect(onIssued).not.toHaveBeenCalled();
  });

  it('has no axe accessibility violations', async () => {
    serveFacilities();
    const { container } = await renderPrescriptionForm();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('LabOrderForm', () => {
  it('adds and removes test rows and updates submit button label for multiple tests', async () => {
    serveFacilities();
    const user = userEvent.setup();
    await renderLabOrderForm();

    expect(screen.getByRole('button', { name: /remove test 1/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^issue lab order$/i })).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: /^test 1$/i }), 'Full blood count');
    await user.click(screen.getByRole('button', { name: /add another test/i }));
    await user.type(screen.getByRole('textbox', { name: /^test 2$/i }), 'Lipid panel');

    expect(screen.getByRole('button', { name: /^issue lab orders$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /remove test 1/i })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /remove test 1/i }));
    expect(screen.getByRole('textbox', { name: /^test 1$/i })).toHaveValue('Lipid panel');
    expect(screen.getByRole('button', { name: /remove test 1/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^issue lab order$/i })).toBeInTheDocument();
  });

  it('validates lab selection, required tests, 200-character limit and pricing', async () => {
    serveFacilities();
    let postCalls = 0;
    server.use(
      http.post('*/orders/consultations/:consultationId/lab-orders', () => {
        postCalls += 1;
        return HttpResponse.json(makeIssuedLabOrder(), { status: 201 });
      }),
    );

    const user = userEvent.setup();
    const { labSelect } = await renderLabOrderForm();

    // 1. Missing lab
    await user.click(screen.getByRole('button', { name: /^issue lab order$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /choose the lab that should run these tests/i,
    );

    // 2. Missing test name
    await user.selectOptions(labSelect, LABS[0].id);
    await user.click(screen.getByRole('button', { name: /^issue lab order$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Add at least one test.');

    // 3. 200-character limit
    const testInput = screen.getByRole('textbox', { name: /^test 1$/i });
    expect(testInput).toHaveAttribute('maxlength', '200');
    fireEvent.change(testInput, { target: { value: 'T'.repeat(201) } });
    await user.click(screen.getByRole('button', { name: /^issue lab order$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Test names are at most 200 characters.',
    );

    // 4. Invalid manual price
    fireEvent.change(testInput, { target: { value: 'Full blood count' } });
    await user.type(screen.getByRole('textbox', { name: /price \(xlm\)/i }), '0');
    await user.click(screen.getByRole('button', { name: /^issue lab order$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /enter a positive amount in xlm with at most 7 decimal places/i,
    );

    expect(postCalls).toBe(0);
  });

  it('submits one request per test with amountStroops, urgency and optional notes', async () => {
    serveFacilities();
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post('*/orders/consultations/:consultationId/lab-orders', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        bodies.push(body);
        return HttpResponse.json(
          makeIssuedLabOrder({
            id: `lab-${bodies.length}`,
            testType: String(body.testType),
            amountStroops: String(body.amountStroops),
          }),
          { status: 201 },
        );
      }),
    );

    const user = userEvent.setup();
    const { onIssued, labSelect } = await renderLabOrderForm();

    await user.selectOptions(labSelect, LABS[0].id);
    await user.type(screen.getByRole('textbox', { name: /^test 1$/i }), '  Full blood count  ');
    await user.click(screen.getByRole('button', { name: /add another test/i }));
    await user.type(screen.getByRole('textbox', { name: /^test 2$/i }), 'Lipid panel');
    await user.selectOptions(screen.getByRole('combobox', { name: /urgency/i }), 'urgent');
    await user.type(
      screen.getByRole('textbox', { name: /instructions for the lab/i }),
      '  Fasting sample preferred  ',
    );
    await user.type(screen.getByRole('textbox', { name: /price \(xlm\)/i }), '0.0000001');

    await user.click(screen.getByRole('button', { name: /^issue lab orders$/i }));

    await waitFor(() => expect(onIssued).toHaveBeenCalledTimes(2));
    expect(bodies).toEqual([
      {
        facilityProfileId: LABS[0].id,
        testType: 'Full blood count',
        urgency: 'urgent',
        notes: 'Fasting sample preferred',
        amountStroops: '1',
      },
      {
        facilityProfileId: LABS[0].id,
        testType: 'Lipid panel',
        urgency: 'urgent',
        notes: 'Fasting sample preferred',
        amountStroops: '1',
      },
    ]);
    for (const body of bodies) {
      expect(body).not.toHaveProperty('catalogItemCode');
    }
    expect(screen.getByRole('textbox', { name: /^test 1$/i })).toHaveValue('');
    expect(screen.getByRole('textbox', { name: /instructions for the lab/i })).toHaveValue('');
    expect(screen.getByRole('textbox', { name: /price \(xlm\)/i })).toHaveValue('');
  });

  it('sends only catalogItemCode in catalog mode and omits blank notes', async () => {
    serveFacilities();
    let capturedBody: Record<string, unknown> | null = null;
    const issued = makeIssuedLabOrder({ amountStroops: '25000000' });
    server.use(
      http.post('*/orders/consultations/:consultationId/lab-orders', async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(issued, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    const { onIssued, labSelect } = await renderLabOrderForm();

    await user.selectOptions(labSelect, LABS[0].id);
    await user.type(screen.getByRole('textbox', { name: /^test 1$/i }), 'Full blood count');
    await user.type(screen.getByRole('textbox', { name: /price \(xlm\)/i }), '4.5');
    await user.click(screen.getByRole('radio', { name: /facility price list/i }));
    await user.type(screen.getByRole('textbox', { name: /catalog item code/i }), 'cbc-panel');

    await user.click(screen.getByRole('button', { name: /^issue lab order$/i }));

    await waitFor(() => expect(onIssued).toHaveBeenCalledWith(issued));
    expect(capturedBody).toEqual({
      facilityProfileId: LABS[0].id,
      testType: 'Full blood count',
      urgency: 'routine',
      catalogItemCode: 'cbc-panel',
    });
    expect(capturedBody).not.toHaveProperty('amountStroops');
    expect(capturedBody).not.toHaveProperty('notes');
  });

  it('handles 422 PRICE_ON_REQUEST, generic 500, partial multi-test failure and 403 doctor gate', async () => {
    serveFacilities();
    let attempt = 0;
    server.use(
      http.post('*/orders/consultations/:consultationId/lab-orders', () => {
        attempt += 1;
        if (attempt === 1) {
          return HttpResponse.json(
            { code: 'PRICE_ON_REQUEST', message: 'No published price for cbc-custom.' },
            { status: 422 },
          );
        }
        if (attempt === 2) {
          return HttpResponse.json(makeIssuedLabOrder({ id: 'lab-ok' }), { status: 201 });
        }
        if (attempt === 3) {
          return HttpResponse.json({ message: 'Lab service unavailable' }, { status: 500 });
        }
        return HttpResponse.json(
          { message: 'A verified doctor profile is required to issue orders.' },
          { status: 403 },
        );
      }),
    );

    const user = userEvent.setup();
    const { onIssued, labSelect } = await renderLabOrderForm();

    await user.selectOptions(labSelect, LABS[1].id);
    await user.type(screen.getByRole('textbox', { name: /^test 1$/i }), 'Full blood count');
    await user.click(screen.getByRole('radio', { name: /facility price list/i }));
    await user.type(screen.getByRole('textbox', { name: /catalog item code/i }), 'cbc-custom');

    // 1. 422 PRICE_ON_REQUEST
    await user.click(screen.getByRole('button', { name: /^issue lab order$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No published price for cbc-custom.',
    );
    expect(onIssued).not.toHaveBeenCalled();

    // 2. Partial multi-test failure (first succeeds, second returns 500 -> second remains)
    await user.click(screen.getByRole('button', { name: /add another test/i }));
    await user.type(screen.getByRole('textbox', { name: /^test 2$/i }), 'Lipid panel');
    await user.click(screen.getByRole('button', { name: /^issue lab orders$/i }));

    await waitFor(() => expect(onIssued).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('alert')).toHaveTextContent('Lab service unavailable');
    expect(screen.getByRole('textbox', { name: /^test 1$/i })).toHaveValue('Lipid panel');

    // 3. 403 verified-doctor gate on retry
    await user.click(screen.getByRole('button', { name: /^issue lab order$/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Orders need a verified doctor profile');
    expect(
      screen.getByRole('link', { name: /check verification status/i }),
    ).toHaveAttribute('href', paths.doctor.verification);
  });

  it('has no axe accessibility violations', async () => {
    serveFacilities();
    const { container } = await renderLabOrderForm();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('OrderErrorAlert', () => {
  it('renders nothing when error is nullish and falls back for non-Error values', () => {
    const { rerender } = renderWithProviders(<OrderErrorAlert error={null} />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(<OrderErrorAlert error={{ unexpected: true }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('The order could not be issued.');
  });
});
