import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Button } from './Button';
import { ErrorSummary, type ErrorSummaryItem } from './ErrorSummary';
import { TextField } from './TextField';

interface ExampleField {
  id: string;
  label: string;
  error: string;
  hint?: string;
}

function ErrorSummaryExample({
  items,
  fields,
}: {
  items: ErrorSummaryItem[];
  fields: ExampleField[];
}) {
  return (
    <form
      noValidate
      onSubmit={(event) => event.preventDefault()}
      style={{ display: 'grid', gap: '1rem', maxWidth: '32rem' }}
    >
      <ErrorSummary items={items} submitCount={1} />
      {fields.map((field) => (
        <TextField
          key={field.id}
          id={field.id}
          label={field.label}
          hint={field.hint}
          error={field.error}
        />
      ))}
      <div>
        <Button type="submit">Save example form</Button>
      </div>
    </form>
  );
}

const referenceField: ExampleField = {
  id: 'storybook-reference',
  label: 'Reference code',
  error: 'Enter a reference code.',
};

const slotField: ExampleField = {
  id: 'storybook-slot',
  label: 'Preferred slot',
  error: 'Choose a preferred slot.',
  hint: 'Pick one of the example times.',
};

const contactField: ExampleField = {
  id: 'storybook-contact',
  label: 'Contact number',
  error: 'Enter a contact number.',
};

const meta = {
  title: 'Components/ErrorSummary',
  tags: ['autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj;

export const OneError: Story = {
  render: () => (
    <ErrorSummaryExample
      items={[{ fieldId: referenceField.id, message: referenceField.error }]}
      fields={[referenceField]}
    />
  ),
};

export const SeveralErrors: Story = {
  render: () => (
    <ErrorSummaryExample
      items={[
        { fieldId: referenceField.id, message: referenceField.error },
        { fieldId: slotField.id, message: slotField.error },
        { fieldId: contactField.id, message: contactField.error },
      ]}
      fields={[referenceField, slotField, contactField]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: referenceField.error });
    await userEvent.click(link);
    await expect(canvas.getByLabelText(referenceField.label)).toHaveFocus();
  },
};
