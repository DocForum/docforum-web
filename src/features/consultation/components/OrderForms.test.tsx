import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { render, screen, waitFor } from '../../../test/render';
import { ApiError } from '../../../services/api-client';
import * as facilityService from '../../../services/facility-service';
import * as prescriptionsService from '../../../services/prescriptions-service';
import type {
  EligibleFacility,
  FacilityPrice,
  IssuedLabOrder,
  IssuedPrescription,
  MedicationSuggestion,
} from '../../../types/models';
import { LabOrderForm, PrescriptionForm } from './OrderForms';

vi.mock('../../../services/facility-service');
vi.mock('../../../services/prescriptions-service');

const facility = (id: string, type: 'lab' | 'pharmacy'): EligibleFacility => ({
  id,
  userId: `usr-${id}`,
  name: `${id} (fake)`,
  type,
  distanceKm: null,
  priceOnRequest: false,
  price: null,
});

const price = (
  code: string,
  name: string,
  amountStroops: string,
  effectiveFrom = '2026-01-01T00:00:00.000Z',
): FacilityPrice => ({
  id: `prc-${code}-${effectiveFrom}`,
  facilityId: 'lab-a',
  catalogItemCode: code,
  catalogItemName: name,
  asset: 'XLM',
  amountStroops,
  effectiveFrom,
  createdAt: effectiveFrom,
});

const FBC = price('LAB-FBC', 'Full blood count', '25000000');
const SCHEDULED = price('LAB-HBA1C', 'HbA1c', '40000000', '2099-01-01T00:00:00.000Z');

const AMOXICILLIN: MedicationSuggestion = {
  id: '00000000-0000-4000-8000-000000000002',
  displayName: 'Amoxicillin 500 mg capsule',
  genericName: 'Amoxicillin',
  strength: '500 mg',
  form: 'capsule',
  route: 'oral',
};

const getPrices = vi.mocked(facilityService.getFacilityPriceHistory);
const search = vi.mocked(prescriptionsService.searchMedications);
const issueLab = vi.mocked(prescriptionsService.issueLabOrder);
const issueRx = vi.mocked(prescriptionsService.issuePrescription);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(facilityService.listEligibleFacilities).mockImplementation(async (type) =>
    type === 'lab' ? [facility('lab-a', 'lab'), facility('lab-b', 'lab')] : [facility('pharm-a', 'pharmacy')],
  );
  getPrices.mockResolvedValue([FBC, SCHEDULED]);
  search.mockImplementation(async (q) =>
    'amoxicillin'.includes(q.toLowerCase()) ? [AMOXICILLIN] : [],
  );
  issueLab.mockResolvedValue({ id: 'lab-1' } as IssuedLabOrder);
  issueRx.mockResolvedValue({ id: 'rx-1' } as IssuedPrescription);
});

