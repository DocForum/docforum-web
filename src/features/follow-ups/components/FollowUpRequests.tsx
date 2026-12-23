import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { AvailabilitySlot, FollowUpRequest, FollowUpStatus } from '../../../types/models';
import { ApiError } from '../../../services/api-client';
import { useBookFollowUp, useFollowUpSlots, useFollowUps } from '../hooks/useFollowUps';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import { SlotPicker } from '../../appointments/components/SlotPicker';
import { selectableSlots } from '../../appointments/slots';
import { formatSlotDateTime } from '../../appointments/slots';
import styles from './FollowUpRequests.module.css';
import { paths } from '../../../routes/paths';

const TABS: { key: FollowUpStatus; label: string }[] = [
  { key: 'open', label: 'Open' },
  { key: 'booked', label: 'Booked' },
  { key: 'expired', label: 'Expired' },
];

const EMPTY_COPY: Record<FollowUpStatus, string> = {
  open: 'Follow-up requests from your doctor will appear here.',
  booked: 'Follow-ups you have booked will appear here.',
  expired: 'Expired follow-up requests will appear here.',
};

function parseTab(raw: string | null): FollowUpStatus {
  return raw === 'booked' || raw === 'expired' ? raw : 'open';
}

function formatWindow(request: FollowUpRequest): string {
  const date = (value: string) =>
    new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  return `${date(request.windowStart)} – ${date(request.windowEnd)}`;
}

function slotsInWindow(slots: AvailabilitySlot[], request: FollowUpRequest): AvailabilitySlot[] {
  return selectableSlots(slots, { now: new Date() }).filter(
    (slot) =>
      slot.doctorProfileId === request.doctorProfileId &&
      Date.parse(slot.startTime) >= Date.parse(request.windowStart) &&
      Date.parse(slot.endTime) <= Date.parse(request.windowEnd),
  );
}

