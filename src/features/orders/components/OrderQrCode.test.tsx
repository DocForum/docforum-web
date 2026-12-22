import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '../../../test/render';

// happy-dom has no canvas drawing; the test only needs to know when, and
// with what, the library was asked to draw.
const qrcode = vi.hoisted(() => {
  let finish: (() => void) | null = null;
  return {
    toCanvas: vi.fn(() => new Promise<void>((resolve) => (finish = resolve))),
    finish: () => finish?.(),
  };
});
vi.mock('qrcode', () => ({ default: { toCanvas: qrcode.toCanvas } }));

const { OrderQrCode, loadQrCode, qrCodesSettled } = await import('./OrderQrCode');

afterEach(() => {
  qrcode.toCanvas.mockClear();
  vi.doUnmock('qrcode');
});

describe('OrderQrCode (#470)', () => {
  it('holds the final size and accessible name while the library loads, then draws the token', async () => {
    render(<OrderQrCode token="tok_signed" size={240} />);

    const placeholder = screen.getByRole('img', { name: 'Order verification QR code' });
    expect(placeholder.tagName).toBe('CANVAS');
    expect(placeholder).toHaveAttribute('width', '240');
    expect(placeholder).toHaveAttribute('height', '240');
    expect(placeholder).toHaveAttribute('aria-busy', 'true');

    await waitFor(() => expect(qrcode.toCanvas).toHaveBeenCalledTimes(1));
    expect(qrcode.toCanvas).toHaveBeenCalledWith(placeholder, 'tok_signed', expect.objectContaining({ width: 240 }));

    qrcode.finish();
    await waitFor(() => expect(placeholder).toHaveAttribute('aria-busy', 'false'));
    // Same element throughout: nothing is swapped in, so nothing shifts.
    expect(screen.getByRole('img', { name: 'Order verification QR code' })).toBe(placeholder);
  });

  it('loads the library once for every QR code on the page', async () => {
    const first = loadQrCode();
    expect(loadQrCode()).toBe(first);
    await expect(first).resolves.toHaveProperty('toCanvas', qrcode.toCanvas);
  });

  it('lets printing wait until the code is drawn', async () => {
    render(<OrderQrCode token="tok_signed" />);
    await waitFor(() => expect(qrcode.toCanvas).toHaveBeenCalled());

    let settled = false;
    void qrCodesSettled().then(() => (settled = true));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(settled).toBe(false);

    qrcode.finish();
    await waitFor(() => expect(settled).toBe(true));
  });

  it('shows the token for manual entry when drawing fails', async () => {
    qrcode.toCanvas.mockRejectedValueOnce(new Error('canvas unavailable'));
    render(<OrderQrCode token="tok_signed" />);

    expect(await screen.findByTestId('qr-fallback')).toHaveTextContent('tok_signed');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows the token for manual entry when the library fails to load, and retries on the next mount', async () => {
    vi.resetModules();
    vi.doMock('qrcode', () => {
      throw new Error('chunk blocked');
    });
    const fresh = await import('./OrderQrCode');

    const { unmount } = render(<fresh.OrderQrCode token="tok_signed" />);
    expect(await screen.findByTestId('qr-fallback')).toHaveTextContent('The facility can enter this code instead');
    expect(screen.getByText('tok_signed')).toBeInTheDocument();
    unmount();

    vi.doMock('qrcode', () => ({ default: { toCanvas: qrcode.toCanvas } }));
    await expect(fresh.loadQrCode()).resolves.toHaveProperty('toCanvas');
  });
});
