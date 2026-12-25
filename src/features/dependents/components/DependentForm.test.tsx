import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '../../../test/render';
import { DependentForm } from './DependentForm';

describe('DependentForm', () => {
  it('sets autocomplete="off" and required markers on dependent fields', () => {
    render(
      <DependentForm
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        loading={false}
        error={null}
      />,
    );

    expect(screen.getByText(/fields marked \* are required\./i)).toBeInTheDocument();

    const fullName = screen.getByLabelText(/full name/i);
    const dob = screen.getByLabelText(/date of birth/i);

    expect(fullName).toHaveAttribute('autocomplete', 'off');
    expect(fullName).toHaveAttribute('aria-required', 'true');
    expect(dob).toHaveAttribute('autocomplete', 'off');
    expect(dob).toHaveAttribute('aria-required', 'true');

    const markers = document.querySelectorAll('span[aria-hidden="true"]');
    expect(markers).toHaveLength(2);
    markers.forEach((marker) => {
      expect(marker.textContent).toContain('*');
    });
  });
});
