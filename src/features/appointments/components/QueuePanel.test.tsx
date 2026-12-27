import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../../../test/render';
import { QueuePanel } from './QueuePanel';
import * as appointmentsService from '../../../services/appointments-service';
import { ApiError } from '../../../services/api-client';
import { useAuthStore } from '../../../store/auth-store';
import type { PatientAppointment, AppointmentQueue } from '../../../types/models';

vi.mock('../../../services/appointments-service');

const NOW = new Date('2026-10-16T12:00:00Z');

class Prompt {
  static permission: NotificationPermission = 'default';
  static answer: NotificationPermission = 'granted';
  static count = 0;

  static requestPermission(): Promise<NotificationPermission> {
    Prompt.count += 1;
    Prompt.permission = Prompt.answer;
    return Promise.resolve(Prompt.answer);
  }
}

function stubNotification(permission: NotificationPermission, answer?: NotificationPermission) {
  Prompt.permission = permission;
  Prompt.answer = answer ?? permission;
  Prompt.count = 0;
  vi.stubGlobal('Notification', Prompt);
}

function queue(overrides: Partial<AppointmentQueue> = {}): AppointmentQueue {
  return {
    position: 3,
    estimatedWaitMinutes: 12,
    checkedInAt: '2026-10-16T11:30:00Z',
    startedAt: null,
    ...overrides,
  };
}

function appointment(slotStart = NOW.toISOString()): PatientAppointment {
  const start = new Date(slotStart);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    id: 'apt-1',
    patientProfileId: 'pp-1',
    doctorProfileId: 'dp-1',
    availabilitySlotId: 'slot-1',
    status: 'scheduled',
    origin: 'direct_booking',
    createdAt: '2026-10-13T09:00:00Z',
    updatedAt: '2026-10-13T09:00:00Z',
    availabilitySlot: {
      id: 'slot-1',
      doctorProfileId: 'dp-1',
      status: 'booked',
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      createdAt: '2026-10-01T09:00:00Z',
      updatedAt: '2026-10-01T09:00:00Z',
    },
  };
}

function mockQueue(value: AppointmentQueue | Error) {
  vi.mocked(appointmentsService.getAppointmentQueue).mockImplementation(() =>
    value instanceof Error ? Promise.reject(value) : Promise.resolve(value),
  );
}

async function renderPanel(apt = appointment()) {
  render(<QueuePanel appointment={apt} now={NOW} />);
  return screen.findByText(/ahead of you|check-in|queue|turn/i);
}

