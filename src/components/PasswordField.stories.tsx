import { FormProvider, useForm } from 'react-hook-form';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Button } from './Button';
import { PasswordField } from './PasswordField';

interface PasswordExampleProps {
  defaultPassword?: string;
  error?: string;
}

function PasswordExample({ defaultPassword = '', error }: PasswordExampleProps) {
  const form = useForm<{ password: string }>({ defaultValues: { password: defaultPassword } });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(() => undefined)}
        style={{ display: 'grid', gap: '1rem', maxWidth: '24rem' }}
      >
        <PasswordField
          name="password"
          label="Demo password"
          hint="Use at least 8 characters for this example."
          autoComplete="new-password"
          error={error}
        />
        <div>
          <Button type="submit">Save demo password</Button>
        </div>
      </form>
    </FormProvider>
  );
}

const meta = {
  title: 'Components/PasswordField',
  tags: ['autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => <PasswordExample />,
};

export const ErrorState: Story = {
  render: () => (
    <PasswordExample
      defaultPassword="short"
      error="Password must be at least 8 characters."
    />
  ),
};

export const Visible: Story = {
  render: () => <PasswordExample defaultPassword="demo-password" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText('Demo password');
    const toggle = canvas.getByRole('button', { name: 'Show password' });

    await expect(input).toHaveAttribute('type', 'password');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(toggle);

    await expect(input).toHaveAttribute('type', 'text');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  },
};