export function FollowUpRequests() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = parseTab(searchParams.get('tab'));
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const { data, isLoading, isError, refetch } = useFollowUps(tab);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [bookedMessage, setBookedMessage] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const requests = data ?? [];
  const openRequests = tab === 'open' ? requests : [];
  const selectedRequest = openRequests.find((request) => request.id === selectedId);
  const slotsQuery = useFollowUpSlots(
    selectedRequest?.id ?? '',
    selectedRequest?.doctorProfileId ?? '',
    Boolean(selectedRequest),
  );
  const mutation = useBookFollowUp();
  const availableSlots = useMemo(
    () => (selectedRequest ? slotsInWindow(slotsQuery.data ?? [], selectedRequest) : []),
    [selectedRequest, slotsQuery.data],
  );

  function selectTab(next: FollowUpStatus) {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    setSearchParams(params, { replace: true });
    setSelectedId(null);
    setSelectedSlotId(null);
    setBookedMessage(null);
    setBookingError(null);
    mutation.reset();
  }

  function onTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const index = TABS.findIndex((item) => item.key === tab);
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const next = TABS[nextIndex];
    selectTab(next.key);
    tabRefs.current[nextIndex]?.focus();
  }

  function chooseRequest(requestId: string) {
    setSelectedId((current) => (current === requestId ? null : requestId));
    setSelectedSlotId(null);
    setBookedMessage(null);
    setBookingError(null);
    mutation.reset();
  }

  async function bookSelected() {
    if (!selectedRequest || !selectedSlotId) return;
    const slot = availableSlots.find((candidate) => candidate.id === selectedSlotId);
    if (!slot) {
      setSelectedSlotId(null);
      setBookingError('That time is no longer available. Choose another time.');
      return;
    }
    try {
      await mutation.mutateAsync({
        followUpId: selectedRequest.id,
        availabilitySlotId: selectedSlotId,
      });
      setBookedMessage(`Follow-up booked for ${formatSlotDateTime(slot)}. Your previous intake is carried over.`);
      setSelectedId(null);
      setSelectedSlotId(null);
      setBookingError(null);
    } catch (error) {
      setBookingError(
        error instanceof ApiError && error.status === 409
          ? 'That time or follow-up request is no longer available. The list has been refreshed; choose another time.'
          : 'We could not confirm this booking. Please try again.',
      );
    }
  }

  return (
    <section className={styles.section} aria-labelledby="follow-up-heading">
      <h3 id="follow-up-heading">Follow-up requested by your doctor</h3>

      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus -- composite tablist widget: roving focus lives on the tab buttons inside (https://github.com/DocForum/docforum-web/issues/458) */}
      <div className={styles.tabs} role="tablist" aria-label="Follow-up requests" onKeyDown={onTabKeyDown}>
        {TABS.map((item, index) => (
          <button
            key={item.key}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`follow-up-tab-${item.key}`}
            aria-selected={tab === item.key}
            aria-controls={`follow-up-panel-${item.key}`}
            tabIndex={tab === item.key ? 0 : -1}
            className={tab === item.key ? styles.activeTab : undefined}
            onClick={() => selectTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {bookedMessage && <p className={styles.success} role="status">{bookedMessage}</p>}
      {bookingError && <p className={styles.error} role="alert">{bookingError}</p>}

      <div
        role="tabpanel"
        id={`follow-up-panel-${tab}`}
        aria-labelledby={`follow-up-tab-${tab}`}
        tabIndex={0}
      >
        {isLoading && <Skeleton lines={2} label="Loading follow-up requests" />}
        {isError && (
          <InlineError
            title="Follow-up requests could not be loaded"
            message="Your other care information is still available. Try loading follow-up requests again."
            onRetry={() => void refetch()}
          />
        )}
        {!isLoading && !isError && requests.length === 0 && (
          <p className={styles.empty}>{EMPTY_COPY[tab]}</p>
        )}

        {tab === 'open' && openRequests.map((request) => (
          <article className={styles.request} key={request.id}>
            <div className={styles.requestHeading}>
              <div>
                <h4>Book a follow-up visit</h4>
                <p className={styles.window}>Suggested window: {formatWindow(request)}</p>
              </div>
              <button type="button" className={styles.action} onClick={() => chooseRequest(request.id)}>
                {selectedRequest?.id === request.id ? 'Close times' : 'Book follow-up'}
              </button>
            </div>
            {request.notesSnapshot && (
              <p className={styles.note}>
                <strong>Doctor’s note:</strong> {request.notesSnapshot}
              </p>
            )}
            {selectedRequest?.id === request.id && (
              <div className={styles.picker} aria-label="Choose a follow-up time">
                <p>Your earlier intake will be carried over. No new intake form is needed.</p>
                {slotsQuery.isError ? (
                  <InlineError
                    title="Times could not be loaded"
                    message="Try again to check this doctor's availability."
                    onRetry={() => void slotsQuery.refetch()}
                  />
                ) : (
                  <SlotPicker
                    slots={availableSlots}
                    selectedSlotId={selectedSlotId}
                    onSelect={(slotId) => {
                      setSelectedSlotId(slotId);
                      mutation.reset();
                    }}
                    isLoading={slotsQuery.isLoading || slotsQuery.isFetching}
                    disabled={mutation.isPending}
                  />
                )}
                <button
                  type="button"
                  className={styles.action}
                  disabled={!selectedSlotId || mutation.isPending}
                  onClick={() => void bookSelected()}
                >
                  {mutation.isPending ? 'Booking…' : 'Confirm follow-up booking'}
                </button>
              </div>
            )}
          </article>
        ))}

        {tab === 'booked' && requests.map((request) => (
          <article className={styles.request} key={request.id}>
            <div className={styles.requestHeading}>
              <div>
                <h4>Follow-up booked</h4>
                <p className={styles.window}>Window: {formatWindow(request)}</p>
              </div>
              {request.bookedAppointmentId && (
                <Link
                  className={styles.action}
                  to={paths.patient.appointment(request.bookedAppointmentId)}
                >
                  View appointment
                </Link>
              )}
            </div>
            {request.notesSnapshot && (
              <p className={styles.note}>
                <strong>Doctor’s note:</strong> {request.notesSnapshot}
              </p>
            )}
          </article>
        ))}

        {tab === 'expired' && requests.map((request) => (
          <article className={styles.request} key={request.id}>
            <p className={styles.window}>Suggested window ended {formatWindow(request)}.</p>
            <p className={styles.note}>
              The follow-up window passed before a visit was booked. Book the doctor normally to
              arrange another appointment.
            </p>
            {request.notesSnapshot && <p className={styles.note}>{request.notesSnapshot}</p>}
            <Link to={paths.patient.search}>Find another appointment</Link>
          </article>
        ))}
      </div>
    </section>
  );
}
