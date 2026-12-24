import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { ErrorBoundary } from './ErrorBoundary';
import { ApiError } from '../services/api-client';

let shouldThrow = true;
let throwOnRender = true;

function Boom(): React.ReactElement {
  if (shouldThrow) {
    throw new Error('kaboom — internal detail that must not reach the UI');
  }
  return <p>Recovered content</p>;
}

function Flaky({ shouldCrash }: { shouldCrash: boolean }): React.ReactElement {
  if (shouldCrash && throwOnRender) throw new Error('section crashed');
  return <p>Section content</p>;
}

function renderWithIntl(ui: React.ReactElement) {
  return render(
    <IntlProvider locale="en" defaultLocale="en" messages={{}} onError={() => undefined}>
      {ui}
    </IntlProvider>,
  );
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    shouldThrow = true;
    throwOnRender = true;
    // React reports caught render errors to console.error; expected here.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('contains a crash to its own section — siblings stay mounted', () => {
    renderWithIntl(
      <div>
        <span>Header outside the boundary</span>
        <ErrorBoundary level="section">
          <Boom />
        </ErrorBoundary>
        <span>Sibling section</span>
      </div>,
    );

    expect(screen.getByTestId('error-boundary-fallback')).toBeInTheDocument();
    expect(screen.getByText('Header outside the boundary')).toBeInTheDocument();
    expect(screen.getByText('Sibling section')).toBeInTheDocument();
    expect(screen.getByText('This section could not be shown')).toBeInTheDocument();
    // Internal error text is logged, never rendered.
    expect(screen.queryByText(/kaboom/i)).not.toBeInTheDocument();
  });

  it('recovers with "try again" once the fault is gone', () => {
    renderWithIntl(
      <ErrorBoundary level="section">
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByText('This section could not be shown')).toBeInTheDocument();

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByText('Recovered content')).toBeInTheDocument();
    expect(screen.queryByTestId('error-boundary-fallback')).not.toBeInTheDocument();
  });

  it("shows the build's short commit SHA (#521)", () => {
    vi.stubEnv('VITE_APP_RELEASE', '0123456789abcdef0123456789abcdef01234567');
    renderWithIntl(
      <ErrorBoundary level="route">
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Build: 0123456')).toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it('shows no build line when the release is not a commit SHA', () => {
    vi.stubEnv('VITE_APP_RELEASE', 'feature/some-branch');
    renderWithIntl(
      <ErrorBoundary level="route">
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.queryByText(/^Build:/)).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it('uses page-level copy for route boundaries', () => {
    renderWithIntl(
      <ErrorBoundary level="route">
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByText('This page could not be shown')).toBeInTheDocument();
  });

  it('shows a copyable reference for a 5xx ApiError (#472)', () => {
    function ApiBoom(): React.ReactElement {
      throw new ApiError('server down', 503, undefined, {
        requestId: 'abcd1234-5678-90ef-1122-334455667788',
      });
    }
    renderWithIntl(
      <ErrorBoundary level="route">
        <ApiBoom />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Reference: abcd1234')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy support reference' })).toBeInTheDocument();
  });

  it('calls onReset after a retry so callers can refetch', () => {
    const onReset = vi.fn();
    throwOnRender = true;

    const { rerender } = renderWithIntl(
      <ErrorBoundary level="section" onReset={onReset}>
        <Flaky shouldCrash />
      </ErrorBoundary>,
    );

    throwOnRender = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onReset).toHaveBeenCalledTimes(1);

    rerender(
      <IntlProvider locale="en" defaultLocale="en" messages={{}} onError={() => undefined}>
        <ErrorBoundary level="section" onReset={onReset}>
          <Flaky shouldCrash={false} />
        </ErrorBoundary>
      </IntlProvider>,
    );
    expect(screen.getByText('Section content')).toBeInTheDocument();
  });
});