describe('price picker (#427)', () => {
  async function openLabForm() {
    const user = userEvent.setup();
    render(<LabOrderForm consultationId="con-1" onIssued={vi.fn()} />, { role: 'doctor' });
    await screen.findByRole('option', { name: 'lab-a (fake)' });
    await user.type(screen.getByLabelText('Test 1'), 'Full blood count');
    return user;
  }

  it('offers the chosen facility\'s current prices and sends only the catalog code', async () => {
    const user = await openLabForm();
    await user.click(screen.getByRole('radio', { name: 'Facility price list' }));
    expect(screen.getByLabelText('Price list item')).toBeDisabled();

    await user.selectOptions(screen.getByLabelText('Fulfilling lab'), 'lab-a');

    expect(await screen.findByRole('option', { name: 'Full blood count — 2.5 XLM' })).toBeEnabled();
    expect(screen.getByRole('option', { name: 'HbA1c — price on request' })).toBeDisabled();

    await user.selectOptions(screen.getByLabelText('Price list item'), 'LAB-FBC');
    await user.click(screen.getByRole('button', { name: 'Issue lab order' }));

    await waitFor(() => expect(issueLab).toHaveBeenCalledTimes(1));
    const body = issueLab.mock.calls[0][1];
    expect(body).toMatchObject({ facilityProfileId: 'lab-a', catalogItemCode: 'LAB-FBC' });
    expect(body).not.toHaveProperty('amountStroops');
  });

  it('switches to a manual amount when the facility publishes no prices', async () => {
    getPrices.mockResolvedValue([]);
    const user = await openLabForm();
    await user.click(screen.getByRole('radio', { name: 'Facility price list' }));
    await user.selectOptions(screen.getByLabelText('Fulfilling lab'), 'lab-a');

    expect(await screen.findByText(/no published prices, enter an amount/i)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Manual price' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Facility price list' })).toBeDisabled();

    await user.type(screen.getByLabelText('Price (XLM)'), '1');
    await user.click(screen.getByRole('button', { name: 'Issue lab order' }));
    await waitFor(() => expect(issueLab).toHaveBeenCalledTimes(1));
    expect(issueLab.mock.calls[0][1]).toMatchObject({ amountStroops: '10000000' });
    expect(issueLab.mock.calls[0][1]).not.toHaveProperty('catalogItemCode');
  });

  it('forgets the pick when the facility changes', async () => {
    const user = await openLabForm();
    await user.click(screen.getByRole('radio', { name: 'Facility price list' }));
    await user.selectOptions(screen.getByLabelText('Fulfilling lab'), 'lab-a');
    await screen.findByRole('option', { name: /full blood count —/i });
    await user.selectOptions(screen.getByLabelText('Price list item'), 'LAB-FBC');

    await user.selectOptions(screen.getByLabelText('Fulfilling lab'), 'lab-b');
    await screen.findByRole('option', { name: /full blood count —/i });
    expect(screen.getByLabelText('Price list item')).toHaveValue('');

    await user.click(screen.getByRole('button', { name: 'Issue lab order' }));
    expect(await screen.findByText(/choose an item from the facility’s price list/i)).toBeInTheDocument();
    expect(issueLab).not.toHaveBeenCalled();
  });

  it.each([
    ['PRICE_ON_REQUEST', /requires price on request/i],
    ['ITEM_RETIRED', /stopped offering it/i],
  ])('explains a %s race and reloads the prices', async (code, copy) => {
    const lipids = price('LAB-LIPID', 'Lipid panel', '30000000');
    getPrices.mockResolvedValueOnce([FBC, lipids]).mockResolvedValue([lipids]);
    issueLab.mockRejectedValue(new ApiError('gone', 422, undefined, { code }));
    const user = await openLabForm();
    await user.click(screen.getByRole('radio', { name: 'Facility price list' }));
    await user.selectOptions(screen.getByLabelText('Fulfilling lab'), 'lab-a');
    await screen.findByRole('option', { name: /full blood count —/i });
    await user.selectOptions(screen.getByLabelText('Price list item'), 'LAB-FBC');
    await user.click(screen.getByRole('button', { name: 'Issue lab order' }));

    expect(await screen.findByText(copy)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('option', { name: /full blood count —/i })).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText('Price list item')).toHaveValue('');
    // The test the doctor typed is still there to resubmit.
    expect(screen.getByLabelText('Test 1')).toHaveValue('Full blood count');
  });

  it('can retry a price list that failed to load', async () => {
    getPrices.mockRejectedValueOnce(new ApiError('down', 500));
    const user = await openLabForm();
    await user.click(screen.getByRole('radio', { name: 'Facility price list' }));
    await user.selectOptions(screen.getByLabelText('Fulfilling lab'), 'lab-a');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('option', { name: 'Full blood count — 2.5 XLM' })).toBeInTheDocument();
  });
});

