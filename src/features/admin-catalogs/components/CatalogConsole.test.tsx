import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '../../../test/render';
import { CatalogConsole } from './CatalogConsole';
import * as service from '../../../services/admin-catalogs-service';
import { ApiError } from '../../../services/api-client';
import { useAuthStore } from '../../../store/auth-store';
import type { AdminCatalogPage, AdminSpecialty, AdminSymptom, CatalogKind } from '../../../types/models';

vi.mock('../../../services/admin-catalogs-service');
vi.mock('qrcode', () => ({ default: { toCanvas: vi.fn().mockResolvedValue(undefined) } }));

const page: AdminCatalogPage = { items: [], total: 0, page: 1, pageSize: 10 };
const specialties: AdminSpecialty[] = [
  { id: 'spc-cardio', name: 'Cardiology', slug: 'cardiology', active: true },
  { id: 'spc-old', name: 'Old specialty', slug: 'old-specialty', active: false },
];
const symptoms: AdminSymptom[] = [
  { id: 'sym-rash', name: 'Rash', slug: 'rash', active: true },
  { id: 'sym-old', name: 'Old symptom', slug: 'old-symptom', active: false },
];

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ accessToken: 'admin-token' } as never);
  vi.mocked(service.listSpecialties).mockResolvedValue(specialties);
  vi.mocked(service.listSymptoms).mockResolvedValue(symptoms);
  vi.mocked(service.listCatalog).mockResolvedValue(page);
  vi.mocked(service.listSymptomMappings).mockResolvedValue([]);
  vi.mocked(service.createSpecialty).mockResolvedValue({
    id: 'spc-new',
    name: 'New',
    slug: 'new',
    active: true,
  });
  vi.mocked(service.createSymptom).mockResolvedValue({
    id: 'sym-new',
    name: 'New',
    slug: 'new',
    active: true,
  });
});

