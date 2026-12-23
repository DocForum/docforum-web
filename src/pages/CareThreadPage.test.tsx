import { describe, it, expect, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders, screen } from '../test/render';
import { CareThreadPage } from './CareThreadPage';
import { useCareThread, useCareThreads } from '../features/care-thread/hooks/useCareThread';
import type { CareThread } from '../types/models';

vi.mock('../features/care-thread/hooks/useCareThread', () => ({
  useCareThreads: vi.fn(),
  useCareThread: vi.fn(),
}));

const THREADS: CareThread[] = [
  {
    id: 'thread-1',
    patientProfileId: 'p1',
    title: 'Cardiac Followup',
    doctorName: 'Dr. Sarah Connor',
    specialty: 'Cardiology',
    startedAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-10-10T14:30:00Z',
    status: 'active',
    steps: [],
  },
  {
    id: 'thread-2',
    patientProfileId: 'p1',
    title: 'Dermatology Review',
    doctorName: 'Dr. Dana Placeholder',
    specialty: 'Dermatology',
    startedAt: '2026-10-05T09:00:00Z',
    updatedAt: '2026-10-05T09:45:00Z',
    status: 'completed',
    steps: [],
  },
];

describe('CareThreadPage', () => {
  it('labels the episode switcher navigation and marks the active episode with aria-current', () => {
    vi.mocked(useCareThreads).mockReturnValue({
      data: THREADS,
      isLoading: false,
    } as ReturnType<typeof useCareThreads>);
    vi.mocked(useCareThread).mockReturnValue({
      data: THREADS[1],
      isLoading: false,
    } as ReturnType<typeof useCareThread>);

    renderWithProviders(
      <Routes>
        <Route path="/care/:threadId" element={<CareThreadPage />} />
      </Routes>,
      { route: '/care/thread-2' },
    );

    const nav = screen.getByRole('navigation', { name: /episode/i });
    expect(nav).toBeInTheDocument();

    const firstLink = screen.getByRole('link', { name: 'Cardiac Followup' });
    const secondLink = screen.getByRole('link', { name: 'Dermatology Review' });

    expect(firstLink).toHaveAttribute('href', '/care/thread-1');
    expect(firstLink).not.toHaveAttribute('aria-current');

    expect(secondLink).toHaveAttribute('href', '/care/thread-2');
    expect(secondLink).toHaveAttribute('aria-current', 'page');
  });
});
