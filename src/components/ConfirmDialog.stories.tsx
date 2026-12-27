import { useEffect, useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';

function DialogExample({
  openOnMount = true,
  ...props
}: Omit<ComponentProps<typeof ConfirmDialog>, 'onConfirm' | 'onClose'> & {
  openOnMount?: boolean;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (openOnMount) setOpen(true);
  }, [openOnMount]);

  return (
    <div style={{ minHeight: '28rem' }}>
      <Button autoFocus type="button" onClick={() => setOpen(true)}>
        Open confirmation
      </Button>
      {open ? (
        <ConfirmDialog
          {...props}
          onClose={() => setOpen(false)}
          onConfirm={() => undefined}
        />
      ) : null}
    </div>
  );
}

const meta = {
  title: 'Components/ConfirmDialog',
  tags: ['autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => (
    <DialogExample
      title="Publish this demo form?"
      description="Demo reviewers will see this example form after it is published."
      confirmLabel="Publish form"
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Open confirmation' });
    await expect(await canvas.findByRole('dialog')).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument();
    await expect(trigger).toHaveFocus();

    // Open it again so accessibility checks run against the visible dialog.
    await userEvent.click(trigger);
    await expect(await canvas.findByRole('dialog')).toBeInTheDocument();
  },
};

export const Destructive: Story = {
  render: () => (
    <DialogExample
      title="Delete this demo draft?"
      description="This example draft will be removed. This action cannot be undone."
      confirmLabel="Delete draft"
      confirmVariant="danger"
    />
  ),
};

export const PendingConfirm: Story = {
  render: () => (
    <DialogExample
      title="Deleting this demo draft"
      description="Please wait while the example draft is removed. This dialog cannot be dismissed until the request finishes."
      confirmLabel="Deleting…"
      confirmVariant="danger"
      busy
    />
  ),
};
