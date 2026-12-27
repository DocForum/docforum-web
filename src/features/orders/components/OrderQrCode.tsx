import { useEffect, useRef, useState } from 'react';
import { useT } from '../../../i18n/useT';
import styles from './OrderQrCode.module.css';

interface OrderQrCodeProps {
  /** The opaque signed order token to encode. */
  token: string;
  /** Canvas size in CSS pixels. Defaults to 280 for screen; overridden by
   *  print styles via the CSS Module. */
  size?: number;
  /** Extra class name — used by OrderDetailPage to swap to full-screen. */
  className?: string;
}

type QrCodeModule = typeof import('qrcode');

// `qrcode` is its own lazy chunk (issue #470): fetched the first time a QR
// code is about to render, then shared by every later one. A failed import
// is forgotten, so the next QR code to mount tries again.
let qrCodeModule: Promise<QrCodeModule> | null = null;

export function loadQrCode(): Promise<QrCodeModule> {
  qrCodeModule ??= import('qrcode')
    // `qrcode` is CommonJS: its functions sit on `default` once bundled.
    .then((mod) => (mod as { default?: QrCodeModule }).default ?? mod)
    .catch((error: unknown) => {
      qrCodeModule = null;
      throw error;
    });
  return qrCodeModule;
}

// Draws still in progress, so printing can wait for them (issue #470).
const pendingDraws = new Set<Promise<unknown>>();

/** Resolves once every QR code currently being drawn has finished, drawn or
 * not. The print button awaits this so the printout includes the code. */
export function qrCodesSettled(): Promise<void> {
  return Promise.allSettled([...pendingDraws]).then(() => undefined);
}

/** Renders an order token into a <canvas> QR code via the `qrcode` library.
 * Never encodes anything other than the raw token string (PRD §8.1.6 /
 * issue #25 constraint). */
export function OrderQrCode({ token, size = 280, className }: OrderQrCodeProps) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let current = true;
    setStatus('loading');
    const draw = loadQrCode()
      .then((QRCode) => {
        const canvas = canvasRef.current;
        if (!current || !canvas) return;
        return QRCode.toCanvas(canvas, token, {
          width: size,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: {
            dark: '#1c1815', // --color-text (prints well on white)
            light: '#ffffff',
          },
        }).then(() => {
          if (current) setStatus('ready');
        });
      })
      .catch(() => {
        // The library didn't load or couldn't draw: show the token instead,
        // which the facility can type in at its manual code entry. The error
        // is not logged.
        if (current) setStatus('failed');
      });
    pendingDraws.add(draw);
    void draw.finally(() => pendingDraws.delete(draw));
    return () => {
      current = false;
    };
  }, [token, size]);

  const label = t('orders.detail.qrCodeLabel', 'Order verification QR code');

  if (status === 'failed') {
    return (
      <div className={[styles.fallback, className].filter(Boolean).join(' ')} data-testid="qr-fallback">
        <p>{t('orders.detail.qrFallback', "The QR code couldn't be shown. The facility can enter this code instead:")}</p>
        <code className={styles.token}>{token}</code>
      </div>
    );
  }

  // Until the library has drawn, the blank canvas is the placeholder: it has
  // the final size from the start, so nothing moves when the code appears.
  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={[styles.canvas, className].filter(Boolean).join(' ')}
      aria-label={label}
      aria-busy={status === 'loading'}
      role="img"
    />
  );
}
