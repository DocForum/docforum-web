import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '../test/render';
import { AdminMetricsPage } from './AdminMetricsPage';

vi.mock('../features/admin-metrics/components/AdminMetricsDashboard', () => ({
  AdminMetricsDashboard: () => <p>Success metrics dashboard</p>,
}));

describe('AdminMetricsPage', () => {
  it('links back to the operations overview', () => {
    render(<AdminMetricsPage />, { route: '/admin/metrics', role: 'admin' });
    expect(screen.getByRole('link', { name: '← Back to the operations overview' })).toHaveAttribute(
      'href',
      '/admin',
    );
  });
});
