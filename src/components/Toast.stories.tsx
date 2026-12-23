import { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { showToast, useToastStore, type ToastInput } from '../store/toast-store';
import { ToastRegion } from './Toast';

function ToastExample({
  message,
  tone = 'info',
  actionLabel,
  durationMs = null,
}: {
  message: string;
  tone?: ToastInput['tone'];
  actionLabel?: string;
  durationMs?: ToastInput['durationMs'];
}) {
  useEffect(() => {
    useToastStore.getState().clear();
    showToast({
      message,
      tone,
      durationMs,
      action: actionLabel ? { label: actionLabel, onAction: () => undefined } : undefined,
    });
    return () => useToastStore.getState().clear();
  }, [message, tone, actionLabel, durationMs]);

  return <ToastRegion />;
}

const meta = {
  title: 'Components/Toast',
  component: ToastRegion,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof ToastRegion>;

export default meta;
type Story = StoryObj<typeof meta>;

const pauseMessage = 'Demo notice: this toast pauses while it is hovered.';

export const Success: Story = {
  render: () => <ToastExample tone="success" message="Demo: draft saved." />,
};

export const ErrorState: Story = {
  render: () => <ToastExample tone="error" message="Demo: could not save changes. Try again." />,
};

export const WithUndo: Story = {
  render: () => (
    <ToastExample
      tone="info"
      message="Demo: message archived."
      actionLabel="Undo"
    />
  ),
};

export const LongMessage: Story = {
  render: () => (
    <ToastExample
      tone="info"
      message="Demo notice: this intentionally long example message shows how a toast wraps over several lines on a small screen without hiding the dismiss button or the undo action."
    />
  ),
};

export const PauseOnHover: Story = {
  render: () => <ToastExample tone="info" message={pauseMessage} durationMs={1000} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toast = await canvas.findByTestId('toast');
    await new Promise((resolve) => setTimeout(resolve, 250));
    await userEvent.hover(toast);
    // Wait longer than durationMs: if hover did not pause the timer, the toast
    // would have auto-dismissed before this assertion.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await expect(canvas.getByText(pauseMessage)).toBeInTheDocument();
  },
};