describe('catalog tabs', () => {
  it('loads specialties and symptoms through the real admin routes', async () => {
    const user = userEvent.setup();
    render(<CatalogConsole />);

    expect(await screen.findByText('Cardiology')).toBeInTheDocument();
    expect(screen.getByText('Old specialty')).toBeInTheDocument();
    expect(screen.getByText('Retired')).toBeInTheDocument();
    expect(service.listSpecialties).toHaveBeenCalledWith('admin-token', expect.anything());
    expect(screen.queryByRole('columnheader', { name: 'Usage' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Symptoms' }));
    expect(await screen.findByText('Rash')).toBeInTheDocument();
    expect(service.listSymptoms).toHaveBeenCalledWith('admin-token', expect.anything());
    expect(screen.queryByRole('columnheader', { name: 'Usage' })).not.toBeInTheDocument();
  });

  it.each(['medications', 'lab-tests'] as CatalogKind[])('keeps %s on the assumed generic catalog route', async (kind) => {
    const user = userEvent.setup();
    render(<CatalogConsole />);
    await screen.findByText('Cardiology');
    await user.click(screen.getByRole('tab', {
      name: kind === 'lab-tests' ? 'Lab tests' : 'Medications',
    }));
    await waitFor(() =>
      expect(service.listCatalog).toHaveBeenCalledWith(
        kind,
        expect.objectContaining({ page: 1 }),
        'admin-token',
        expect.anything(),
      ),
    );
    expect(screen.getByRole('columnheader', { name: 'Usage' })).toBeInTheDocument();
  });

  it('filters and pages client-side for the real tabs', async () => {
    const user = userEvent.setup();
    render(<CatalogConsole />);
    await screen.findByText('Cardiology');
    expect(screen.getByText('2 items')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Search name or slug'), 'cardio');
    expect(await screen.findByText('Cardiology')).toBeInTheDocument();
    expect(screen.queryByText('Old specialty')).not.toBeInTheDocument();
    expect(service.listSpecialties).toHaveBeenCalledTimes(1);
  });

  it('keeps the specialty slug read-only after creation, while symptom slugs stay editable', async () => {
    const user = userEvent.setup();
    render(<CatalogConsole />);
    await screen.findByText('Cardiology');
    await user.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    expect(screen.getByLabelText(/^Slug/)).toHaveAttribute('readonly');
    expect(screen.getByText(/cannot be changed after creation/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Symptoms' }));
    await screen.findByText('Rash');
    await user.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    expect(screen.getByLabelText(/^Slug/)).not.toHaveAttribute('readonly');
  });

  it('maps a duplicate 409 to a field error', async () => {
    const user = userEvent.setup();
    vi.mocked(service.createSpecialty).mockRejectedValue(
      new ApiError('A specialty with this slug already exists.', 409, undefined, { code: 'DUPLICATE_SLUG' }),
    );
    render(<CatalogConsole />);
    await screen.findByText('Cardiology');

    await user.type(screen.getByLabelText(/Name/), 'New specialty');
    await user.type(screen.getByLabelText(/Slug/), 'cardiology');
    await user.click(screen.getByRole('button', { name: 'Create specialty' }));

    expect(await screen.findByText(/That slug is already in use/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Slug/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('retires a specialty and can unretire a symptom through PATCH', async () => {
    const user = userEvent.setup();
    vi.mocked(service.retireSpecialty).mockResolvedValue({ ...specialties[0], active: false });
    vi.mocked(service.updateSymptom).mockResolvedValue({ ...symptoms[1], active: true });
    render(<CatalogConsole />);
    await screen.findByText('Cardiology');

    await user.click(within(screen.getByText('Cardiology').closest('tr')!).getByRole('button', { name: 'Retire' }));
    await waitFor(() => expect(service.retireSpecialty).toHaveBeenCalledWith('spc-cardio', 'admin-token'));

    await user.click(screen.getByRole('tab', { name: 'Symptoms' }));
    await screen.findByText('Old symptom');
    const oldRow = screen.getByText('Old symptom').closest('tr')!;
    await user.click(within(oldRow).getByRole('button', { name: 'Unretire' }));
    await waitFor(() =>
      expect(service.updateSymptom).toHaveBeenCalledWith('sym-old', { active: true }, 'admin-token'),
    );
  });

  it('validates weights to 1–5 and sends the full replacement set without removed rows', async () => {
    const user = userEvent.setup();
    vi.mocked(service.listSymptomMappings).mockResolvedValue([
      { id: 'sym-rash:spc-cardio', symptomId: 'sym-rash', specialtyId: 'spc-cardio', specialtyName: 'Cardiology', weight: 3 },
      { id: 'sym-rash:spc-old', symptomId: 'sym-rash', specialtyId: 'spc-old', specialtyName: 'Old specialty', weight: 4 },
    ]);
    vi.mocked(service.saveSymptomMappings).mockResolvedValue([]);
    render(<CatalogConsole />);

    await user.click(screen.getByRole('tab', { name: 'Symptom mappings' }));
    await user.selectOptions(screen.getByLabelText('Symptom'), 'sym-rash');
    expect(await screen.findByText(/Saving replaces the whole set/)).toBeInTheDocument();

    const cardioWeight = await screen.findByLabelText('Cardiology weight');
    await user.clear(cardioWeight);
    await user.type(cardioWeight, '9');
    await user.click(screen.getByRole('button', { name: 'Save mappings' }));
    expect(await screen.findByText('Weights must be whole numbers from 1 to 5.')).toBeInTheDocument();
    expect(service.saveSymptomMappings).not.toHaveBeenCalled();

    await user.clear(cardioWeight);
    await user.type(cardioWeight, '5');
    await user.click(screen.getByRole('button', { name: 'Remove Old specialty' }));
    await user.click(screen.getByRole('button', { name: 'Save mappings' }));
    await waitFor(() =>
      expect(service.saveSymptomMappings).toHaveBeenCalledWith(
        'sym-rash',
        [{ specialtyId: 'spc-cardio', weight: 5 }],
        'admin-token',
      ),
    );
  });

  it('opens the symptom mapping editor tab', async () => {
    const user = userEvent.setup();
    render(<CatalogConsole />);
    await user.click(screen.getByRole('tab', { name: 'Symptom mappings' }));
    expect(await screen.findByRole('heading', { name: 'Symptom to specialty weights' })).toBeInTheDocument();
  });
});
