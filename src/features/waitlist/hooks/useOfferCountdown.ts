import { useEffect, useMemo, useState } from 'react';
import { useT } from '../../../i18n/useT';
import type { WaitlistOffer } from '../../../types/models';
import {
  formatRemaining,
  isUrgent,
  remainingMs,
  serverClockOffsetMs,
} from '../offer-clock';

interface Countdown {
  remaining: number;
  /** Digits, e.g. `4:58` — locale-neutral and read as a clock value. */
  label: string;
  /** Translated sentence with ICU plurals, for the accessible name. */
  labelText: string;
  expired: boolean;
  urgent: boolean;
}

/** One-second tick against server-anchored expiry. The interval stops once
 * the offer expires — there is nothing left to count. */
export function useOfferCountdown(offer: Pick<WaitlistOffer, 'expiresAt' | 'serverNow'>): Countdown {
  const t = useT();
  // Re-anchor only when the payload changes, not on every render.
  const offset = useMemo(
    () => serverClockOffsetMs(offer.serverNow),
    [offer.serverNow],
  );
  const compute = () => remainingMs(offer.expiresAt, offset);

  const [remaining, setRemaining] = useState(compute);

  useEffect(() => {
    setRemaining(compute);
    if (compute() <= 0) return;

    const timer = setInterval(() => {
      const next = compute();
      setRemaining(next);
      if (next <= 0) clearInterval(timer);
    }, 1_000);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `compute` is derived from these two values
  }, [offer.expiresAt, offset]);

  const totalSeconds = Math.max(0, Math.ceil(remaining / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return {
    remaining,
    label: formatRemaining(remaining),
    labelText: t(
      'waitlist.offer.countdownLeft',
      '{minutes, plural, one {# minute} other {# minutes}} {seconds, plural, one {# second} other {# seconds}} left',
      { minutes, seconds },
    ),
    expired: remaining <= 0,
    urgent: isUrgent(remaining),
  };
}