describe('QueuePanel', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: 'test-token', user: null });
    vi.mocked(appointmentsService.getAppointmentQueue).mockReset();
    vi.mocked(appointmentsService.checkIn).mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the position as approximate with the wait labelled as an estimate', async () => {
    mockQueue(queue());
    await renderPanel();

    expect(await screen.findByText(/about 3 ahead of you/i)).toBeInTheDocument();
    expect(screen.getByText(/about 12 min \(estimate\)/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^check in$/i })).not.toBeInTheDocument();
  });

  it('says the position is unpublished instead of reading it as first place', async () => {
    mockQueue(queue({ position: null, estimatedWaitMinutes: null }));
    await renderPanel();

    expect(await screen.findByText(/has not been published yet/i)).toBeInTheDocument();
    expect(screen.queryByText(/about 0 ahead/i)).not.toBeInTheDocument();
  });

  it('explains a check-in window that has not opened yet', async () => {
    mockQueue(queue({ checkedInAt: null, position: null, estimatedWaitMinutes: null }));
    // Slot starts 2 hours after NOW, so the 30-min check-in window opens in 90 min.
    render(<QueuePanel appointment={appointment('2026-10-16T14:00:00Z')} now={NOW} />);

    expect(await screen.findByText(/check-in opens at \d{2}:\d{2}/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^check in$/i })).not.toBeInTheDocument();
  });

  it('explains a check-in window that has closed', async () => {
    mockQueue(queue({ checkedInAt: null, position: null, estimatedWaitMinutes: null }));
    render(<QueuePanel appointment={appointment('2026-10-16T11:00:00Z')} now={NOW} />);

    expect(await screen.findByText(/check-in window for this appointment has closed/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^check in$/i })).not.toBeInTheDocument();
  });

  it('checks the patient in once inside the window', async () => {
    mockQueue(queue({ checkedInAt: null, position: null, estimatedWaitMinutes: null }));
    vi.mocked(appointmentsService.checkIn).mockResolvedValue(
      queue({ checkedInAt: '2026-10-16T12:00:00Z', position: 2, estimatedWaitMinutes: 10 }),
    );

    render(<QueuePanel appointment={appointment()} now={NOW} />);
    expect(await screen.findByText(/check-in is open/i)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: /^check in$/i }));

    await waitFor(() => expect(appointmentsService.checkIn).toHaveBeenCalledWith('apt-1', 'test-token'));
    expect(await screen.findByText(/you are in the queue/i)).toBeInTheDocument();
    expect(screen.getByText(/checked in at \d{2}:\d{2}/i)).toBeInTheDocument();
  });

  it('maps check-in 409 to specific copy for not open yet', async () => {
    mockQueue(queue({ checkedInAt: null, position: null, estimatedWaitMinutes: null }));
    vi.mocked(appointmentsService.checkIn).mockRejectedValue(new ApiError('outside check-in window', 409));

    render(<QueuePanel appointment={appointment()} now={NOW} />);
    await userEvent.click(await screen.findByRole('button', { name: /^check in$/i }));

    expect(await screen.findByText(/check-in isn't open yet/i)).toBeInTheDocument();
  });

  it('maps check-in 409 to specific copy when already checked in', async () => {
    mockQueue(queue({ checkedInAt: null, position: null, estimatedWaitMinutes: null }));
    vi.mocked(appointmentsService.checkIn).mockRejectedValue(new ApiError('Already checked in', 409));

    render(<QueuePanel appointment={appointment()} now={NOW} />);
    await userEvent.click(await screen.findByRole('button', { name: /^check in$/i }));

    expect(await screen.findByText(/you're already checked in/i)).toBeInTheDocument();
  });

  it('announces the turn when startedAt is set', async () => {
    mockQueue(queue({ startedAt: '2026-10-16T12:00:00Z' }));
    render(<QueuePanel appointment={appointment()} now={NOW} />);

    expect(await screen.findByText(/it's your turn/i)).toBeInTheDocument();
    expect(screen.getByText(/go to the desk now/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^check in$/i })).not.toBeInTheDocument();
  });

  it('says check-in is unavailable on 404', async () => {
    mockQueue(new ApiError('Not Found', 404));
    render(<QueuePanel appointment={appointment()} now={NOW} />);

    expect(await screen.findByText(/check-in is not available for this visit yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^check in$/i })).not.toBeInTheDocument();
  });

  it('surfaces the API message for any other queue failure', async () => {
    mockQueue(new ApiError('The queue service is restarting.', 503));
    render(<QueuePanel appointment={appointment()} now={NOW} />);

    expect(await screen.findByText(/queue service is restarting/i)).toBeInTheDocument();
  });

  it('offers the alert opt-in while the patient is waiting, and only asks when it is ticked', async () => {
    stubNotification('default', 'granted');
    mockQueue(queue());
    render(<QueuePanel appointment={appointment()} now={NOW} />);

    const checkbox = await screen.findByRole('checkbox');
    expect(Prompt.count).toBe(0);

    await userEvent.click(checkbox);
    await waitFor(() => expect(Prompt.count).toBe(1));
  });

  it('stops offering alerts once the browser has refused them', async () => {
    stubNotification('denied');
    mockQueue(queue());
    render(<QueuePanel appointment={appointment()} now={NOW} />);

    expect(await screen.findByText(/turned off for this site/i)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(Prompt.count).toBe(0);
  });

  it('says on-page updates still work when the browser has no alert API', async () => {
    vi.stubGlobal('Notification', undefined);
    mockQueue(queue());
    render(<QueuePanel appointment={appointment()} now={NOW} />);

    expect(await screen.findByText(/about 3 ahead of you/i)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/turned off for this site/i)).not.toBeInTheDocument();
  });
});
