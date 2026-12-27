import { beforeEach, describe, expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithProviders, screen, server, waitFor } from '../../../test/render';
import { db, resetDb } from '../../../mocks/db';
import { useProfileStore } from '../../../store/profile-store';
import { PersonalDetailsSection } from './PersonalDetailsSection';

// Drives the real services against the mock API, which enforces If-Match.
const nameField = () => screen.findByLabelText(/full name/i);
const save = () => screen.getByRole('button', { name: /save details/i });

function renderSection() {
  return renderWithProviders(<PersonalDetailsSection />, { role: 'patient' });
}

async function setBirthDate(user: ReturnType<typeof userEvent.setup>, text: string) {
  const field = screen.getByRole('textbox', { name: /date of birth/i });
  await user.clear(field);
  await user.type(field, text);
  await user.tab();
}

describe('PersonalDetailsSection', () => {
  beforeEach(() => resetDb());

  it('saves only what changed and starts the next save from the new version', async () => {
    const bodies: unknown[] = [];
    const versions: (string | null)[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.method !== 'PATCH') return;
      versions.push(request.headers.get('If-Match'));
      bodies.push(await request.clone().json());
    });
    const user = userEvent.setup();
    renderSection();

    const field = await nameField();
    for (const name of ['First Change', 'Second Change']) {
      await user.clear(field);
      await user.type(field, name);
      await waitFor(() => expect(save()).toBeEnabled());
      await user.click(save());
      expect(await screen.findByText(/have been saved/i)).toBeInTheDocument();
      expect(db.patientProfile.fullName).toBe(name);
    }
    server.events.removeAllListeners();

    expect(versions).toEqual(['"1"', '"2"']);
    expect(bodies).toEqual([{ fullName: 'First Change' }, { fullName: 'Second Change' }]);
  });

  it('on a 412 keeps the edit, shows the saved values and saves on the second try', async () => {
    const user = userEvent.setup();
    renderSection();
    const field = await nameField();
    await user.clear(field);
    await user.type(field, 'My Edit');
    await waitFor(() => expect(save()).toBeEnabled());

    // Another tab saves first.
    db.patientProfile = { ...db.patientProfile, fullName: 'Other Tab', version: 2 };
    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(/changed somewhere else.*Other Tab/i);
    expect(field).toHaveValue('My Edit');
    expect(db.patientProfile.fullName).toBe('Other Tab');

    await user.click(save());
    expect(await screen.findByText(/have been saved/i)).toBeInTheDocument();
    expect(db.patientProfile).toMatchObject({ fullName: 'My Edit', version: 3 });
  });

  it('on a 428 reloads the version, asks for a review and then saves', async () => {
    // Neither the header nor the body carries a version on the first read.
    server.use(
      http.get(
        '*/patients/me',
        () => HttpResponse.json({ ...db.patientProfile, version: undefined }),
        { once: true },
      ),
    );
    const user = userEvent.setup();
    renderSection();
    const field = await nameField();
    await user.clear(field);
    await user.type(field, 'My Edit');
    await waitFor(() => expect(save()).toBeEnabled());
    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(/which version you were editing/i);
    expect(field).toHaveValue('My Edit');
    await user.click(save());
    await waitFor(() => expect(db.patientProfile.fullName).toBe('My Edit'));
  });

  it('uses the body version when the browser cannot read the ETag header', async () => {
    server.use(http.get('*/patients/me', () => HttpResponse.json(db.patientProfile)));
    const user = userEvent.setup();
    renderSection();
    await user.type(await nameField(), ' Jr');
    await waitFor(() => expect(save()).toBeEnabled());
    await user.click(save());
    expect(await screen.findByText(/have been saved/i)).toBeInTheDocument();
  });

  it('rejects a birthday that would make a guardian a minor, before any request', async () => {
    const user = userEvent.setup();
    renderSection();
    await nameField();
    await setBirthDate(user, `01/01/${new Date().getFullYear() - 5}`);
    await waitFor(() => expect(save()).toBeEnabled());
    await user.click(save());

    expect(await screen.findByText(/must make you at least 18/i)).toBeInTheDocument();
    expect(db.patientProfile.version).toBe(1);
  });

  it('rejects a future birthday, before any request', async () => {
    const user = userEvent.setup();
    renderSection();
    await nameField();
    await setBirthDate(user, `01/01/${new Date().getFullYear() + 2}`);
    await waitFor(() => expect(save()).toBeEnabled());
    await user.click(save());

    expect(await screen.findByText(/cannot be in the future/i)).toBeInTheDocument();
    expect(db.patientProfile.version).toBe(1);
  });

  it('says whose details these are while acting for a dependent', async () => {
    useProfileStore.setState({
      profiles: [
        { id: 'p1', fullName: 'Pat', isSelf: true },
        { id: 'd1', fullName: 'Tyke', isSelf: false },
      ],
      selectedProfileId: 'd1',
    });
    renderSection();
    expect(await screen.findByText(/your own details, not Tyke’s/i)).toBeInTheDocument();
  });
});