describe('medication autocomplete (#426)', () => {
  async function openPrescriptionForm() {
    const user = userEvent.setup();
    const view = render(<PrescriptionForm consultationId="con-1" onIssued={vi.fn()} />, {
      role: 'doctor',
    });
    await screen.findByRole('option', { name: 'pharm-a (fake)' });
    return { user, ...view };
  }
  const medication = (index: number) => screen.getByRole('combobox', { name: `Medication ${index}` });

  async function fillRegimen(user: ReturnType<typeof userEvent.setup>, index: number) {
    await user.type(screen.getAllByLabelText('Dose')[index], '1');
    await user.type(screen.getAllByLabelText('Frequency')[index], 'daily');
    await user.type(screen.getAllByLabelText('Duration')[index], '5 days');
  }

  it('sends medicationId for a vocabulary pick and drugName for an unlisted one', async () => {
    const { user } = await openPrescriptionForm();
    await user.selectOptions(screen.getByLabelText('Dispensing pharmacy'), 'pharm-a');

    await user.type(medication(1), 'amox');
    await user.click(await screen.findByRole('option', { name: /amoxicillin 500 mg capsule/i }));
    expect(medication(1)).toHaveValue('Amoxicillin 500 mg capsule');
    await fillRegimen(user, 0);

    await user.click(screen.getByRole('button', { name: 'Add another medication' }));
    await user.type(medication(2), 'Herbal mix');
    await user.click(await screen.findByRole('option', { name: /use an unlisted medication/i }));
    expect(screen.getByText(/flagged for the pharmacist/i)).toBeInTheDocument();
    await fillRegimen(user, 1);

    await user.type(screen.getByLabelText('Price (XLM)'), '1');
    await user.click(screen.getByRole('button', { name: 'Issue prescription' }));

    await waitFor(() => expect(issueRx).toHaveBeenCalledTimes(1));
    const regimen = { dosage: '1', frequency: 'daily', duration: '5 days' };
    expect(issueRx.mock.calls[0][1].items).toEqual([
      { medicationId: AMOXICILLIN.id, ...regimen },
      { drugName: 'Herbal mix', ...regimen },
    ]);
  });

  it('does not search below two characters and sends one request per burst of typing', async () => {
    const { user } = await openPrescriptionForm();
    await user.type(medication(1), 'a');
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(search).not.toHaveBeenCalled();

    await user.type(medication(1), 'mox');
    await screen.findByRole('option', { name: /amoxicillin/i });
    expect(search.mock.calls.map(([q]) => q)).toEqual(['amox']);
  });

  it('will not send text the doctor never committed to, or an id after editing', async () => {
    const { user } = await openPrescriptionForm();
    await user.selectOptions(screen.getByLabelText('Dispensing pharmacy'), 'pharm-a');
    await user.type(medication(1), 'amox');
    await user.keyboard('{ArrowDown}');
    await screen.findByRole('option', { name: /amoxicillin/i });
    await user.keyboard('{ArrowDown}{Enter}');
    await user.type(medication(1), ' forte');
    await fillRegimen(user, 0);
    await user.type(screen.getByLabelText('Price (XLM)'), '1');
    await user.click(screen.getByRole('button', { name: 'Issue prescription' }));

    expect(await screen.findByText(/pick medication 1 from the list/i)).toBeInTheDocument();
    expect(issueRx).not.toHaveBeenCalled();
  });

  it('still lets the doctor prescribe when the search fails', async () => {
    search.mockRejectedValue(new ApiError('down', 500));
    const { user } = await openPrescriptionForm();
    await user.type(medication(1), 'amox');
    expect(
      await screen.findByRole('option', { name: /unlisted medication.*couldn’t be searched/i }),
    ).toBeInTheDocument();
  });

  it('aborts the search of a row that is removed, leaving the other row alone', async () => {
    let signal: AbortSignal | undefined;
    let answer: (found: MedicationSuggestion[]) => void = () => {};
    search.mockImplementation((_q, _token, requestSignal) => {
      signal = requestSignal;
      return new Promise((resolve) => {
        answer = resolve;
      });
    });
    const { user } = await openPrescriptionForm();
    await user.click(screen.getByRole('button', { name: 'Add another medication' }));
    await user.type(medication(2), 'amox');
    await waitFor(() => expect(signal).toBeDefined());

    await user.click(screen.getByRole('button', { name: 'Remove medication 2' }));
    expect(signal!.aborted).toBe(true);
    answer([AMOXICILLIN]);

    await waitFor(() => expect(screen.getAllByRole('combobox', { name: /^medication/i })).toHaveLength(1));
    expect(medication(1)).toHaveValue('');
  });

  it('has no axe violations with the suggestions open', async () => {
    const { user, container } = await openPrescriptionForm();
    await user.type(medication(1), 'amox');
    await screen.findByRole('option', { name: /amoxicillin/i });
    expect((await axe(container)).violations).toEqual([]);
  });
});
